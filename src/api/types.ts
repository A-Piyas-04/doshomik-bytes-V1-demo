import type {
  ContentLang,
  LearnItemKind,
  MediaKind,
  MediaStatus,
  NotificationType,
  PaperBriefSection,
  PaperEdgeIntent,
  PostStatus,
  PostType,
  PrerequisiteLinkKind,
  QuestionKind,
  ReadingStep,
  ReportReason,
  ReportTargetType,
} from '@doshomik/shared';

// Response shapes of the API (apps/api), as the app reads them. Dates are ISO strings.

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export interface Ref {
  slug: string;
  name: string;
}

/** A topic as other objects carry it: with the slug of its learn area, for colour. */
export interface TopicRef extends Ref {
  field?: string | null;
}

export interface UserSummary {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface Account extends UserSummary {
  email: string;
  bio: string | null;
  role: 'user' | 'moderator' | 'admin';
  is_private: boolean;
  created_at: string;
  email_verified: boolean;
  two_factor_enabled: boolean;
  /** Total XP, level and the alias shown (migration 008). */
  xp?: XpSummary;
}

// ---------- XP, levels and aliases ----------

/** An alias (title), in English and Bangla. */
export interface TitleRef {
  slug: string;
  name: string;
  name_bn: string;
}

export interface TitleDetail extends TitleRef {
  description: string | null;
  description_bn: string | null;
}

/** What an action paid, on every response that can pay XP. */
export interface XpGain {
  awarded: number;
  total: number;
  level: number;
  /** The highest level this action reached, with its alias; null when no level was reached. */
  level_up: { level: number; title: TitleRef } | null;
}

/** The XP line on `/me` and profiles. */
export interface XpSummary {
  total: number;
  level: number;
  title: TitleRef;
}

export interface Level {
  level: number;
  min_xp: number;
  title: TitleDetail;
}

/** `GET /me/xp`. */
export interface MyXp {
  total: number;
  today: number;
  level: Level;
  next_level: (Level & { xp_to_go: number }) | null;
  /** 0–1 of the way from this level to the next; 1 at the top. */
  progress: number;
  title: TitleRef;
  title_is_automatic: boolean;
}

export interface XpEvent {
  id: string;
  rule: string;
  name: string;
  name_bn: string;
  amount: number;
  note: string | null;
  target: { type: 'learn_item' | 'course' | 'question' | 'quiz'; id: string; title: string } | null;
  created_at: string;
}

export interface XpRule {
  code: string;
  name: string;
  name_bn: string;
  xp: number;
  daily_cap: number | null;
}

export interface HeldTitle extends TitleDetail {
  level: number | null;
  source: 'level' | 'staff';
  unlocked_at: string;
}

/** `GET /me/titles`. */
export interface MyTitles {
  items: HeldTitle[];
  displayed: string;
  automatic: boolean;
}

export interface Profile extends UserSummary {
  bio: string | null;
  is_private: boolean;
  created_at: string;
  is_me: boolean;
  posts_count: number;
  followers_count: number;
  following_count: number;
  follow_status: 'none' | 'pending' | 'accepted';
  xp?: XpSummary;
}

export interface Suggestion extends UserSummary {
  is_private: boolean;
  followers_count: number;
}

export interface MediaView {
  id: string;
  kind: MediaKind;
  status: MediaStatus;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  url: string | null;
  thumbnail_url: string | null;
  full_url: string | null;
}

export interface Post {
  id: string;
  type: PostType;
  caption: string | null;
  topic: TopicRef | null;
  status: PostStatus;
  media: MediaView | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  saved_by_me: boolean;
  created_at: string;
  author: UserSummary;
  share_url: string;
}

export interface Comment {
  id: string;
  post_id: string | null;
  paper_id: string | null;
  parent_id: string | null;
  body: string | null;
  author: UserSummary | null;
  is_deleted: boolean;
  created_at: string;
  reply_count: number;
}

export interface Notification {
  id: string;
  type: NotificationType;
  post_id: string | null;
  comment_id: string | null;
  paper_id: string | null;
  is_read: boolean;
  created_at: string;
  actor: UserSummary;
  /** For title_unlocked: the alias, and its level when a level brought it (null for a staff grant). */
  title?: (TitleRef & { level: number | null }) | null;
}

export interface FollowRequest extends UserSummary {
  requested_at: string;
}

// ---------- Research ----------

export interface Field {
  slug: string;
  name: string;
  description: string | null;
  position: number;
}

/** A paper as lists show it. */
export interface PaperCard {
  id: string;
  title: string;
  authors: string | null;
  year: number | null;
  venue: string | null;
  created_at: string;
  field: Ref;
  share_url: string;
  question: { en: string | null; bn: string | null };
  tldr: string | null;
  citation_count: number | null;
  hf_upvotes: number | null;
  trend_rank: number | null;
  is_trending: boolean;
  is_new: boolean;
  saved_by_me: boolean;
  my_step: ReadingStep;
}

/** A word or phrase paper search also looked for ("delivery" → "shipping"). */
export interface SearchRelatedTerm {
  term: string;
  /** The query word it came from. */
  from: string;
  source: 'family' | 'acronym' | 'synonym' | 'meaning';
}

/** What paper search understood from the query (GET /papers/search). */
export interface SearchQueryInfo {
  /** What the results are for: the query as typed, or as corrected. */
  text: string;
  original: string;
  /** Set when the results are for a corrected spelling ("Showing results for …"). */
  corrected: string | null;
  /** A likelier spelling, when the query as typed still found papers ("Did you mean …"). */
  did_you_mean: string | null;
  related: SearchRelatedTerm[];
  /** Whether the meaning model ranked these results. */
  semantic: boolean;
}

/** A search result: the paper card, how it matched, and the title words to mark. */
export interface PaperSearchHit extends PaperCard {
  match: { kind: 'exact' | 'related' | 'meaning'; highlight: string[] };
}

export interface PaperSearchPage extends Page<PaperSearchHit> {
  query: SearchQueryInfo;
}

/** As-you-type suggestions (GET /papers/search/suggest). */
export interface PaperSuggestions {
  completions: { text: string; kind: 'phrase' | 'word' | 'correction' }[];
  papers: { id: string; title: string; field: Ref }[];
  /** The query with its typos corrected, when it had any. */
  correction: string | null;
}

/**
 * The storage keys of a Paper Card's sections. Mirrors PAPER_SUMMARY_SECTIONS in packages/shared
 * (the app does not depend on that package); the app's 11 parts are built from these in
 * features/research/summary/sections.ts.
 */
export type PaperSummarySection =
  | 'key_idea'
  | 'problem'
  | 'research_gap'
  | 'questions'
  | 'contributions'
  | 'method'
  | 'data'
  | 'findings'
  | 'evaluation'
  | 'limitations'
  | 'applications';

/** A figure from the paper, with its text in the card's language (English when there is none). */
export interface PaperFigure {
  id: string;
  /** As the paper names it: "Figure 2", "Table 1". */
  label: string;
  page: number | null;
  url: string | null;
  thumbnail_url: string | null;
  full_url: string | null;
  /** Where the figure is in the paper itself (its PDF page), when the app shows no image of it. */
  source_url?: string | null;
  width: number | null;
  height: number | null;
  caption: string;
  explanation: string | null;
  /** The sections it also illustrates, in part order. */
  sections: PaperSummarySection[];
}

/** One language's Paper Card: each section's paragraphs or list items, in order, and the paper's figures. */
export interface CardContent {
  sections: Partial<Record<PaperSummarySection, string[]>>;
  figures: PaperFigure[];
  /** The card's explainer video, narrated in the card's language; null when it has none yet. */
  explainer: MediaView | null;
  /** The card's Breakdown videos, one per brief section that has one (problem, method, data, results, limits). */
  section_videos: Partial<Record<PaperBriefSection, MediaView>>;
  source: 'staff' | 'ai';
  updated_at: string;
}

export interface ReadingPass {
  step: ReadingStep;
  note: string | null;
  explored_at: string | null;
  studied_at: string | null;
  reproduced_at: string | null;
  updated_at: string;
}

export interface PaperDetail extends PaperCard {
  paper_url: string;
  abstract: string | null;
  doi: string | null;
  arxiv_id: string | null;
  published_on: string | null;
  links: { open_url: string; pdf_url: string | null; code_url: string | null };
  cards: Partial<Record<ContentLang, CardContent>>;
  my_reading: ReadingPass | null;
}

export interface PrerequisiteLink {
  kind: PrerequisiteLinkKind;
  id: string;
  title: string | null;
  minutes?: number | null;
  question_count?: number;
  seconds?: number | null;
}

export interface Prerequisite {
  slug: string;
  name: string;
  summary: string | null;
  label: string;
  why: string | null;
  suggested_by: 'staff' | 'ai';
  link: PrerequisiteLink | null;
  known: boolean;
  done: boolean;
}

export interface LearnFirst {
  total: number;
  ready: number;
  ai_suggested: boolean;
  topic_count: number;
  topics_with_learn_items: number;
  topics: Prerequisite[];
}

export interface LineagePaper extends PaperCard {
  intent: PaperEdgeIntent | null;
  is_influential: boolean;
}

export interface Lineage {
  builds_on: LineagePaper[];
  built_on_by: LineagePaper[];
}

export interface Step {
  step: number;
  note: string | null;
  paper: PaperCard;
  /**
   * Set when the step's paper is not in the app's library (the demo's sample roadmaps): its
   * official page or PDF, opened outside the app instead of the paper page.
   */
  external_url?: string | null;
}

export interface Roadmap {
  field: { slug: string; name: string; description: string | null };
  steps: Step[];
}

export interface ReadingCounts {
  explored: number;
  studied: number;
  reproduced: number;
}

export interface ReadingStats {
  this_month: ReadingCounts;
  total: ReadingCounts;
}

export interface UserReadingStats {
  visible: boolean;
  this_month: ReadingCounts | null;
  total: ReadingCounts | null;
}

// ---------- Learn and practice ----------

export interface Topic {
  slug: string;
  name: string;
  summary: string | null;
  field: Ref | null;
}

export interface LearnItem {
  id: string;
  topic: TopicRef | null;
  title: string;
  kind: LearnItemKind;
  body: string | null;
  media: MediaView | null;
  media_url: string | null;
  duration_seconds: number | null;
  created_at: string;
}

/** `GET /learn-items/:id`: the item plus the viewer's own state. */
export interface LearnItemDetail extends LearnItem {
  /** Marked done, or reached as a course step. */
  completed_by_me: boolean;
  /** An interactive or diagram lesson's page (one self-contained HTML document); null for the other kinds. */
  html: string | null;
}

export interface TopicDetail extends Topic {
  learn_items: LearnItem[];
}

export interface Course {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  external_url: string | null;
  field: Ref | null;
  created_at: string;
  share_url: string;
  item_count: number;
  my_progress: { last_position: number; completed_at: string | null } | null;
}

export interface CourseDetail extends Course {
  items: (LearnItem & { step: number })[];
  /**
   * Runs of steps on one concept, in order (the server reads them from the steps). Each carries its
   * chapter quiz, or null. Optional for responses from before chapter quizzes (12 Dec 2026).
   */
  chapters?: CourseChapter[];
  /** The course's exam (one per course), taken after the whole course, or null when it has none. */
  exam: Quiz | null;
}

export interface CourseChapter {
  n: number;
  /** The chapter's concept; null only when no step of the course has one. */
  topic: TopicRef | null;
  first_step: number;
  last_step: number;
  /** The quiz after this chapter, or null. */
  quiz: Quiz | null;
}

export interface Question {
  id: string;
  topic: TopicRef | null;
  kind: QuestionKind;
  prompt: string;
  options: string[] | null;
  /** Short answers only: `number` when the answer is a plain number (the app opens a number keyboard). */
  answer_format?: 'number' | 'text' | null;
}

/** Which questions a practice session draws (`/practice/questions`). */
export interface PracticeFilter {
  field?: string;
  topic?: string;
  course?: string;
  /** `mistakes`: questions whose latest answer was wrong. `recent`: from recently studied concepts. */
  mode?: 'mistakes' | 'recent';
  /** Exactly these questions, in this order (retrying one, or a session's misses). */
  ids?: string[];
}

/** What the Practice tab can offer right now (`/me/practice/modes`). */
export interface PracticeModes {
  recent: { topics: TopicRef[]; question_count: number };
  mistakes: { question_count: number };
}

/** A concept with questions to practise, and the viewer's record on it (`/practice/topics`). */
export interface PracticeTopic {
  slug: string;
  name: string;
  field: string | null;
  question_count: number;
  attempts: number;
  correct: number;
}

export interface AnswerResult {
  correct: boolean;
  correct_answer: string;
  explanation: string | null;
  xp?: XpGain;
}

/** A quiz or exam run, scored on the server. A timed run's `deadline_at` is fixed when it starts. */
export interface QuizRun {
  id: string;
  quiz_id: string;
  started_at: string;
  /** Answers are refused after this (plus a few seconds of grace); null when untimed. */
  deadline_at: string | null;
  time_limit_seconds: number | null;
  pass_percent: number;
  question_count: number | null;
}

export interface QuizRunResult {
  id: string;
  quiz_id: string;
  started_at: string;
  deadline_at: string | null;
  finished_at: string;
  question_count: number;
  answered_count: number;
  correct_count: number;
  /** Judged against `pass_percent` when the run finished. */
  passed: boolean;
  pass_percent: number;
  xp: XpGain;
}

/** A finished run in the viewer's history (`/me/quiz-attempts`). */
export interface QuizAttempt {
  id: string;
  quiz: { id: string; title: string };
  started_at: string;
  finished_at: string;
  question_count: number;
  answered_count: number;
  correct_count: number;
  passed: boolean;
}

export interface PracticeStats {
  attempts: number;
  correct: number;
  accuracy: number | null;
  streak_days: number;
  /** The last 7 days, rolling. */
  week?: { attempts: number; correct: number };
  topics: { slug: string; name: string; attempts: number; correct: number; accuracy: number }[];
}

export interface HistoryEntry {
  question_id: string;
  prompt: string;
  topic: TopicRef | null;
  answer: string;
  is_correct: boolean;
  created_at: string;
  correct_answer?: string;
  explanation?: string | null;
}

/** What a quiz tests: one concept (a concept exam), one chapter of a course, or a whole course (the course's exam). */
export type QuizKind = 'concept' | 'chapter' | 'course';

/** Filters on `/quizzes` (they combine). */
export interface QuizFilter {
  kind?: QuizKind;
  field?: string;
  topic?: string;
  /** A course's id: its exam and its chapter quizzes. */
  course?: string;
}

/** The viewer's best finished run: a passed one first, then the most right answers. */
export interface QuizBest {
  correct: number;
  total: number;
  passed: boolean;
  finished_at: string;
}

export interface Quiz {
  id: string;
  title: string;
  kind: QuizKind;
  /** A concept exam's or chapter quiz's concept; null for a course exam. */
  topic: TopicRef | null;
  /** A course exam's or chapter quiz's course; null for a concept exam. */
  course: { id: string; title: string; field: string | null; completed_by_me: boolean } | null;
  created_at: string;
  question_count: number;
  /** The share of right answers that passes, 1 to 100. */
  pass_percent: number;
  /** Null when untimed. */
  time_limit_seconds: number | null;
  /** The viewer's best finished run; null when they haven't finished one. */
  my_best: QuizBest | null;
}

export interface QuizDetail extends Quiz {
  questions: Question[];
}

// ---------- Search ----------

export interface SearchResults {
  users?: (UserSummary & { is_private: boolean })[];
  posts?: Post[];
  topics?: { slug: string; name: string; summary: string | null; field: Ref | null }[];
  learn_items?: { id: string; topic: Ref | null; title: string; kind: LearnItemKind }[];
  courses?: { id: string; title: string; description: string | null; thumbnail_url: string | null; external_url: string | null; field: Ref | null }[];
  papers?: PaperCard[];
}

export type SearchType = keyof SearchResults;

export interface Suggestion2 {
  type: 'topic' | 'paper' | 'course' | 'user';
  id: string;
  label: string;
  /** The learn area's slug (topics, papers, courses); people have none. */
  field?: string | null;
}

export interface UploadSlot {
  media: { id: string; status: MediaStatus };
  upload: { method: 'PUT'; url: string; headers: Record<string, string>; expires_at: string };
}

export interface ReportInput {
  target_type: ReportTargetType;
  target_id: string;
  reason: ReportReason;
  details?: string;
}
