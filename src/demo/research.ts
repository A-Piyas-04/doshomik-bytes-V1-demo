import type { ReadingStep } from '@doshomik/shared';
import type { LearnFirst, PaperDetail, PaperSearchHit, PaperSearchPage, PaperSuggestions, ReadingCounts } from '@/api/types';
import { D, nowIso, S, type DemoDb } from './db';
import { badRequest, found } from './errors';
import { quizDone } from './practice';
import type { Route } from './router';
import { searchWords } from './text';
import { isCompleted, isVisiblePost, findPost, newestFirst, page, paperCard, readingOf, readingView, withPaperState, type Query } from './views';

// Papers, roadmaps, Learn first and the reading pass: apps/api/src/modules/research on the demo
// database. Only the two demo papers exist.

const paperIds = () => S.paper_order.filter((id) => S.paper_cards[id]);
const publishedPaper = (id: string) => found(S.papers[id] && S.paper_cards[id] ? id : undefined, 'Paper');

function paperDetail(id: string): PaperDetail {
  const { detail } = S.papers[publishedPaper(id)]!;
  return { ...withPaperState(detail), my_reading: readingView(id) };
}

/** Learn first, with the visitor's state: known, or the linked lesson done, or every question of the linked quiz answered. */
function learnFirst(id: string): LearnFirst {
  const captured = S.papers[publishedPaper(id)]!.learn_first;
  const topics = captured.topics.map((topic) => {
    const known = D.known_topics.includes(topic.slug);
    const link = topic.link;
    // A reel link stays only while the visitor may see the reel.
    const visibleLink = link?.kind === 'reel' && !(findPost(link.id) && isVisiblePost(findPost(link.id)!)) ? null : link;
    const lessonDone = !!link && (link.kind === 'lesson' || link.kind === 'note') && isCompleted(link.id);
    const quizIsDone = !!link && link.kind === 'quiz' && quizDone(link.id);
    return { ...topic, link: visibleLink, known, done: known || lessonDone || quizIsDone };
  });
  return { ...captured, ready: topics.filter((t) => t.done).length, topics };
}

/** Sets the reading step exactly (`exact`), or raises it to at least `step` (`at_least`). Later step times clear when moving down. */
function setReadingStep(id: string, step: ReadingStep, mode: 'exact' | 'at_least') {
  publishedPaper(id);
  const now = nowIso();
  let pass = readingOf(id);
  if (!pass) {
    pass = { paper_id: id, step, note: null, explored_at: null, studied_at: null, reproduced_at: null, updated_at: now };
    D.reading_passes.push(pass);
  }
  const next = (mode === 'at_least' ? Math.max(pass.step, step) : step) as ReadingStep;
  pass.step = next;
  pass.explored_at = next >= 1 ? (pass.explored_at ?? now) : null;
  pass.studied_at = next >= 2 ? (pass.studied_at ?? now) : null;
  pass.reproduced_at = next >= 3 ? (pass.reproduced_at ?? now) : null;
  pass.updated_at = now;
  return { paper_id: id, ...readingView(id)! };
}

function readingCounts(passes: DemoDb['reading_passes']) {
  const local = new Date(Date.now() + 6 * 3_600_000);
  const monthStart = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - 6 * 3_600_000;
  const since = (at: string | null) => !!at && Date.parse(at) >= monthStart;
  const count = (test: (pass: DemoDb['reading_passes'][number]) => boolean) => passes.filter(test).length;
  const thisMonth: ReadingCounts = { explored: count((p) => since(p.explored_at)), studied: count((p) => since(p.studied_at)), reproduced: count((p) => since(p.reproduced_at)) };
  const total: ReadingCounts = { explored: count((p) => p.step >= 1), studied: count((p) => p.step >= 2), reproduced: count((p) => p.step >= 3) };
  return { this_month: thisMonth, total };
}

// ---------- Search (the Research tab's search box) ----------

/** The words a paper is found by, and its title's own words (what results mark). */
function paperWords(id: string) {
  const card = S.paper_cards[id]!;
  const detail = S.papers[id]!.detail;
  const titleWords = searchWords(card.title);
  const otherWords = searchWords([card.authors, card.question.en, card.question.bn, card.tldr, detail.abstract, card.field.name].filter(Boolean).join(' '));
  return { titleWords, allWords: [...titleWords, ...otherWords] };
}

/** A word matches a query word when it is the same, a plural of it, or (3 letters on) starts with it. */
const matches = (word: string, term: string) => word === term || word === `${term}s` || term === `${word}s` || (term.length >= 3 && word.startsWith(term));

/** Papers matching every query word, best first (title words count most). */
export function findPapers(q: string, field?: string): PaperSearchHit[] {
  const terms = searchWords(q, { dropStopwords: true });
  if (terms.length === 0) return [];
  return paperIds()
    .filter((id) => !field || S.paper_cards[id]!.field.slug === field)
    .map((id) => {
      const { titleWords, allWords } = paperWords(id);
      const found = terms.every((term) => allWords.some((word) => matches(word, term)));
      const score = terms.filter((term) => titleWords.some((word) => matches(word, term))).length;
      const highlight = [...new Set(titleWords.filter((word) => terms.some((term) => matches(word, term))))];
      return { id, found, score, highlight };
    })
    .filter((hit) => hit.found)
    .sort((a, b) => b.score - a.score)
    .map((hit) => ({ ...paperCard(hit.id), match: { kind: 'exact' as const, highlight: hit.highlight } }));
}

function searchPage(query: Query): PaperSearchPage {
  const q = (query.q ?? '').trim();
  if (!q) throw badRequest('q is required', 'VALIDATION_ERROR');
  const hits = findPapers(q, query.field);
  return {
    ...page(hits, query),
    query: { text: q, original: q, corrected: null, did_you_mean: null, related: [], semantic: false },
  };
}

const MAX_COMPLETIONS = 6;

/** As-you-type: phrases from the papers' titles and questions that continue the text, single words, and matching papers. */
function suggest(query: Query): PaperSuggestions {
  const raw = (query.q ?? '').trimStart();
  const typed = searchWords(raw);
  if (typed.length === 0) return { completions: [], papers: [], correction: null };
  const open = /[\p{L}\p{M}\p{N}]$/u.test(raw);
  const head = open ? typed.slice(0, -1) : typed;
  const tail = open ? typed.at(-1)! : null;
  const typedText = typed.join(' ');

  const ids = paperIds().filter((id) => !query.field || S.paper_cards[id]!.field.slug === query.field);
  const phrases = ids.flatMap((id) => {
    const card = S.paper_cards[id]!;
    return [card.title, card.question.en].filter((text): text is string => !!text).map((text) => searchWords(text));
  });

  const completions = new Map<string, PaperSuggestions['completions'][number]>();
  const offer = (text: string, kind: 'phrase' | 'word') => {
    if (text !== typedText && !completions.has(text) && completions.size < MAX_COMPLETIONS) completions.set(text, { text, kind });
  };
  // Phrases: the finished words in order, then a word starting with the half-typed one; offered up to four words on.
  for (const words of phrases) {
    for (let start = 0; start < words.length; start++) {
      const run = words.slice(start);
      const fits = head.every((w, i) => run[i] === w) && (tail === null ? run.length > head.length : (run[head.length]?.startsWith(tail) ?? false));
      if (fits) offer(run.slice(0, Math.min(run.length, head.length + 4)).join(' '), 'phrase');
    }
  }
  // Single words for a short query.
  if (head.length === 0 && tail) {
    const vocabulary = new Set(phrases.flat());
    for (const word of [...vocabulary].filter((w) => w.startsWith(tail)).sort()) offer(word, 'word');
  }

  const papers = ids
    .filter((id) => {
      const words = searchWords(S.paper_cards[id]!.title);
      return head.every((w) => words.some((t) => matches(t, w))) && (tail === null || words.some((t) => t.startsWith(tail)));
    })
    .slice(0, 3)
    .map((id) => {
      const card = S.paper_cards[id]!;
      return { id, title: card.title, field: card.field };
    });
  return { completions: [...completions.values()], papers, correction: null };
}

export const researchRoutes: Route[] = [
  ['GET', '/fields', () => ({ items: S.fields })],
  [
    'GET',
    '/fields/:slug/roadmap',
    ({ params }) => {
      const roadmap = found(S.roadmaps[params.slug!], 'Field');
      return { field: roadmap.field, steps: roadmap.steps.filter((s) => S.paper_cards[s.paper_id]).map((s) => ({ step: s.step, note: s.note, paper: paperCard(s.paper_id) })) };
    },
  ],
  ['GET', '/papers/search', ({ query }) => searchPage(query)],
  ['GET', '/papers/search/suggest', ({ query }) => suggest(query)],
  [
    'GET',
    '/papers',
    ({ query }) => {
      let ids = paperIds();
      if (query.field) ids = ids.filter((id) => S.paper_cards[id]!.field.slug === query.field);
      if (query.interests === 'true') ids = ids.filter((id) => D.interests.includes(S.paper_cards[id]!.field.slug));
      if (query.q) {
        const hits = new Set(findPapers(query.q).map((hit) => hit.id));
        ids = ids.filter((id) => hits.has(id));
      }
      if (query.sort === 'newest') ids = newestFirst(ids, (id) => S.paper_cards[id]!.created_at);
      return page(ids.map(paperCard), query);
    },
  ],
  ['GET', '/papers/:id', ({ params }) => paperDetail(params.id!)],
  ['GET', '/papers/:id/learn-first', ({ params }) => learnFirst(params.id!)],
  [
    'GET',
    '/papers/:id/related',
    ({ params, query }) => {
      const limit = Math.min(20, Math.max(1, Number(query.limit ?? 5)));
      return { items: S.papers[publishedPaper(params.id!)]!.related.filter((id) => S.paper_cards[id]).slice(0, limit).map(paperCard) };
    },
  ],
  [
    'GET',
    '/papers/:id/lineage',
    ({ params, query }) => {
      const limit = Math.min(20, Math.max(1, Number(query.limit ?? 3)));
      const { lineage } = S.papers[publishedPaper(params.id!)]!;
      return { builds_on: lineage.builds_on.slice(0, limit).map(withPaperState), built_on_by: lineage.built_on_by.slice(0, limit).map(withPaperState) };
    },
  ],
  [
    'PUT',
    '/papers/:id/save',
    ({ params }) => {
      const id = publishedPaper(params.id!);
      if (!D.paper_saves.some((s) => s.paper_id === id)) D.paper_saves.push({ paper_id: id, created_at: nowIso() });
    },
  ],
  [
    'DELETE',
    '/papers/:id/save',
    ({ params }) => {
      D.paper_saves = D.paper_saves.filter((s) => s.paper_id !== params.id);
    },
  ],
  [
    'PUT',
    '/papers/:id/reading',
    ({ params, body }) => {
      const step = (body as { step?: unknown })?.step;
      if (step !== 0 && step !== 1 && step !== 2 && step !== 3) throw badRequest('step must be 0, 1, 2 or 3', 'VALIDATION_ERROR');
      return setReadingStep(params.id!, step, 'exact');
    },
  ],
  ['POST', '/papers/:id/mark-read', ({ params }) => setReadingStep(params.id!, 1, 'at_least')],
  [
    'PUT',
    '/papers/:id/note',
    ({ params, body }) => {
      const id = publishedPaper(params.id!);
      const raw = (body as { note?: string | null })?.note;
      const note = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
      if (note && note.length > 400) throw badRequest('The note is longer than 400 characters', 'VALIDATION_ERROR');
      let pass = readingOf(id);
      if (!pass) {
        pass = { paper_id: id, step: 0, note, explored_at: null, studied_at: null, reproduced_at: null, updated_at: nowIso() };
        D.reading_passes.push(pass);
      }
      pass.note = note;
      pass.updated_at = nowIso();
      return { paper_id: id, ...readingView(id)! };
    },
  ],
  [
    'GET',
    '/me/papers/up-next',
    () => {
      const next = [...D.paper_saves]
        .filter((s) => S.paper_cards[s.paper_id] && (readingOf(s.paper_id)?.step ?? 0) < 1)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
      return { paper: next ? paperCard(next.paper_id) : null };
    },
  ],
  [
    'GET',
    '/me/papers',
    ({ query }) => {
      if (query.list === 'read') {
        const read = newestFirst(
          D.reading_passes.filter((p) => p.step >= 1 && S.paper_cards[p.paper_id]),
          (p) => p.updated_at,
        );
        return page(read.map((p) => paperCard(p.paper_id)), query);
      }
      const saved = newestFirst(
        D.paper_saves.filter((s) => S.paper_cards[s.paper_id] && (readingOf(s.paper_id)?.step ?? 0) < 1),
        (s) => s.created_at,
      );
      return page(saved.map((s) => paperCard(s.paper_id)), query);
    },
  ],
  ['GET', '/me/reading/stats', () => readingCounts(D.reading_passes)],
];
