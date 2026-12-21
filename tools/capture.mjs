// Captures the content the demo shows, from a running copy of the real backend.
//
//   node tools/capture.mjs            (or: pnpm capture)
//
// Needs the main repository's API running with DEV_AUTH_BYPASS (requests act as the seeded `admin`)
// and its local PostgreSQL. Reads every screen's data through the API, so the demo gets exactly the
// shapes the app reads, plus the few things the API never sends to an app (practice answers, the
// timestamps "recently studied" and daily XP caps count from, the XP ledger's once-only keys)
// straight from the database. Writes:
//
//   public/demo-data/snapshot.json         everything the mock API serves
//   public/demo-data/lessons/<id>.html     interactive, diagram and board lessons (fetched on open)
//   public/media/<storage key>             every image and video the snapshot points at, copied as is
//
// Only two papers are kept (DEMO_PAPERS below): every paper card, roadmap step, lineage edge,
// discussion and notification that names another paper is left out.
//
// Environment (defaults fit the main repository's local setup):
//   DEMO_API_URL       http://localhost:3000/v1
//   DEMO_DATABASE_URL  postgresql://dev@localhost:55433/doshomik
//   PG_BIN             E:/PostgreSQL/bin            (folder holding psql)
//   DEMO_MEDIA_DIR     ../apps/api/media/processed  (the API's processed storage)

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = (process.env.DEMO_API_URL ?? 'http://localhost:3000/v1').replace(/\/$/, '');
const DATABASE_URL = process.env.DEMO_DATABASE_URL ?? 'postgresql://dev@localhost:55433/doshomik';
const PSQL = path.join(process.env.PG_BIN ?? 'E:/PostgreSQL/bin', process.platform === 'win32' ? 'psql.exe' : 'psql');
const MEDIA_DIR = path.resolve(ROOT, process.env.DEMO_MEDIA_DIR ?? '../apps/api/media/processed');
const OUT_DATA = path.join(ROOT, 'public', 'demo-data');
const OUT_MEDIA = path.join(ROOT, 'public', 'media');

/** The only papers in the demo. Must match the trimmed library in shared/src/papers/index.ts. */
export const DEMO_PAPERS = {
  '2de5fa5f-6c51-47df-87f2-8089c74dfdd1': 'instructgpt',
  'f1f0684a-179a-4c49-9214-429e91782ca6': 'studentdropout',
};
const PAPER_IDS = new Set(Object.keys(DEMO_PAPERS));

// ---------- API ----------

let requests = 0;
async function get(pathname, query = {}) {
  const params = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  const url = `${API}${pathname}${params.length ? `?${params.join('&')}` : ''}`;
  requests++;
  const response = await fetch(url, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`GET ${url} -> HTTP ${response.status}: ${await response.text()}`);
  return response.json();
}

/** Every item of a cursor-paged list, in the API's order. */
async function all(pathname, query = {}) {
  const items = [];
  let cursor;
  do {
    const page = await get(pathname, { ...query, limit: 50, cursor });
    items.push(...page.items);
    cursor = page.next_cursor ?? undefined;
  } while (cursor);
  return items;
}

/** Runs a list of async jobs a few at a time. */
async function pool(items, size, job) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await job(items[index], index);
      }
    }),
  );
  return results;
}

// ---------- Database (read only) ----------

function sql(query) {
  const wrapped = `select coalesce(json_agg(t), '[]'::json) from (${query}) t`;
  const result = spawnSync(PSQL, [DATABASE_URL, '-At', '-v', 'ON_ERROR_STOP=1', '-c', wrapped], {
    encoding: 'utf8',
    env: { ...process.env, PGCLIENTENCODING: 'UTF8' },
    maxBuffer: 256 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(`psql failed: ${result.stderr || result.error}`);
  return JSON.parse(result.stdout);
}

const iso = (value) => (value == null ? null : new Date(value).toISOString());

// ---------- URLs ----------

let publicOrigin = null;
const mediaKeys = new Set();

/** The API's absolute URLs become paths on the demo's own origin; media files are noted for copying. */
function rewriteString(value) {
  if (!publicOrigin || typeof value !== 'string' || !value.includes(publicOrigin)) return value;
  const escaped = publicOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return value
    .replace(new RegExp(`${escaped}/media/(?:s/[^/]+/)?([^"'\\s)<>]+)`, 'g'), (_, key) => {
      mediaKeys.add(key);
      return `/media/${key}`;
    })
    .replace(new RegExp(`${escaped}(/(?:p|papers|courses)/[0-9a-f-]{36})`, 'g'), '$1');
}

function rewriteDeep(value) {
  if (typeof value === 'string') return rewriteString(value);
  if (Array.isArray(value)) return value.map(rewriteDeep);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewriteDeep(v)]));
  return value;
}

const isPaperCard = (value) => value && typeof value === 'object' && 'my_step' in value && 'saved_by_me' in value && 'field' in value;
const allowedPaper = (card) => PAPER_IDS.has(card.id);
const byId = (items) => Object.fromEntries(items.map((item) => [item.id, item]));
const strip = (object, ...keys) => {
  const copy = { ...object };
  for (const key of keys) delete copy[key];
  return copy;
};

// ---------- Capture ----------

async function main() {
  const started = Date.now();
  const capturedAt = new Date().toISOString();
  console.log(`API ${API}\nDB  ${DATABASE_URL}\nmedia ${MEDIA_DIR}`);

  // Where the API's links point: read from a paper's share link (PUBLIC_URL/papers/:id).
  const anyPaper = await get(`/papers/${Object.keys(DEMO_PAPERS)[0]}`);
  publicOrigin = anyPaper.share_url.replace(/\/papers\/.*$/, '');
  console.log(`API public origin: ${publicOrigin}`);

  const me = await get('/me');
  const [{ id: meInternal }] = sql(`select id from users where public_id = '${me.id}'`);

  // ----- Areas, topics, lessons, courses -----
  const fields = (await get('/fields')).items;
  const interests = (await get('/me/interests')).items;
  const topics = (await get('/topics')).items;
  const topicDetails = Object.fromEntries(
    (await pool(topics, 6, (topic) => get(`/topics/${topic.slug}`))).map((detail) => [detail.slug, detail]),
  );

  const learnList = await all('/learn-items');
  const lessonHtml = {};
  const learnItems = byId(
    await pool(learnList, 6, async (item) => {
      const detail = await get(`/learn-items/${item.id}`);
      if (detail.html) lessonHtml[detail.id] = detail.html;
      // `html` is served from its own file; `completed_by_me` is the viewer's state.
      return { ...strip(detail, 'html', 'completed_by_me'), has_html: !!detail.html };
    }),
  );

  const courseList = await all('/courses');
  const courses = byId(
    await pool(courseList, 6, async (course) => {
      const detail = await get(`/courses/${course.id}`);
      return {
        ...strip(detail, 'my_progress', 'exam', 'chapters'),
        exam_id: detail.exam?.id ?? null,
        chapters: (detail.chapters ?? []).map((chapter) => ({ ...strip(chapter, 'quiz'), quiz_id: chapter.quiz?.id ?? null })),
      };
    }),
  );

  // ----- Practice: quizzes, questions with their answers -----
  const quizList = await all('/quizzes');
  const quizzes = byId(
    await pool(quizList, 6, async (quiz) => {
      const detail = await get(`/quizzes/${quiz.id}`);
      return {
        ...strip(detail, 'my_best', 'questions'),
        course: detail.course ? strip(detail.course, 'completed_by_me') : null,
        question_ids: detail.questions.map((q) => q.id),
      };
    }),
  );
  const questionRows = sql(`
    select q.public_id as id, q.kind, q.prompt, q.options, q.answer, q.explanation, t.slug as topic_slug
    from questions q left join topics t on t.id = q.topic_id
    where q.status = 'published' order by q.id`);
  const topicRef = new Map(topics.map((t) => [t.slug, { slug: t.slug, name: t.name, field: t.field?.slug ?? null }]));
  const NUMBER = /^-?[0-9]+([.,][0-9]+)?$/;
  const questions = byId(
    questionRows.map((q) => ({
      id: q.id,
      topic: q.topic_slug ? topicRef.get(q.topic_slug) ?? null : null,
      kind: q.kind,
      prompt: q.prompt,
      options: q.options,
      answer_format: q.kind === 'mcq' ? null : NUMBER.test(q.answer.trim()) ? 'number' : 'text',
      answer: q.answer,
      explanation: q.explanation,
    })),
  );

  // ----- People and posts -----
  const userIds = sql(`select public_id as id from users where status = 'active' order by id`).map((r) => r.id);
  const profiles = byId(await pool(userIds, 4, (id) => get(`/users/${id}`)));
  const postsById = new Map();
  const keep = (list) => list.forEach((post) => postsById.set(post.id, post));
  keep(await all('/reels'));
  keep(await all('/explore'));
  keep(await all('/feed'));
  keep(await all('/me/saved'));
  for (const id of userIds) keep(await all(`/users/${id}/posts`));
  const posts = [...postsById.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));

  // ----- Comments (every post, and the two papers' discussions) -----
  const comments = [];
  const collectReplies = async (comment) => {
    if (!comment.reply_count) return;
    for (const reply of await all(`/comments/${comment.id}/replies`)) {
      comments.push(reply);
      await collectReplies(reply);
    }
  };
  for (const thread of [...posts.map((p) => `/posts/${p.id}`), ...[...PAPER_IDS].map((id) => `/papers/${id}`)]) {
    for (const comment of await all(`${thread}/comments`)) {
      comments.push(comment);
      await collectReplies(comment);
    }
  }

  // ----- The viewer's social state -----
  const notifications = (await all('/notifications')).filter((n) => !n.paper_id || PAPER_IDS.has(n.paper_id));
  const followRequests = await all('/me/follow-requests');
  const blocks = await all('/me/blocks');
  const savedPosts = sql(`
    select p.public_id as post_id, s.created_at from saved_posts s join posts p on p.id = s.post_id
    where s.user_id = ${meInternal} order by s.created_at desc`).map((r) => ({ ...r, created_at: iso(r.created_at) }));
  const follows = sql(`
    select u.public_id as user_id, f.status, f.updated_at from follows f join users u on u.id = f.following_id
    where f.follower_id = ${meInternal} and f.status <> 'inactive'`).map((r) => ({ ...r, updated_at: iso(r.updated_at) }));
  // Who follows the viewer: a block ends their follow too, and the viewer's follower count moves.
  const followers = sql(`
    select u.public_id as user_id from follows f join users u on u.id = f.follower_id
    where f.following_id = ${meInternal} and f.status = 'accepted' and u.status = 'active'`).map((r) => r.user_id);

  // ----- Research: the two papers -----
  const paperCards = (await all('/papers', { sort: 'trend' })).filter(allowedPaper);
  const papers = {};
  for (const id of PAPER_IDS) {
    const detail = id === anyPaper.id ? anyPaper : await get(`/papers/${id}`);
    const lineage = await get(`/papers/${id}/lineage`, { limit: 20 });
    papers[id] = {
      detail: strip(detail, 'saved_by_me', 'my_step', 'my_reading', 'my_status'),
      learn_first: await get(`/papers/${id}/learn-first`),
      lineage: { builds_on: lineage.builds_on.filter(allowedPaper), built_on_by: lineage.built_on_by.filter(allowedPaper) },
      related: (await get(`/papers/${id}/related`, { limit: 20 })).items.filter(allowedPaper).map((card) => card.id),
    };
  }
  const roadmaps = {};
  for (const field of fields) {
    const roadmap = await get(`/fields/${field.slug}/roadmap`);
    const steps = roadmap.steps.filter((step) => allowedPaper(step.paper));
    roadmaps[field.slug] = { ...roadmap, steps: steps.map((step, index) => ({ step: index + 1, note: step.note, paper_id: step.paper.id })) };
  }
  const paperSaves = sql(`
    select p.public_id as paper_id, s.created_at from paper_saves s join papers p on p.id = s.paper_id
    where s.user_id = ${meInternal}`)
    .filter((r) => PAPER_IDS.has(r.paper_id))
    .map((r) => ({ ...r, created_at: iso(r.created_at) }));
  const readingPasses = sql(`
    select p.public_id as paper_id, rp.step, rp.note, rp.explored_at, rp.studied_at, rp.reproduced_at, rp.updated_at
    from reading_passes rp join papers p on p.id = rp.paper_id where rp.user_id = ${meInternal}`)
    .filter((r) => PAPER_IDS.has(r.paper_id))
    .map((r) => ({ ...r, explored_at: iso(r.explored_at), studied_at: iso(r.studied_at), reproduced_at: iso(r.reproduced_at), updated_at: iso(r.updated_at) }));

  // ----- Learning state -----
  const knownTopics = sql(`
    select t.slug, k.created_at from user_known_topics k join topics t on t.id = k.topic_id where k.user_id = ${meInternal}`).map((r) => r.slug);
  const completions = sql(`
    select li.public_id as learn_item_id, c.completed_at from learn_item_completions c join learn_items li on li.id = c.learn_item_id
    where c.user_id = ${meInternal}`).map((r) => ({ ...r, completed_at: iso(r.completed_at) }));
  const courseProgress = sql(`
    select c.public_id as course_id, cp.last_position, cp.completed_at, cp.updated_at
    from course_progress cp join courses c on c.id = cp.course_id where cp.user_id = ${meInternal}`).map((r) => ({
    ...r,
    completed_at: iso(r.completed_at),
    updated_at: iso(r.updated_at),
  }));
  const attempts = sql(`
    select qa.id as seq, q.public_id as question_id, qa.answer, qa.is_correct, qa.created_at, a.public_id as quiz_attempt_id
    from question_attempts qa join questions q on q.id = qa.question_id left join quiz_attempts a on a.id = qa.quiz_attempt_id
    where qa.user_id = ${meInternal} order by qa.created_at, qa.id`).map((r) => ({ ...r, created_at: iso(r.created_at) }));
  const quizAttempts = sql(`
    select a.public_id as id, qz.public_id as quiz_id, a.created_at as started_at, a.deadline_at, a.finished_at,
           a.question_count, a.answered_count, a.correct_count, a.passed
    from quiz_attempts a join quizzes qz on qz.id = a.quiz_id where a.user_id = ${meInternal} order by a.created_at`).map((r) => ({
    ...r,
    started_at: iso(r.started_at),
    deadline_at: iso(r.deadline_at),
    finished_at: iso(r.finished_at),
  }));

  // ----- XP -----
  const myXp = await get('/me/xp');
  const myTitles = await get('/me/titles');
  const levels = (await get('/levels')).items;
  const xpRulesShown = (await get('/xp/rules')).items;
  const xpRules = sql(`select code, name, name_bn, xp, daily_cap, is_active from xp_rules order by id`);
  const xpEventViews = await all('/me/xp/events');
  const ledger = new Map(
    sql(`
      select e.public_id as id, split_part(e.dedupe_key, ':', 1) as kind, e.dedupe_key, li.public_id as learn_item,
             c.public_id as course, q.public_id as question, qz.public_id as quiz
      from xp_events e
      left join learn_items li on li.id = e.learn_item_id left join courses c on c.id = e.course_id
      left join questions q on q.id = e.question_id left join quizzes qz on qz.id = e.quiz_id
      where e.user_id = ${meInternal}`).map((row) => {
      // The once-only key, by public id, the way the mock writes new ones.
      const publicKey =
        { learn_item: row.learn_item, course: row.course, question: row.question, quiz: row.quiz }[row.kind] ?? null;
      return [row.id, publicKey ? `${row.kind}:${publicKey}` : row.dedupe_key];
    }),
  );
  const xpEvents = xpEventViews.map((event) => ({ ...event, key: ledger.get(event.id) ?? `event:${event.id}` }));
  const [userXp] = sql(`select x.total_xp, t.slug as title from user_xp x left join titles t on t.id = x.title_id where x.user_id = ${meInternal}`);

  // ----- Assemble, rewrite links, write -----
  const snapshot = rewriteDeep({
    version: 1,
    captured_at: capturedAt,
    me,
    fields,
    interests,
    topics,
    topic_details: topicDetails,
    learn_items: learnItems,
    learn_item_order: learnList.map((item) => item.id),
    courses,
    course_order: courseList.map((course) => course.id),
    quizzes,
    quiz_order: quizList.map((quiz) => quiz.id),
    questions,
    profiles,
    posts,
    comments,
    notifications,
    follow_requests: followRequests,
    blocks,
    saved_posts: savedPosts,
    follows,
    followers,
    paper_order: paperCards.map((card) => card.id),
    paper_cards: byId(paperCards.map((card) => strip(card, 'saved_by_me', 'my_step', 'my_status'))),
    papers,
    roadmaps,
    paper_saves: paperSaves,
    reading_passes: readingPasses,
    known_topics: knownTopics,
    completions,
    course_progress: courseProgress,
    attempts,
    quiz_attempts: quizAttempts,
    xp: { total: userXp?.total_xp ?? myXp.total, title: userXp?.title ?? null },
    my_titles: myTitles,
    levels,
    xp_rules_shown: xpRulesShown,
    xp_rules: xpRules,
    xp_events: xpEvents,
  });

  // A paper card anywhere but the two papers would be a dead end in the demo.
  const stray = [];
  (function walk(value, where) {
    if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${where}[${i}]`));
    if (value && typeof value === 'object') {
      if (isPaperCard(value) && !PAPER_IDS.has(value.id)) stray.push(where);
      for (const [k, v] of Object.entries(value)) walk(v, `${where}.${k}`);
    }
  })(snapshot, 'snapshot');
  if (stray.length) throw new Error(`Paper cards outside the demo's two papers:\n${stray.join('\n')}`);

  rmSync(OUT_DATA, { recursive: true, force: true });
  mkdirSync(path.join(OUT_DATA, 'lessons'), { recursive: true });
  writeFileSync(path.join(OUT_DATA, 'snapshot.json'), JSON.stringify(snapshot));
  for (const [id, html] of Object.entries(lessonHtml)) writeFileSync(path.join(OUT_DATA, 'lessons', `${id}.html`), rewriteString(html));

  // ----- Media: every file the snapshot names, byte for byte -----
  let copied = 0;
  let bytes = 0;
  const missing = [];
  for (const key of [...mediaKeys].sort()) {
    const from = path.join(MEDIA_DIR, key);
    const to = path.join(OUT_MEDIA, key);
    if (!existsSync(from)) {
      missing.push(key);
      continue;
    }
    const size = statSync(from).size;
    bytes += size;
    if (existsSync(to) && statSync(to).size === size) continue;
    mkdirSync(path.dirname(to), { recursive: true });
    copyFileSync(from, to);
    copied++;
  }
  if (missing.length) throw new Error(`Media missing from ${MEDIA_DIR}:\n${missing.join('\n')}`);

  console.log(
    [
      `captured in ${((Date.now() - started) / 1000).toFixed(1)} s with ${requests} requests`,
      `${posts.length} posts, ${comments.length} comments, ${Object.keys(profiles).length} people, ${notifications.length} notifications`,
      `${Object.keys(learnItems).length} lessons (${Object.keys(lessonHtml).length} HTML), ${Object.keys(courses).length} courses, ${topics.length} topics`,
      `${Object.keys(quizzes).length} quizzes, ${Object.keys(questions).length} questions, ${attempts.length} answers, ${xpEvents.length} XP events`,
      `${paperCards.length} papers: ${paperCards.map((c) => DEMO_PAPERS[c.id]).join(', ')}`,
      `media: ${mediaKeys.size} files, ${(bytes / 1024 / 1024).toFixed(1)} MB (${copied} copied now)`,
    ].join('\n'),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
