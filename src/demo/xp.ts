import type { Level, MyXp, TitleRef, XpGain, XpSummary } from '@/api/types';
import { D, nowIso, S, startOfDhakaToday, uuid } from './db';
import { badRequest, notFound } from './errors';

// XP, levels and aliases: apps/api/src/modules/xp/xp.service.ts on the demo database.

type RuleCode =
  | 'learn_item.completed'
  | 'course.halfway'
  | 'course.completed'
  | 'external_course.completed'
  | 'practice.answered'
  | 'practice.first_correct'
  | 'quiz.completed'
  | 'quiz.perfect'
  | 'course_exam.passed'
  | 'chapter_quiz.passed';

type TargetType = 'learn_item' | 'course' | 'question' | 'quiz';

export interface Award {
  rule: RuleCode;
  /** The same rule and key pay only once, ever. */
  key: string;
  target: { type: TargetType; id: string };
}

/** The awards each action earns, keyed like the API's (by public id here). */
export const xpFor = {
  learnItem: (id: string): Award => ({ rule: 'learn_item.completed', key: `learn_item:${id}`, target: { type: 'learn_item', id } }),
  courseHalfway: (id: string): Award => ({ rule: 'course.halfway', key: `course:${id}`, target: { type: 'course', id } }),
  courseCompleted: (id: string): Award => ({ rule: 'course.completed', key: `course:${id}`, target: { type: 'course', id } }),
  externalCourse: (id: string): Award => ({ rule: 'external_course.completed', key: `course:${id}`, target: { type: 'course', id } }),
  answer: (seq: number, questionId: string): Award => ({ rule: 'practice.answered', key: `question_attempt:${seq}`, target: { type: 'question', id: questionId } }),
  firstCorrect: (questionId: string): Award => ({ rule: 'practice.first_correct', key: `question:${questionId}`, target: { type: 'question', id: questionId } }),
  quizCompleted: (id: string): Award => ({ rule: 'quiz.completed', key: `quiz:${id}`, target: { type: 'quiz', id } }),
  quizPerfect: (id: string): Award => ({ rule: 'quiz.perfect', key: `quiz:${id}`, target: { type: 'quiz', id } }),
  courseExamPassed: (id: string): Award => ({ rule: 'course_exam.passed', key: `quiz:${id}`, target: { type: 'quiz', id } }),
  chapterQuizPassed: (id: string): Award => ({ rule: 'chapter_quiz.passed', key: `quiz:${id}`, target: { type: 'quiz', id } }),
};

const ladder = (): Level[] => S.levels;
const levelAt = (total: number): Level => ladder().findLast((step) => step.min_xp <= total) ?? ladder()[0]!;
const titleRef = ({ slug, name, name_bn }: TitleRef): TitleRef => ({ slug, name, name_bn });

/** The title held or laddered with this slug. */
function titleBySlug(slug: string): TitleRef | undefined {
  const held = D.titles.find((title) => title.slug === slug);
  if (held) return titleRef(held);
  const level = ladder().find((step) => step.title.slug === slug);
  return level ? titleRef(level.title) : undefined;
}

/** What a target is called in the XP history, while it still exists. */
function targetTitle(target: Award['target']): string | null {
  switch (target.type) {
    case 'learn_item':
      return S.learn_items[target.id]?.title ?? null;
    case 'course':
      return S.courses[target.id]?.title ?? null;
    case 'question':
      return S.questions[target.id]?.prompt ?? null;
    case 'quiz':
      return S.quizzes[target.id]?.title ?? null;
  }
}

/** XP earned since the start of today in Dhaka, from one rule or all. */
function xpToday(rule?: string): number {
  const since = startOfDhakaToday();
  return D.xp_events
    .filter((event) => event.amount > 0 && Date.parse(event.created_at) >= since && (rule === undefined || event.rule === rule))
    .reduce((sum, event) => sum + event.amount, 0);
}

/**
 * Pays the awards that are due and returns what they earned: once per rule and key, capped per day
 * where the rule says so. Reaching a level grants its alias and notifies (title_unlocked).
 */
export function awardXp(awards: Award[]): XpGain {
  let awarded = 0;
  const createdAt = nowIso();
  for (const award of awards) {
    const rule = S.xp_rules.find((r) => r.code === award.rule && r.is_active);
    if (!rule || rule.xp === 0) continue;
    if (D.xp_events.some((event) => event.rule === award.rule && event.key === award.key)) continue;
    const amount = rule.daily_cap === null ? rule.xp : Math.min(rule.xp, rule.daily_cap - xpToday(rule.code));
    if (amount <= 0) continue;
    const title = targetTitle(award.target);
    D.xp_events.unshift({
      id: uuid(),
      rule: rule.code,
      name: rule.name,
      name_bn: rule.name_bn,
      amount,
      note: null,
      target: title === null ? null : { ...award.target, title },
      created_at: createdAt,
      key: award.key,
    });
    awarded += amount;
  }
  D.xp.total += awarded;
  const total = D.xp.total;

  // Grant the alias of every level reached that isn't held yet; the highest is the level-up.
  const reached = awarded > 0 ? ladder().filter((step) => step.level > 0 && step.min_xp <= total && !D.titles.some((t) => t.slug === step.title.slug)) : [];
  for (const step of reached) D.titles.push({ ...step.title, level: step.level, source: 'level', unlocked_at: createdAt });
  const top = reached.at(-1);
  if (top) {
    D.notifications.unshift({
      id: uuid(),
      type: 'title_unlocked',
      post_id: null,
      comment_id: null,
      paper_id: null,
      title: { ...titleRef(top.title), level: top.level },
      is_read: false,
      created_at: createdAt,
      actor_id: D.me.id,
    });
  }
  return { awarded, total, level: levelAt(total).level, level_up: top ? { level: top.level, title: titleRef(top.title) } : null };
}

/** The visitor's XP line, as /me and their profile carry it. */
export function myXpSummary(): XpSummary {
  const level = levelAt(D.xp.total);
  const chosen = D.xp.title ? titleBySlug(D.xp.title) : undefined;
  return { total: D.xp.total, level: level.level, title: chosen ?? titleRef(level.title) };
}

// ---------- Routes ----------

export function getMyXp(): MyXp {
  const total = D.xp.total;
  const current = levelAt(total);
  const next = ladder().find((step) => step.min_xp > total) ?? null;
  const chosen = D.xp.title ? titleBySlug(D.xp.title) : undefined;
  return {
    total,
    today: xpToday(),
    level: current,
    next_level: next ? { ...next, xp_to_go: next.min_xp - total } : null,
    progress: next ? (total - current.min_xp) / (next.min_xp - current.min_xp) : 1,
    title: chosen ?? titleRef(current.title),
    title_is_automatic: !chosen,
  };
}

export const listMyXpEvents = () => D.xp_events.map(({ key: _, ...event }) => event);

export function listMyTitles() {
  const items = [...D.titles].sort((a, b) => {
    if ((a.level === null) !== (b.level === null)) return a.level === null ? 1 : -1;
    if (a.level !== b.level) return (a.level ?? 0) - (b.level ?? 0);
    return a.unlocked_at.localeCompare(b.unlocked_at);
  });
  return { items, displayed: myXpSummary().title.slug, automatic: !D.xp.title };
}

export function setDisplayedTitle(slug: string | null): void {
  if (slug !== null) {
    const exists = D.titles.some((t) => t.slug === slug) || ladder().some((step) => step.title.slug === slug);
    if (!exists) throw notFound('Title');
    const held = D.titles.some((t) => t.slug === slug) || ladder().some((step) => step.level === 0 && step.title.slug === slug);
    if (!held) throw badRequest('You have not unlocked this alias yet', 'TITLE_LOCKED');
  }
  D.xp.title = slug;
}
