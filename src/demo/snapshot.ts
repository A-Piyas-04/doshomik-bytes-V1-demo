import type {
  Account,
  Comment,
  CourseChapter,
  CourseDetail,
  Field,
  FollowRequest,
  HeldTitle,
  LearnFirst,
  LearnItem,
  Level,
  Lineage,
  MyTitles,
  Notification,
  PaperCard,
  PaperDetail,
  Post,
  Profile,
  Question,
  Quiz,
  Ref,
  Roadmap,
  Topic,
  TopicDetail,
  UserSummary,
  XpEvent,
  XpRule,
} from '@/api/types';
import { absolute, absoluteLinks } from './origin';

// The content the demo serves, as tools/capture.mjs wrote it to public/demo-data/snapshot.json:
// the API's own responses, with the viewer's state (likes, saves, progress, answers, XP) split out
// so the demo API can recompute it the way the real one does.

export type CapturedLearnItem = LearnItem & { has_html: boolean };
export type CapturedCourse = Omit<CourseDetail, 'my_progress' | 'exam' | 'chapters'> & {
  exam_id: string | null;
  chapters: (Omit<CourseChapter, 'quiz'> & { quiz_id: string | null })[];
};
export type CapturedQuiz = Omit<Quiz, 'my_best' | 'course'> & {
  course: { id: string; title: string; field: string | null } | null;
  question_ids: string[];
};
export type CapturedQuestion = Question & { answer: string; explanation: string | null };
export type CapturedPaperCard = Omit<PaperCard, 'saved_by_me' | 'my_step'>;

export interface CapturedPaper {
  detail: Omit<PaperDetail, 'saved_by_me' | 'my_step' | 'my_reading'>;
  learn_first: LearnFirst;
  lineage: Lineage;
  related: string[];
}

export interface CapturedReadingPass {
  paper_id: string;
  step: 0 | 1 | 2 | 3;
  note: string | null;
  explored_at: string | null;
  studied_at: string | null;
  reproduced_at: string | null;
  updated_at: string;
}

export interface CapturedAttempt {
  seq: number;
  question_id: string;
  answer: string;
  is_correct: boolean;
  created_at: string;
  quiz_attempt_id: string | null;
}

export interface CapturedQuizAttempt {
  id: string;
  quiz_id: string;
  started_at: string;
  deadline_at: string | null;
  finished_at: string | null;
  question_count: number | null;
  answered_count: number | null;
  correct_count: number | null;
  passed: boolean | null;
}

export interface CapturedCourseProgress {
  course_id: string;
  last_position: number;
  completed_at: string | null;
  updated_at: string;
}

export interface Snapshot {
  version: number;
  captured_at: string;
  me: Account;
  fields: Field[];
  interests: Ref[];
  topics: Topic[];
  topic_details: Record<string, TopicDetail>;
  learn_items: Record<string, CapturedLearnItem>;
  learn_item_order: string[];
  courses: Record<string, CapturedCourse>;
  course_order: string[];
  quizzes: Record<string, CapturedQuiz>;
  quiz_order: string[];
  questions: Record<string, CapturedQuestion>;
  profiles: Record<string, Profile>;
  posts: Post[];
  comments: Comment[];
  notifications: Notification[];
  follow_requests: FollowRequest[];
  blocks: { user: UserSummary; blocked_at: string }[];
  saved_posts: { post_id: string; created_at: string }[];
  follows: { user_id: string; status: 'accepted' | 'pending'; updated_at: string }[];
  followers: string[];
  paper_order: string[];
  paper_cards: Record<string, CapturedPaperCard>;
  papers: Record<string, CapturedPaper>;
  roadmaps: Record<string, Omit<Roadmap, 'steps'> & { steps: { step: number; note: string | null; paper_id: string }[] }>;
  paper_saves: { paper_id: string; created_at: string }[];
  reading_passes: CapturedReadingPass[];
  known_topics: string[];
  completions: { learn_item_id: string; completed_at: string }[];
  course_progress: CapturedCourseProgress[];
  attempts: CapturedAttempt[];
  quiz_attempts: CapturedQuizAttempt[];
  xp: { total: number; title: string | null };
  my_titles: MyTitles & { items: HeldTitle[] };
  levels: Level[];
  xp_rules_shown: XpRule[];
  xp_rules: (XpRule & { is_active: boolean })[];
  xp_events: (XpEvent & { key: string })[];
}

/** An ISO timestamp with a time ("2026-12-20T20:43:26.066Z"). Dates alone ("2026-05-01") stay as they are. */
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/**
 * Moves every timestamp by `offsetMs`. The demo keeps the account as it was when it was captured,
 * relative to the visitor's first visit: a post from "2 days ago" stays 2 days old, and what was
 * earned "today" counts as today.
 */
export function shiftTimes<T>(value: T, offsetMs: number): T {
  if (typeof value === 'string') return (TIMESTAMP.test(value) ? new Date(Date.parse(value) + offsetMs).toISOString() : value) as T;
  if (Array.isArray(value)) return value.map((entry) => shiftTimes(entry, offsetMs)) as T;
  if (value && typeof value === 'object') {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) copy[key] = shiftTimes(entry, offsetMs);
    return copy as T;
  }
  return value;
}

/** Fetches the captured content. Links come back absolute; times are shifted by the caller. */
export async function fetchSnapshot(): Promise<Snapshot> {
  const response = await fetch(absolute('/demo-data/snapshot.json'));
  if (!response.ok) throw new Error(`Demo data missing (HTTP ${response.status}). Run \`pnpm capture\`.`);
  return absoluteLinks((await response.json()) as Snapshot);
}

const lessonPages = new Map<string, Promise<string | null>>();

/** An interactive, diagram or board lesson's page, fetched once when it is first opened. */
export function fetchLessonHtml(id: string): Promise<string | null> {
  let page = lessonPages.get(id);
  if (!page) {
    page = fetch(absolute(`/demo-data/lessons/${id}.html`))
      .then((response) => (response.ok ? response.text() : null))
      .catch(() => null);
    lessonPages.set(id, page);
    // A failed fetch is retried the next time the lesson opens.
    void page.then((html) => html === null && lessonPages.delete(id));
  }
  return page;
}
