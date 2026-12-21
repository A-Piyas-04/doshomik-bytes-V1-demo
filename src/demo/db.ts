import type { PostStatus, PostType } from '@doshomik/shared';
import { AppState, Platform } from 'react-native';
import type { Account, HeldTitle, MediaView, Notification, TopicRef, XpEvent, XpSummary } from '@/api/types';
import { storage } from '@/lib/storage';
import { DB_KEY } from './keys';
import { DEMO_ORIGIN } from './origin';
import {
  fetchSnapshot,
  shiftTimes,
  type CapturedAttempt,
  type CapturedCourseProgress,
  type CapturedQuizAttempt,
  type CapturedReadingPass,
  type Snapshot,
} from './snapshot';
import { restoreUploads } from './uploads';

// The demo's database. `S` is the captured content, read only. `D` is everything the visitor can
// change (likes, follows, comments, progress, answers, XP, their own posts), saved on the device
// after every change, so the demo account carries on where the visitor left it.

export interface PostRow {
  id: string;
  type: PostType;
  caption: string | null;
  topic: TopicRef | null;
  status: PostStatus;
  /** Captured media, or null. */
  media: MediaView | null;
  /** The visitor's own upload (UploadRow), for a post made in the demo. */
  media_id: string | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  created_at: string;
  author_id: string;
  deleted: boolean;
}

export interface CommentRow {
  id: string;
  post_id: string | null;
  paper_id: string | null;
  parent_id: string | null;
  body: string | null;
  author_id: string | null;
  deleted: boolean;
  created_at: string;
}

export type NotificationRow = Omit<Notification, 'actor'> & { actor_id: string };

export interface ProfileRow {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  is_private: boolean;
  created_at: string;
  followers_count: number;
  following_count: number;
  /** Other people's XP line, as captured (only the visitor's own XP changes). */
  xp?: XpSummary;
}

export interface UploadRow {
  id: string;
  kind: 'image' | 'video';
  purpose: 'post' | 'avatar';
  mime_type: string;
  size_bytes: number;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  /** `demo-blob:` references (uploads.ts) on the web, file URIs on a device. */
  url: string | null;
  thumbnail_url: string | null;
  full_url: string | null;
  error: string | null;
  created_at: string;
}

export interface DemoDb {
  /** The schema of this object: a different one starts the demo over. */
  schema: number;
  /** The snapshot it was made from (its own captured_at) and where its links point. */
  captured_at: string;
  origin: string;
  /** How far the captured times were moved: the visitor's first visit minus the capture. */
  offset_ms: number;
  /** Order of answers (question_attempts.id), for XP keys and ties. */
  seq: number;
  me: Omit<Account, 'xp'>;
  interests: string[];
  profiles: Record<string, ProfileRow>;
  posts: PostRow[];
  comments: CommentRow[];
  notifications: NotificationRow[];
  follow_requests: { user_id: string; requested_at: string }[];
  blocks: { user_id: string; blocked_at: string }[];
  saved_posts: { post_id: string; created_at: string }[];
  follows: { user_id: string; status: 'accepted' | 'pending'; updated_at: string }[];
  /** Who follows the visitor (accepted). */
  followers: string[];
  paper_saves: { paper_id: string; created_at: string }[];
  reading_passes: CapturedReadingPass[];
  known_topics: string[];
  completions: { learn_item_id: string; completed_at: string }[];
  course_progress: CapturedCourseProgress[];
  attempts: CapturedAttempt[];
  quiz_attempts: CapturedQuizAttempt[];
  xp: { total: number; title: string | null };
  titles: HeldTitle[];
  xp_events: (XpEvent & { key: string })[];
  uploads: Record<string, UploadRow>;
}

const SCHEMA = 1;

export let S: Snapshot;
export let D: DemoDb;

function initialDb(s: Snapshot, capturedAt: string, offsetMs: number): DemoDb {
  const { xp: _, ...me } = s.me;
  return {
    schema: SCHEMA,
    captured_at: capturedAt,
    origin: DEMO_ORIGIN,
    offset_ms: offsetMs,
    seq: s.attempts.reduce((max, attempt) => Math.max(max, attempt.seq), 0),
    me,
    interests: s.interests.map((field) => field.slug),
    profiles: Object.fromEntries(
      Object.values(s.profiles).map((p) => [
        p.id,
        {
          id: p.id,
          username: p.username,
          display_name: p.display_name,
          bio: p.bio,
          avatar_url: p.avatar_url,
          is_private: p.is_private,
          created_at: p.created_at,
          followers_count: p.followers_count,
          following_count: p.following_count,
          xp: p.xp,
        },
      ]),
    ),
    posts: s.posts.map(({ author, saved_by_me: _saved, share_url: _share, ...post }) => ({ ...post, media_id: null, author_id: author.id, deleted: false })),
    comments: s.comments.map((c) => ({
      id: c.id,
      post_id: c.post_id,
      paper_id: c.paper_id,
      parent_id: c.parent_id,
      body: c.body,
      author_id: c.author?.id ?? null,
      deleted: c.is_deleted,
      created_at: c.created_at,
    })),
    notifications: s.notifications.map(({ actor, ...n }) => ({ ...n, actor_id: actor.id })),
    follow_requests: s.follow_requests.map((r) => ({ user_id: r.id, requested_at: r.requested_at })),
    blocks: s.blocks.map((b) => ({ user_id: b.user.id, blocked_at: b.blocked_at })),
    saved_posts: s.saved_posts,
    follows: s.follows,
    followers: s.followers ?? [],
    paper_saves: s.paper_saves,
    reading_passes: s.reading_passes,
    known_topics: s.known_topics,
    completions: s.completions,
    course_progress: s.course_progress,
    attempts: s.attempts,
    quiz_attempts: s.quiz_attempts,
    xp: s.xp,
    titles: s.my_titles.items,
    xp_events: s.xp_events,
    uploads: {},
  };
}

let loading: Promise<void> | null = null;

/** Loads the captured content and the visitor's saved state, once. Every request waits for it. */
export function ready(): Promise<void> {
  loading ??= load().catch((error: unknown) => {
    loading = null; // the next request tries again
    throw error;
  });
  return loading;
}

async function load(): Promise<void> {
  const [raw, saved] = await Promise.all([fetchSnapshot(), storage.get<DemoDb>(DB_KEY)]);
  const fresh = !saved || saved.schema !== SCHEMA || saved.captured_at !== raw.captured_at || saved.origin !== DEMO_ORIGIN;
  const offsetMs = fresh ? Date.now() - Date.parse(raw.captured_at) : saved.offset_ms;
  S = shiftTimes(raw, offsetMs);
  D = fresh ? initialDb(S, raw.captured_at, offsetMs) : saved;
  await restoreUploads(D);
  if (fresh) persist();
}

let pending: ReturnType<typeof setTimeout> | null = null;

/** Saves the visitor's state shortly after a change (several changes in a row are saved once). */
export function persist(): void {
  if (pending) return;
  pending = setTimeout(flush, 50);
}

/** Saves now if a save is waiting. */
function flush(): void {
  if (!pending) return;
  clearTimeout(pending);
  pending = null;
  void storage.set(DB_KEY, D); // on the web this reaches localStorage synchronously
}

// A change made just before the page goes away (a reload, a closed tab, a switched app) is saved
// at once instead of after the short wait. Uploads finish processing on their own, outside any
// request, so a reload can come right after the last change.
AppState.addEventListener('change', (state) => {
  if (state !== 'active') flush();
});
if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('pagehide', flush);

// ---------- Ids and time ----------

/** A random v4 UUID, like the API's public ids (crypto.randomUUID needs a secure context, so not always there). */
export function uuid(): string {
  const cryptoApi = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  if (cryptoApi?.getRandomValues) cryptoApi.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const nowIso = () => new Date().toISOString();

/** APP_TIMEZONE is Asia/Dhaka: UTC+6 all year (no daylight saving since 2009). */
const DHAKA_MS = 6 * 60 * 60 * 1000;

/** The local day (YYYY-MM-DD) in Dhaka of an instant: practice streaks count these. */
export const dhakaDay = (iso: string | number) => new Date((typeof iso === 'number' ? iso : Date.parse(iso)) + DHAKA_MS).toISOString().slice(0, 10);

/** The start of today in Dhaka, as epoch ms: daily XP caps and "XP today" count from here. */
export function startOfDhakaToday(): number {
  const local = new Date(Date.now() + DHAKA_MS);
  local.setUTCHours(0, 0, 0, 0);
  return local.getTime() - DHAKA_MS;
}

/** The day before (or after) a YYYY-MM-DD day. */
export function shiftDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
