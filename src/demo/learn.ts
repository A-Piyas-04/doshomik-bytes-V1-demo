import type { CourseDetail, LearnItemDetail } from '@/api/types';
import { D, nowIso, S } from './db';
import { badRequest, found, notFound } from './errors';
import type { Route } from './router';
import { fetchLessonHtml } from './snapshot';
import { courseView, isCompleted, learnItemView, newestFirst, page, progressOf, quizView } from './views';
import { awardXp, xpFor, type Award } from './xp';

// Topics, lessons and courses: apps/api/src/modules/learn on the demo database.

const course = (id: string) => found(S.courses[id], 'Course');

function courseDetail(id: string): CourseDetail {
  const c = course(id);
  const quiz = (quizId: string | null) => (quizId && S.quizzes[quizId] ? quizView(quizId) : null);
  return {
    ...courseView(id),
    items: c.items,
    chapters: c.chapters.map(({ quiz_id, ...chapter }) => ({ ...chapter, quiz: quiz(quiz_id) })),
    exam: quiz(c.exam_id),
  };
}

/** Marks lessons completed (keeping the first completion time). */
function complete(learnItemIds: string[]) {
  const at = nowIso();
  for (const id of learnItemIds) if (!isCompleted(id)) D.completions.push({ learn_item_id: id, completed_at: at });
}

export const learnRoutes: Route[] = [
  ['GET', '/topics', ({ query }) => ({ items: S.topics.filter((t) => !query.field || t.field?.slug === query.field) })],
  ['GET', '/topics/:slug', ({ params }) => found(S.topic_details[params.slug!], 'Topic')],
  [
    'PUT',
    '/topics/:slug/known',
    ({ params }) => {
      if (!S.topics.some((t) => t.slug === params.slug)) throw notFound('Topic');
      if (!D.known_topics.includes(params.slug!)) D.known_topics.push(params.slug!);
    },
  ],
  [
    'DELETE',
    '/topics/:slug/known',
    ({ params }) => {
      D.known_topics = D.known_topics.filter((slug) => slug !== params.slug);
    },
  ],

  // ----- Lessons -----
  [
    'GET',
    '/learn-items',
    ({ query }) => {
      const items = S.learn_item_order
        .map(learnItemView)
        .filter((item) => (!query.topic || item.topic?.slug === query.topic) && (!query.field || item.topic?.field === query.field));
      return page(items, query);
    },
  ],
  [
    'GET',
    '/learn-items/:id',
    async ({ params }): Promise<LearnItemDetail> => {
      const captured = found(S.learn_items[params.id!], 'Learn item');
      return {
        ...learnItemView(captured.id),
        html: captured.has_html ? await fetchLessonHtml(captured.id) : null,
        completed_by_me: isCompleted(captured.id),
      };
    },
  ],
  [
    'PUT',
    '/learn-items/:id/complete',
    ({ params }) => {
      const id = found(S.learn_items[params.id!], 'Learn item').id;
      complete([id]);
      const completion = D.completions.find((c) => c.learn_item_id === id)!;
      return { id, completed_at: completion.completed_at, xp: awardXp([xpFor.learnItem(id)]) };
    },
  ],
  [
    'DELETE',
    '/learn-items/:id/complete',
    ({ params }) => {
      D.completions = D.completions.filter((c) => c.learn_item_id !== params.id);
    },
  ],

  // ----- Courses -----
  [
    'GET',
    '/courses',
    ({ query }) => page(S.course_order.map(courseView).filter((c) => !query.field || c.field?.slug === query.field), query),
  ],
  [
    'GET',
    '/me/courses',
    ({ query }) =>
      page(
        newestFirst(
          D.course_progress.filter((p) => S.courses[p.course_id]),
          (p) => p.updated_at,
        ).map((p) => courseView(p.course_id)),
        query,
      ),
  ],
  ['GET', '/courses/:id', ({ params }) => courseDetail(params.id!)],
  [
    'PUT',
    '/courses/:id/progress',
    ({ params, body }) => {
      const c = course(params.id!);
      if (c.external_url) throw badRequest('External courses have no steps to track', 'EXTERNAL_COURSE');
      const position = (body as { last_position?: unknown })?.last_position;
      if (typeof position !== 'number' || !Number.isInteger(position) || position < 0 || position > 1000) {
        throw badRequest('last_position must be a whole number from 0 to 1000', 'VALIDATION_ERROR');
      }
      const steps = c.item_count;
      if (position > steps) throw badRequest(`This course has ${steps} steps`);

      const now = nowIso();
      const completed = steps > 0 && position === steps;
      let progress = progressOf(c.id);
      if (progress) {
        progress.last_position = position;
        progress.updated_at = now;
        // Keep the first completion time; finishing again doesn't reset it.
        if (completed) progress.completed_at ??= now;
      } else {
        progress = { course_id: c.id, last_position: position, completed_at: completed ? now : null, updated_at: now };
        D.course_progress.push(progress);
      }

      // The steps reached count as completed lessons (they stay completed if the visitor moves back).
      const reached = c.items.filter((item) => item.step <= position).map((item) => item.id);
      complete(reached);
      const awards: Award[] = reached.map(xpFor.learnItem);
      if (steps >= 2 && position * 2 >= steps) awards.push(xpFor.courseHalfway(c.id));
      if (completed) awards.push(xpFor.courseCompleted(c.id));
      return { last_position: progress.last_position, completed_at: progress.completed_at, updated_at: progress.updated_at, xp: awardXp(awards) };
    },
  ],
  [
    'PUT',
    '/courses/:id/complete',
    ({ params }) => {
      const c = course(params.id!);
      if (!c.external_url) throw badRequest('Finish this course by working through its steps', 'NOT_EXTERNAL');
      let progress = progressOf(c.id);
      if (progress) progress.completed_at ??= nowIso();
      else {
        progress = { course_id: c.id, last_position: 0, completed_at: nowIso(), updated_at: nowIso() };
        D.course_progress.push(progress);
      }
      return { id: c.id, completed_at: progress.completed_at, xp: awardXp([xpFor.externalCourse(c.id)]) };
    },
  ],
  [
    'DELETE',
    '/courses/:id/complete',
    ({ params }) => {
      const c = course(params.id!);
      if (!c.external_url) throw badRequest('Only free outside courses are marked finished by hand', 'NOT_EXTERNAL');
      D.course_progress = D.course_progress.filter((p) => p.course_id !== c.id);
    },
  ],
];
