import type {
  Comment,
  Course,
  LearnItem,
  MediaView,
  Notification,
  Page,
  PaperCard,
  Post,
  Profile,
  Quiz,
  QuizBest,
  ReadingPass,
  TopicRef,
  UserSummary,
} from '@/api/types';
import { absolute } from './origin';
import { D, S, type CommentRow, type PostRow, type UploadRow } from './db';
import { badRequest } from './errors';
import { myXpSummary } from './xp';

// The API's response shapes, built from the demo database. The same visibility rules as
// apps/api/src/db/visibility.ts decide what the visitor sees.

export type Query = Record<string, string | undefined>;

// ---------- Paging ----------

/**
 * One page of a list, in the list's order. The cursor is the offset as text: opaque to the app,
 * like the API's encrypted keyset cursors.
 */
export function page<T>(items: T[], query: Query, defaultLimit = 20): Page<T> {
  const limit = query.limit === undefined ? defaultLimit : Number(query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw badRequest('limit must be between 1 and 50', 'VALIDATION_ERROR');
  const offset = query.cursor ? Number(query.cursor) : 0;
  if (!Number.isInteger(offset) || offset < 0) throw badRequest('Invalid cursor', 'INVALID_CURSOR');
  const end = offset + limit;
  return { items: items.slice(offset, end), next_cursor: end < items.length ? String(end) : null };
}

/** Newest first by a timestamp (ISO strings sort as text). */
export const newestFirst = <T>(items: T[], at: (item: T) => string) => [...items].sort((a, b) => at(b).localeCompare(at(a)));
export const oldestFirst = <T>(items: T[], at: (item: T) => string) => [...items].sort((a, b) => at(a).localeCompare(at(b)));

// ---------- People ----------

export const meId = () => D.me.id;

export function userSummary(id: string): UserSummary | null {
  const profile = D.profiles[id];
  return profile ? { id, username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url } : null;
}

/** Either side blocked the other. The captured accounts never block the visitor, so only the visitor's blocks count. */
export const isBlocked = (userId: string) => D.blocks.some((block) => block.user_id === userId);

export const followOf = (userId: string) => D.follows.find((follow) => follow.user_id === userId);

/** The profile can be opened: an account the visitor hasn't blocked (or their own). */
export const canSeeProfile = (userId: string) => !!D.profiles[userId] && (userId === meId() || !isBlocked(userId));

/** Their posts can be seen: a visible profile that is public, followed (accepted), or the visitor's own. */
export function canSeeContentOf(userId: string): boolean {
  if (!canSeeProfile(userId)) return false;
  const profile = D.profiles[userId]!;
  return userId === meId() || !profile.is_private || followOf(userId)?.status === 'accepted';
}

export function profileView(id: string): Profile {
  const p = D.profiles[id]!;
  const isMe = id === meId();
  return {
    id,
    username: p.username,
    display_name: p.display_name,
    bio: p.bio,
    avatar_url: p.avatar_url,
    is_private: p.is_private,
    created_at: p.created_at,
    is_me: isMe,
    posts_count: D.posts.filter((post) => post.author_id === id && post.status === 'published' && !post.deleted).length,
    followers_count: p.followers_count,
    following_count: p.following_count,
    xp: isMe ? myXpSummary() : p.xp,
    follow_status: isMe ? 'none' : (followOf(id)?.status ?? 'none'),
  };
}

// ---------- Media ----------

export function uploadView(upload: UploadRow): MediaView {
  const ready = upload.status === 'ready';
  return {
    id: upload.id,
    kind: upload.kind,
    status: upload.status,
    width: upload.width,
    height: upload.height,
    duration_seconds: upload.duration_seconds,
    url: ready ? upload.url : null,
    thumbnail_url: ready ? upload.thumbnail_url : null,
    full_url: ready ? upload.full_url : null,
  };
}

// ---------- Posts ----------

export const findPost = (id: string) => D.posts.find((post) => post.id === id);

/** A post the visitor may see. Authors also see their own posts still processing. */
export function isVisiblePost(post: PostRow): boolean {
  if (post.deleted) return false;
  if (post.status !== 'published' && !(post.status === 'processing' && post.author_id === meId())) return false;
  return canSeeContentOf(post.author_id);
}

/** A post that may show in Explore and search: published, from a public account the visitor may see. */
export function isSearchablePost(post: PostRow): boolean {
  const author = D.profiles[post.author_id];
  return !post.deleted && post.status === 'published' && !!author && !author.is_private && canSeeProfile(post.author_id);
}

export function postView(post: PostRow): Post {
  const upload = post.media_id ? D.uploads[post.media_id] : undefined;
  return {
    id: post.id,
    type: post.type,
    caption: post.caption,
    topic: post.topic,
    status: post.status,
    media: upload ? uploadView(upload) : post.media,
    like_count: post.like_count,
    comment_count: post.comment_count,
    liked_by_me: post.liked_by_me,
    saved_by_me: D.saved_posts.some((saved) => saved.post_id === post.id),
    created_at: post.created_at,
    author: userSummary(post.author_id)!,
    share_url: absolute(`/p/${post.id}`),
  };
}

// ---------- Comments and notifications ----------

export function commentView(row: CommentRow): Comment {
  const author = row.author_id ? userSummary(row.author_id) : null;
  const hidden = row.deleted || !author;
  return {
    id: row.id,
    post_id: row.post_id,
    paper_id: row.paper_id,
    parent_id: row.parent_id,
    body: hidden ? null : row.body,
    author: hidden ? null : author,
    is_deleted: hidden,
    created_at: row.created_at,
    reply_count: D.comments.filter((reply) => reply.parent_id === row.id).length,
  };
}

export function notificationView(row: (typeof D.notifications)[number]): Notification {
  const { actor_id, ...rest } = row;
  return { ...rest, actor: userSummary(actor_id)! };
}

// ---------- Topics and learn ----------

export function topicRef(slug: string | null | undefined): TopicRef | null {
  const topic = slug ? S.topics.find((t) => t.slug === slug) : undefined;
  return topic ? { slug: topic.slug, name: topic.name, field: topic.field?.slug ?? null } : null;
}

export function learnItemView(id: string): LearnItem {
  const { has_html: _, ...item } = S.learn_items[id]!;
  return item;
}

export const isCompleted = (learnItemId: string) => D.completions.some((c) => c.learn_item_id === learnItemId);

export const progressOf = (courseId: string) => D.course_progress.find((p) => p.course_id === courseId);

export function courseView(id: string): Course {
  const c = S.courses[id]!;
  const progress = progressOf(id);
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    thumbnail_url: c.thumbnail_url,
    external_url: c.external_url,
    field: c.field,
    created_at: c.created_at,
    share_url: c.share_url,
    item_count: c.item_count,
    my_progress: progress ? { last_position: progress.last_position, completed_at: progress.completed_at } : null,
  };
}

// ---------- Quizzes ----------

/** The visitor's best finished run of a quiz: passed first, then the most right answers, then the earliest. */
function bestRun(quizId: string): QuizBest | null {
  const runs = D.quiz_attempts
    .filter((run) => run.quiz_id === quizId && run.finished_at)
    .sort(
      (a, b) =>
        Number(b.passed) - Number(a.passed) || (b.correct_count ?? 0) - (a.correct_count ?? 0) || a.finished_at!.localeCompare(b.finished_at!),
    );
  const best = runs[0];
  return best ? { correct: best.correct_count ?? 0, total: best.question_count ?? 0, passed: !!best.passed, finished_at: best.finished_at! } : null;
}

export function quizView(id: string): Quiz {
  const { question_ids: _, course, ...quiz } = S.quizzes[id]!;
  return {
    ...quiz,
    course: course ? { ...course, completed_by_me: !!progressOf(course.id)?.completed_at } : null,
    my_best: bestRun(id),
  };
}

/** A quiz's questions that exist (are published), in order. */
export const quizQuestionIds = (quizId: string) => S.quizzes[quizId]!.question_ids.filter((qid) => S.questions[qid]);

// ---------- Papers ----------

export const readingOf = (paperId: string) => D.reading_passes.find((pass) => pass.paper_id === paperId);

export function readingView(paperId: string): ReadingPass | null {
  const pass = readingOf(paperId);
  if (!pass) return null;
  const { paper_id: _, ...rest } = pass;
  return rest;
}

/** The viewer's save and reading step on any paper card. */
export function withPaperState<T extends { id: string }>(card: T): T & Pick<PaperCard, 'saved_by_me' | 'my_step'> {
  return { ...card, saved_by_me: D.paper_saves.some((save) => save.paper_id === card.id), my_step: readingOf(card.id)?.step ?? 0 };
}

export const paperCard = (id: string): PaperCard => withPaperState(S.paper_cards[id]!);
