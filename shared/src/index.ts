// Values shared by the API and the apps. Enum lists mirror the CHECK constraints
// in the database migrations; change both together.

export const REEL_MAX_SECONDS = 90;
export const LEARN_VIDEO_MAX_SECONDS = 20 * 60;

export const USERNAME_PATTERN = /^[a-z0-9_.]{3,30}$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** Autocomplete: wait this long after the last keystroke and need this many characters. */
export const SEARCH_SUGGEST_DEBOUNCE_MS = 250;
export const SEARCH_SUGGEST_MIN_CHARS = 2;
export const SEARCH_SUGGEST_MAX_CHARS = 100;
/** Paper search (GET /papers/search): the longest query, room for a sentence describing an idea. */
export const PAPER_SEARCH_MAX_CHARS = 200;

export const USER_ROLES = ['user', 'moderator', 'admin'] as const;
export const USER_STATUSES = ['active', 'suspended', 'deleted'] as const;
/** 'inactive': unfollowed, withdrawn or declined. The row stays so a re-follow doesn't notify again; the API reports it as 'none'. */
export const FOLLOW_STATUSES = ['accepted', 'pending', 'inactive'] as const;
export const PLATFORMS = ['android', 'ios', 'web'] as const;

export const POST_TYPES = ['text', 'image', 'reel'] as const;
export const POST_STATUSES = ['processing', 'published', 'removed'] as const;
/** 'title_unlocked': the user reached a level (and its alias) or was granted an alias (migration 008). */
export const NOTIFICATION_TYPES = ['follow', 'follow_request', 'like', 'comment', 'reply', 'post_ready', 'title_unlocked'] as const;

export const MEDIA_KINDS = ['image', 'video'] as const;
export const MEDIA_PURPOSES = ['post', 'avatar', 'learn', 'paper_figure'] as const;
export const MEDIA_STATUSES = ['uploading', 'processing', 'ready', 'failed'] as const;

export const CONTENT_STATUSES = ['draft', 'published', 'archived'] as const;
/**
 * 'interactive' (something to try), 'diagram' (a designed static explanation) and 'board' (a worked
 * example on paper: annotated equation, numbers step by step, a check) are each one self-contained
 * HTML page, shown in a sandboxed web view (migrations 010 and 012).
 */
export const LEARN_ITEM_KINDS = ['video', 'image', 'text', 'interactive', 'diagram', 'board'] as const;
/** The learn item kinds whose content is an HTML page in `html`. */
export const HTML_LEARN_ITEM_KINDS = ['interactive', 'diagram', 'board'] as const;
export const QUESTION_KINDS = ['mcq', 'short'] as const;

// Practice tab (4 Dec 2026)
/** `mode` on GET /practice/questions: questions the viewer last got wrong, or from topics they studied lately. */
export const PRACTICE_MODES = ['mistakes', 'recent'] as const;
/** How a short answer is typed: a plain number (number keyboard) or text. Multiple choice questions have none (null). */
export const ANSWER_FORMATS = ['number', 'text'] as const;
/** `result` on GET /me/practice/history. */
export const PRACTICE_RESULTS = ['right', 'wrong'] as const;
/** "Recently studied" topics: lessons done or course steps reached in this many days, at most this many topics. */
export const PRACTICE_RECENT_DAYS = 14;
export const PRACTICE_RECENT_TOPICS = 5;
/** GET /practice/questions?ids=: at most this many question ids. */
export const PRACTICE_IDS_MAX = 20;

// Exams (5 Dec 2026, migration 011)
/**
 * What a quiz tests (stored as quizzes.kind since migration 014): one concept (`topic`, optional,
 * no course), one chapter of a course (`course` and the chapter's concept `topic`, one live quiz per
 * chapter), or a whole course (`course`, no topic, one live exam per course).
 */
export const QUIZ_KINDS = ['concept', 'chapter', 'course'] as const;
/** The share of right answers that passes a quiz or exam, when staff don't set one. */
export const QUIZ_PASS_PERCENT_DEFAULT = 70;
/** A timed exam's limit, in seconds: at least a minute, at most three hours. */
export const QUIZ_TIME_LIMIT_MIN_SECONDS = 60;
export const QUIZ_TIME_LIMIT_MAX_SECONDS = 3 * 60 * 60;
/** How late an answer to a timed run is still accepted after its deadline (network and clock slack). */
export const QUIZ_TIME_GRACE_SECONDS = 15;

export const PAPER_STATUSES = ['saved', 'reading', 'completed'] as const;

// Research tab (migration 005)
/** Languages a Paper Card, a trail or other content can be written in. */
export const CONTENT_LANGS = ['en', 'bn'] as const;
/** Reading tracker steps: 0 = not read yet. */
export const READING_STEPS = [0, 1, 2, 3] as const;
export const READING_STEP_LABELS = {
  1: { en: 'Explored', bn: 'দেখা হয়েছে' },
  2: { en: 'Studied', bn: 'পড়া হয়েছে' },
  3: { en: 'Reproduced', bn: 'রিপ্রোডিউস' },
} as const;
export const PAPER_NOTE_MAX_LENGTH = 400;
/** A paper shows the "New" badge for this many days after its publication date. */
export const PAPER_NEW_DAYS = 30;
/** A paper counts as trending while it was on Hugging Face daily papers within this many days. */
export const PAPER_TRENDING_DAYS = 14;
export const PAPER_CARD_SOURCES = ['staff', 'ai'] as const;
/**
 * The text sections of a Paper Card, in order (migration 013's summary_sections rows: same keys,
 * order and shapes; a test compares them). 'text' holds paragraphs, 'list' numbered items;
 * maxItems caps either. The app shows them as 11 parts: 'evaluation' inside the findings part, and
 * the paper's figures as a part of their own after it.
 */
export const PAPER_SUMMARY_SECTIONS = [
  { key: 'key_idea', shape: 'text', maxItems: 2 },
  { key: 'problem', shape: 'text', maxItems: 3 },
  { key: 'research_gap', shape: 'text', maxItems: 3 },
  { key: 'questions', shape: 'list', maxItems: 20 }, // item 1 is the headline question
  { key: 'contributions', shape: 'list', maxItems: 12 },
  { key: 'method', shape: 'list', maxItems: 30 },
  { key: 'data', shape: 'text', maxItems: 3 },
  { key: 'findings', shape: 'text', maxItems: 4 },
  { key: 'evaluation', shape: 'text', maxItems: 3 },
  { key: 'limitations', shape: 'text', maxItems: 3 },
  { key: 'applications', shape: 'list', maxItems: 12 },
] as const;
export const PAPER_SUMMARY_SECTION_KEYS = PAPER_SUMMARY_SECTIONS.map((section) => section.key) as [PaperSummarySection, ...PaperSummarySection[]];
/**
 * The five sections of a paper's brief, in reading order: Problem, Dataset (`data`), Experiments
 * (`method`), Results, Limitations. This list alone sets the order on the page, in the reading
 * progress and in the video viewer. A key names its content, never its place (`@doshomik/shared/papers` briefs). Also the
 * sections a Breakdown video can belong to (migration 017's paper_section_videos.section check).
 */
export const PAPER_BRIEF_SECTIONS = ['problem', 'data', 'method', 'results', 'limits'] as const;
/** The longest paragraph or item of a section (the database allows 5,000). */
export const PAPER_SUMMARY_ENTRY_MAX_LENGTH = 3000;
/** Why a figure from a paper may be shown. 'demo_only' figures are never served in production. */
export const PAPER_FIGURE_REUSE_BASES = ['open_licence', 'permission', 'demo_only'] as const;
export const PAPER_FIGURES_MAX = 20;
export const PAPER_EDGE_INTENTS = ['background', 'supporting', 'contrasting'] as const;
export const PAPER_EDGE_SOURCES = ['semantic_scholar', 'openalex', 'staff'] as const;
export const RESEARCH_OUTPUT_KINDS = ['reading_map', 'landscape_map', 'roadmap', 'comparison', 'claim_check'] as const;
export const TRAIL_STATUSES = ['draft', 'published', 'removed'] as const;
export const TRAIL_MAX_ITEMS = 30;
export const PREREQUISITE_SOURCES = ['staff', 'ai'] as const;
/** What a Learn before reading row links to: lesson and note are learn items (video, or text and image). */
export const PREREQUISITE_LINK_KINDS = ['lesson', 'note', 'quiz', 'reel'] as const;

// XP, levels and aliases (migration 008)
/**
 * What earns XP: the codes of the xp_rules rows, which hold the amounts (staff tune them).
 * A new source is a migration row plus the code that awards it.
 */
export const XP_RULE_CODES = [
  'learn_item.completed',
  'course.halfway',
  'course.completed',
  'external_course.completed',
  'practice.answered',
  'practice.first_correct',
  'quiz.completed',
  'quiz.perfect',
  'staff.grant',
  'course_exam.passed',
  'chapter_quiz.passed',
] as const;
/** How a user got an alias. Level 0's alias is everyone's starting alias and has no row. */
export const TITLE_SOURCES = ['level', 'staff'] as const;
/** The largest single staff XP adjustment, either way. */
export const XP_GRANT_MAX = 10_000;
export const XP_NOTE_MAX_LENGTH = 280;

export const REPORT_TARGET_TYPES = ['user', 'post', 'comment', 'trail'] as const;
export const REPORT_REASONS = ['spam', 'harassment', 'nudity', 'violence', 'misinformation', 'other'] as const;
export const REPORT_STATUSES = ['open', 'actioned', 'dismissed'] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
export type FollowStatus = (typeof FOLLOW_STATUSES)[number];
export type Platform = (typeof PLATFORMS)[number];
export type PostType = (typeof POST_TYPES)[number];
export type PostStatus = (typeof POST_STATUSES)[number];
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type MediaKind = (typeof MEDIA_KINDS)[number];
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];
export type MediaStatus = (typeof MEDIA_STATUSES)[number];
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export type LearnItemKind = (typeof LEARN_ITEM_KINDS)[number];
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export type PracticeMode = (typeof PRACTICE_MODES)[number];
export type AnswerFormat = (typeof ANSWER_FORMATS)[number];
export type PracticeResult = (typeof PRACTICE_RESULTS)[number];
export type QuizKind = (typeof QUIZ_KINDS)[number];
export type PaperStatus = (typeof PAPER_STATUSES)[number];
export type ContentLang = (typeof CONTENT_LANGS)[number];
export type ReadingStep = (typeof READING_STEPS)[number];
export type PaperCardSource = (typeof PAPER_CARD_SOURCES)[number];
export type PaperSummarySection = (typeof PAPER_SUMMARY_SECTIONS)[number]['key'];
export type PaperBriefSection = (typeof PAPER_BRIEF_SECTIONS)[number];
export type PaperFigureReuseBasis = (typeof PAPER_FIGURE_REUSE_BASES)[number];
export type PaperEdgeIntent = (typeof PAPER_EDGE_INTENTS)[number];
export type PaperEdgeSource = (typeof PAPER_EDGE_SOURCES)[number];
export type ResearchOutputKind = (typeof RESEARCH_OUTPUT_KINDS)[number];
export type TrailStatus = (typeof TRAIL_STATUSES)[number];
export type PrerequisiteSource = (typeof PREREQUISITE_SOURCES)[number];
export type PrerequisiteLinkKind = (typeof PREREQUISITE_LINK_KINDS)[number];
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type XpRuleCode = (typeof XP_RULE_CODES)[number];
export type TitleSource = (typeof TITLE_SOURCES)[number];
