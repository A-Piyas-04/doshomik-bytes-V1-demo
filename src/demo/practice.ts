import { PRACTICE_IDS_MAX, PRACTICE_RECENT_DAYS, PRACTICE_RECENT_TOPICS, QUIZ_TIME_GRACE_SECONDS } from '@doshomik/shared';
import type { HistoryEntry, PracticeStats, Question, QuizDetail, QuizRun, QuizRunResult, TopicRef } from '@/api/types';
import { D, dhakaDay, nowIso, S, shiftDay, uuid } from './db';
import { badRequest, conflict, found } from './errors';
import type { Route } from './router';
import { newestFirst, page, quizQuestionIds, quizView, topicRef, type Query } from './views';
import { awardXp, xpFor, type Award } from './xp';

// Practice questions, quizzes and exams: apps/api/src/modules/practice on the demo database.

const PLAIN_NUMBER = /^-?[0-9]+([.,][0-9]+)?$/;

/** A question as the app sees it: never with the answer or explanation. */
function questionView(id: string): Question {
  const { answer: _, explanation: __, ...question } = S.questions[id]!;
  return question;
}

const allQuestions = () => Object.values(S.questions);
const topicOfQuestion = (id: string) => S.questions[id]?.topic?.slug ?? null;
const topicsWithQuestions = () => new Set(allQuestions().map((q) => q.topic?.slug).filter(Boolean));

/** Answers match regardless of case and extra spaces; a plain-number short answer also with either decimal separator. */
function isRightAnswer(question: { kind: string; answer: string }, answer: string): boolean {
  const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  const given = normalize(answer);
  const expected = normalize(question.answer);
  if (given === expected) return true;
  return question.kind === 'short' && PLAIN_NUMBER.test(given) && PLAIN_NUMBER.test(expected) && given.replace(',', '.') === expected.replace(',', '.');
}

// ---------- Recently studied concepts ----------

/**
 * The visitor's recently studied topics that have questions, most recent first, at most
 * PRACTICE_RECENT_TOPICS: a lesson marked done (at its completion time), or a lesson reached in a
 * course (at the course's last progress update, a later step counting as more recent).
 */
function recentTopics(field?: string): TopicRef[] {
  const since = Date.now() - PRACTICE_RECENT_DAYS * 86_400_000;
  const studied: { topic: string; at: string; step: number }[] = [];
  for (const c of D.completions) {
    const topic = S.learn_items[c.learn_item_id]?.topic?.slug;
    if (topic && Date.parse(c.completed_at) > since) studied.push({ topic, at: c.completed_at, step: 0 });
  }
  for (const progress of D.course_progress) {
    if (Date.parse(progress.updated_at) <= since) continue;
    for (const item of S.courses[progress.course_id]?.items ?? []) {
      if (item.step <= progress.last_position && item.topic) studied.push({ topic: item.topic.slug, at: progress.updated_at, step: item.step });
    }
  }
  const latest = new Map<string, { at: string; step: number }>();
  for (const entry of studied) {
    const seen = latest.get(entry.topic);
    if (!seen || entry.at > seen.at || (entry.at === seen.at && entry.step > seen.step)) latest.set(entry.topic, entry);
  }
  const withQuestions = topicsWithQuestions();
  return [...latest.entries()]
    .filter(([slug]) => withQuestions.has(slug))
    .map(([slug, entry]) => ({ ...entry, ref: topicRef(slug)! }))
    .filter((entry) => entry.ref && (field === undefined || entry.ref.field === field))
    .sort((a, b) => b.at.localeCompare(a.at) || b.step - a.step || a.ref.slug.localeCompare(b.ref.slug))
    .slice(0, PRACTICE_RECENT_TOPICS)
    .map((entry) => entry.ref);
}

/** The visitor's latest answer to each question they answered. */
function latestAnswers() {
  const latest = new Map<string, (typeof D.attempts)[number]>();
  for (const attempt of D.attempts) {
    const seen = latest.get(attempt.question_id);
    if (!seen || attempt.created_at > seen.created_at || (attempt.created_at === seen.created_at && attempt.seq > seen.seq)) {
      latest.set(attempt.question_id, attempt);
    }
  }
  return latest;
}

interface QuestionFilter {
  topic?: string;
  field?: string;
  course?: string;
  mode?: string;
  ids?: string[];
}

/** The questions a Practice filter picks (filters combine). Modes and question lists share it. */
function questionPool(filter: QuestionFilter, recent: TopicRef[] = []): string[] {
  const courseTopics = filter.course ? new Set((S.courses[filter.course]?.items ?? []).map((item) => item.topic?.slug).filter(Boolean)) : null;
  const recentSlugs = new Set(recent.map((t) => t.slug));
  const latest = filter.mode === 'mistakes' ? latestAnswers() : null;
  return allQuestions()
    .filter((q) => {
      const topic = q.topic?.slug ?? null;
      if (filter.topic !== undefined && topic !== filter.topic) return false;
      if (filter.field !== undefined && q.topic?.field !== filter.field) return false;
      if (courseTopics && (!topic || !courseTopics.has(topic))) return false;
      if (filter.ids && !filter.ids.includes(q.id)) return false;
      if (filter.mode === 'recent' && (!topic || !recentSlugs.has(topic))) return false;
      if (latest && latest.get(q.id)?.is_correct !== false) return false;
      return true;
    })
    .map((q) => q.id);
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function questionFilter(query: Query): QuestionFilter {
  const ids = query.ids
    ?.split(',')
    .map((id) => id.trim().toLowerCase())
    .filter(Boolean)
    .filter((id, i, all) => all.indexOf(id) === i);
  if (ids && (ids.length === 0 || ids.length > PRACTICE_IDS_MAX)) throw badRequest(`Give 1 to ${PRACTICE_IDS_MAX} question ids`, 'VALIDATION_ERROR');
  return { topic: query.topic, field: query.field, course: query.course, mode: query.mode, ids };
}

// ---------- Stats ----------

function stats(): PracticeStats {
  const byTopic = new Map<string, { slug: string; name: string; attempts: number; correct: number }>();
  for (const attempt of D.attempts) {
    const slug = topicOfQuestion(attempt.question_id);
    const ref = slug ? topicRef(slug) : null;
    if (!ref) continue;
    const entry = byTopic.get(ref.slug) ?? { slug: ref.slug, name: ref.name, attempts: 0, correct: 0 };
    entry.attempts++;
    if (attempt.is_correct) entry.correct++;
    byTopic.set(ref.slug, entry);
  }
  const topics = [...byTopic.values()].sort((a, b) => a.name.localeCompare(b.name));
  const attempts = topics.reduce((sum, t) => sum + t.attempts, 0);
  const correct = topics.reduce((sum, t) => sum + t.correct, 0);
  const weekSince = Date.now() - 7 * 86_400_000;
  const week = D.attempts.filter((a) => Date.parse(a.created_at) > weekSince);
  return {
    attempts,
    correct,
    accuracy: attempts ? correct / attempts : null,
    streak_days: streakDays(),
    week: { attempts: week.length, correct: week.filter((a) => a.is_correct).length },
    topics: topics.map((t) => ({ ...t, accuracy: t.correct / t.attempts })),
  };
}

/** Consecutive Dhaka days with at least one answer, ending today or yesterday. */
function streakDays(): number {
  const days = [...new Set(D.attempts.map((a) => dhakaDay(a.created_at)))].sort().reverse();
  const today = dhakaDay(Date.now());
  let expected = days[0] === today ? today : shiftDay(today, -1);
  let streak = 0;
  for (const day of days) {
    if (day !== expected) break;
    streak++;
    expected = shiftDay(expected, -1);
  }
  return streak;
}

// ---------- Quiz runs ----------

const ownRun = (id: string) => found(D.quiz_attempts.find((run) => run.id === id), 'Quiz attempt');

function runView(run: (typeof D.quiz_attempts)[number]) {
  return {
    id: run.id,
    quiz_id: run.quiz_id,
    started_at: run.started_at,
    deadline_at: run.deadline_at,
    finished_at: run.finished_at,
    question_count: run.question_count,
    answered_count: run.answered_count,
    correct_count: run.correct_count,
    passed: run.passed,
  };
}

// The quiz list holds what the API listed: published quizzes with published questions.
const quizMatches = (id: string, query: Query) => {
  const quiz = S.quizzes[id]!;
  const field = quiz.course ? quiz.course.field : (quiz.topic?.field ?? null);
  return (
    (!query.kind || quiz.kind === query.kind) &&
    (!query.topic || quiz.topic?.slug === query.topic) &&
    (!query.field || field === query.field) &&
    (!query.course || quiz.course?.id === query.course)
  );
};

export const practiceRoutes: Route[] = [
  [
    'GET',
    '/practice/questions',
    ({ query }) => {
      const filter = questionFilter(query);
      const limit = Math.min(50, Math.max(1, Number(query.limit ?? 10)));
      const recent = filter.mode === 'recent' ? recentTopics(filter.field) : [];
      const pool = questionPool(filter, recent);
      let ids: string[];
      if (filter.ids) ids = filter.ids.filter((id) => pool.includes(id)).slice(0, PRACTICE_IDS_MAX);
      else if (filter.mode === 'mistakes') {
        const latest = latestAnswers();
        ids = [...pool].sort((a, b) => latest.get(b)!.created_at.localeCompare(latest.get(a)!.created_at) || latest.get(b)!.seq - latest.get(a)!.seq).slice(0, limit);
      } else ids = shuffle(pool).slice(0, limit);
      return { items: ids.map(questionView) };
    },
  ],
  [
    'GET',
    '/practice/topics',
    ({ query }) => {
      const counts = new Map<string, number>();
      for (const q of allQuestions()) if (q.topic) counts.set(q.topic.slug, (counts.get(q.topic.slug) ?? 0) + 1);
      const items = S.topics
        .filter((t) => counts.has(t.slug) && (!query.field || t.field?.slug === query.field))
        .map((t) => {
          const mine = D.attempts.filter((a) => topicOfQuestion(a.question_id) === t.slug);
          return {
            slug: t.slug,
            name: t.name,
            field: t.field?.slug ?? null,
            question_count: counts.get(t.slug)!,
            attempts: mine.length,
            correct: mine.filter((a) => a.is_correct).length,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug));
      return { items };
    },
  ],
  [
    'GET',
    '/me/practice/modes',
    ({ query }) => {
      const recent = recentTopics(query.field);
      return {
        recent: { topics: recent, question_count: questionPool({ field: query.field, mode: 'recent' }, recent).length },
        mistakes: { question_count: questionPool({ field: query.field, mode: 'mistakes' }).length },
      };
    },
  ],
  [
    'POST',
    '/practice/questions/:id/answer',
    ({ params, body }) => {
      const question = found(S.questions[params.id!], 'Question');
      const input = body as { answer?: string; quiz_attempt?: string };
      if (typeof input?.answer !== 'string' || !input.answer.trim()) throw badRequest('answer is required', 'VALIDATION_ERROR');

      let runId: string | null = null;
      if (input.quiz_attempt !== undefined) {
        const run = ownRun(input.quiz_attempt);
        if (run.finished_at) throw conflict('This quiz run is already finished', 'QUIZ_ATTEMPT_FINISHED');
        if (run.deadline_at && Date.now() > Date.parse(run.deadline_at) + QUIZ_TIME_GRACE_SECONDS * 1000) throw conflict('Time is up for this run', 'QUIZ_TIME_UP');
        if (!S.quizzes[run.quiz_id]?.question_ids.includes(question.id)) throw badRequest('This question is not in that quiz', 'NOT_IN_QUIZ');
        if (D.attempts.some((a) => a.quiz_attempt_id === run.id && a.question_id === question.id)) {
          throw conflict('This question was already answered in this quiz run', 'ALREADY_ANSWERED');
        }
        runId = run.id;
      }

      const correct = isRightAnswer(question, input.answer);
      const seq = ++D.seq;
      D.attempts.push({ seq, question_id: question.id, answer: input.answer, is_correct: correct, created_at: nowIso(), quiz_attempt_id: runId });
      const awards: Award[] = [xpFor.answer(seq, question.id), ...(correct ? [xpFor.firstCorrect(question.id)] : [])];
      return { correct, correct_answer: question.answer, explanation: question.explanation, xp: awardXp(awards) };
    },
  ],
  [
    'GET',
    '/me/practice/history',
    ({ query }) => {
      const rows = D.attempts
        .filter((a) => S.questions[a.question_id] && (!query.result || a.is_correct === (query.result === 'right')))
        .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.seq - a.seq)
        .map((a): HistoryEntry => {
          const question = S.questions[a.question_id]!;
          return {
            question_id: a.question_id,
            prompt: question.prompt,
            topic: question.topic,
            answer: a.answer,
            is_correct: a.is_correct,
            correct_answer: question.answer,
            explanation: question.explanation,
            created_at: a.created_at,
          };
        });
      return page(rows, query);
    },
  ],
  ['GET', '/me/practice/stats', () => stats()],

  // ----- Quizzes and exams -----
  ['GET', '/quizzes', ({ query }) => page(S.quiz_order.filter((id) => quizMatches(id, query)).map(quizView), query)],
  [
    'GET',
    '/quizzes/:id',
    ({ params }): QuizDetail => {
      const quiz = found(S.quizzes[params.id!], 'Quiz');
      return { ...quizView(quiz.id), questions: quizQuestionIds(quiz.id).map(questionView) };
    },
  ],
  [
    'POST',
    '/quizzes/:id/attempts',
    ({ params }): QuizRun => {
      const quiz = found(S.quizzes[params.id!], 'Quiz');
      const count = quizQuestionIds(quiz.id).length;
      if (!count) throw badRequest('This quiz has no questions yet', 'EMPTY_QUIZ');
      const startedAt = nowIso();
      const limit = quiz.time_limit_seconds;
      const run = {
        id: uuid(),
        quiz_id: quiz.id,
        started_at: startedAt,
        deadline_at: limit ? new Date(Date.parse(startedAt) + limit * 1000).toISOString() : null,
        finished_at: null,
        question_count: null,
        answered_count: null,
        correct_count: null,
        passed: null,
      };
      D.quiz_attempts.push(run);
      return { id: run.id, quiz_id: quiz.id, started_at: startedAt, deadline_at: run.deadline_at, time_limit_seconds: limit, pass_percent: quiz.pass_percent, question_count: count };
    },
  ],
  [
    'POST',
    '/quiz-attempts/:id/finish',
    ({ params }): QuizRunResult => {
      const run = ownRun(params.id!);
      const quiz = S.quizzes[run.quiz_id]!;
      const awards: Award[] = [];
      if (!run.finished_at) {
        const ids = quizQuestionIds(quiz.id);
        const answers = D.attempts.filter((a) => a.quiz_attempt_id === run.id && ids.includes(a.question_id));
        const questionCount = ids.length;
        const correctCount = answers.filter((a) => a.is_correct).length;
        const passed = questionCount > 0 && correctCount * 100 >= quiz.pass_percent * questionCount;
        Object.assign(run, { finished_at: nowIso(), question_count: questionCount, answered_count: answers.length, correct_count: correctCount, passed });
        if (questionCount > 0 && answers.length === questionCount) awards.push(xpFor.quizCompleted(quiz.id));
        if (questionCount > 0 && correctCount === questionCount) awards.push(xpFor.quizPerfect(quiz.id));
        if (passed && quiz.kind === 'course') awards.push(xpFor.courseExamPassed(quiz.id));
        if (passed && quiz.kind === 'chapter') awards.push(xpFor.chapterQuizPassed(quiz.id));
      }
      const view = runView(run);
      return {
        ...view,
        finished_at: view.finished_at!,
        question_count: view.question_count ?? 0,
        answered_count: view.answered_count ?? 0,
        correct_count: view.correct_count ?? 0,
        passed: !!view.passed,
        pass_percent: quiz.pass_percent,
        xp: awardXp(awards),
      };
    },
  ],
  [
    'GET',
    '/me/quiz-attempts',
    ({ query }) =>
      page(
        newestFirst(
          D.quiz_attempts.filter((run) => run.finished_at && (!query.quiz || run.quiz_id === query.quiz)),
          (run) => run.started_at,
        ).map((run) => ({
          id: run.id,
          quiz: { id: run.quiz_id, title: S.quizzes[run.quiz_id]?.title ?? '' },
          started_at: run.started_at,
          finished_at: run.finished_at!,
          question_count: run.question_count ?? 0,
          answered_count: run.answered_count ?? 0,
          correct_count: run.correct_count ?? 0,
          passed: !!run.passed,
        })),
        query,
      ),
  ],
];

/** Every published question of a quiz answered at least once, ever (Learn first's "done" for a quiz link). */
export function quizDone(quizId: string): boolean {
  const ids = S.quizzes[quizId] ? quizQuestionIds(quizId) : [];
  return ids.length > 0 && ids.every((id) => D.attempts.some((a) => a.question_id === id));
}
