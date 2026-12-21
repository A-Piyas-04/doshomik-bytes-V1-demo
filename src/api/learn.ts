import { useMutation, useQuery } from '@tanstack/react-query';
import { translate } from '@/i18n';
import { success, warning } from '@/lib/haptics';
import { toast } from '@/ui/Toast';
import { api, ApiError } from './client';
import { useCursorList } from './paging';
import { keys, queryClient } from './query';
import type {
  AnswerResult,
  Course,
  CourseDetail,
  HistoryEntry,
  LearnItem,
  LearnItemDetail,
  PracticeFilter,
  PracticeModes,
  PracticeStats,
  PracticeTopic,
  Question,
  Quiz,
  QuizAttempt,
  QuizDetail,
  QuizFilter,
  QuizRun,
  QuizRunResult,
  SearchResults,
  Suggestion2,
  Topic,
  TopicDetail,
  XpGain,
} from './types';
import { onXpGain, type XpReason } from './xp';

const failed = () => toast(translate('common.actionFailed'), { tone: 'error' });

// ---------- Learn ----------

export function useTopics(field?: string) {
  return useQuery({
    queryKey: keys.topics(field),
    queryFn: ({ signal }) => api.get<{ items: Topic[] }>('/topics', { field }, signal).then((r) => r.items),
    staleTime: 30 * 60_000,
    meta: { persist: !field },
  });
}

export function useTopic(slug: string) {
  return useQuery({ queryKey: keys.topic(slug), queryFn: ({ signal }) => api.get<TopicDetail>(`/topics/${slug}`, undefined, signal) });
}

export const useCourses = (field?: string) => useCursorList<Course>(keys.courses(field), '/courses', { field }, { persist: !field });
export const useMyCourses = () => useCursorList<Course>(keys.myCourses, '/me/courses', {}, { limit: 5 });
export const useLearnItems = (filter: { field?: string; topic?: string }) =>
  useCursorList<LearnItem>(keys.learnItems(filter), '/learn-items', filter, { limit: 50 });

export function useCourse(id: string, enabled = true) {
  return useQuery({ queryKey: keys.course(id), queryFn: ({ signal }) => api.get<CourseDetail>(`/courses/${id}`, undefined, signal), enabled: enabled && !!id });
}

export function useLearnItem(id: string) {
  return useQuery({ queryKey: keys.learnItem(id), queryFn: ({ signal }) => api.get<LearnItemDetail>(`/learn-items/${id}`, undefined, signal) });
}

/**
 * Records the step reached in one of our courses. The server marks the steps' lessons as done and
 * pays their XP (plus halfway and finishing).
 */
export function useSaveProgress(courseId: string) {
  return useMutation({
    mutationFn: (lastPosition: number) =>
      api.put<{ last_position: number; completed_at: string | null; xp: XpGain }>(`/courses/${courseId}/progress`, { last_position: lastPosition }),
    onSuccess: (progress) => {
      onXpGain(progress.xp, stepReason(queryClient.getQueryData<CourseDetail>(keys.course(courseId)), progress));
      queryClient.setQueryData<CourseDetail>(keys.course(courseId), (course) =>
        course ? { ...course, my_progress: { last_position: progress.last_position, completed_at: progress.completed_at } } : course,
      );
      void queryClient.invalidateQueries({ queryKey: keys.myCourses });
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
      // The steps reached are now done lessons.
      void queryClient.invalidateQueries({ queryKey: ['learn-item'] });
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'paper' && q.queryKey[2] === 'learn-first' });
    },
  });
}

/**
 * What a course step paid for, from the course as it was before the step: finishing the course,
 * passing its halfway point, or the lesson alone. Halfway is after step ceil(n / 2), as on the
 * course screen.
 */
function stepReason(before: CourseDetail | undefined, after: { last_position: number; completed_at: string | null }): XpReason {
  if (after.completed_at && !before?.my_progress?.completed_at) return 'course';
  const total = before?.items.length ?? 0;
  const halfway = total >= 2 ? Math.ceil(total / 2) : 0;
  const was = before?.my_progress?.last_position ?? 0;
  if (halfway && was < halfway && after.last_position >= halfway) return 'halfway';
  return 'lesson';
}

/**
 * Done / not done for a lesson or note: feeds every paper's Learn first. Optimistic: the lesson's
 * cached `completed_by_me` flips at once and is restored if the request fails.
 */
export function useCompleteLearnItem() {
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      done ? api.put<{ xp: XpGain }>(`/learn-items/${id}/complete`) : api.delete(`/learn-items/${id}/complete`).then(() => null),
    onSuccess: (result) => onXpGain(result?.xp, 'lesson'),
    onMutate: async ({ id, done }) => {
      if (done) success();
      await queryClient.cancelQueries({ queryKey: keys.learnItem(id) });
      const previous = queryClient.getQueryData<LearnItemDetail>(keys.learnItem(id));
      if (previous) queryClient.setQueryData<LearnItemDetail>(keys.learnItem(id), { ...previous, completed_by_me: done });
      return { previous };
    },
    onError: (_error, { id }, context) => {
      if (context?.previous) queryClient.setQueryData(keys.learnItem(id), context.previous);
      failed();
    },
    onSettled: () => queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'paper' && q.queryKey[2] === 'learn-first' }),
  });
}

/**
 * "I finished this" on a free outside course (it has no steps): pays XP once. Undoing removes it
 * from My courses and keeps the XP.
 */
export function useOutsideCourseDone(courseId: string) {
  return useMutation({
    mutationFn: (done: boolean) =>
      done
        ? api.put<{ completed_at: string; xp: XpGain }>(`/courses/${courseId}/complete`)
        : api.delete(`/courses/${courseId}/complete`).then(() => null),
    onSuccess: (result) => {
      onXpGain(result?.xp, 'course');
      queryClient.setQueryData<CourseDetail>(keys.course(courseId), (course) =>
        course ? { ...course, my_progress: result ? { last_position: 0, completed_at: result.completed_at } : null } : course,
      );
      void queryClient.invalidateQueries({ queryKey: keys.myCourses });
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: failed,
  });
}

// ---------- Practice ----------

/** Concept exams and course exams, newest first: `kind` picks one of the two. */
export const useQuizzes = (filter: QuizFilter) => useCursorList<Quiz>(keys.quizzes(filter), '/quizzes', { ...filter });

/** The viewer's finished runs of one quiz or exam, newest first. */
export const useQuizAttempts = (quiz: string) => useCursorList<QuizAttempt>(keys.quizAttempts(quiz), '/me/quiz-attempts', { quiz }, { limit: 10 });

export function useQuiz(id: string | undefined) {
  return useQuery({ queryKey: keys.quiz(id ?? ''), queryFn: ({ signal }) => api.get<QuizDetail>(`/quizzes/${id}`, undefined, signal), enabled: !!id });
}

/**
 * A practice set, fetched once per session (the session key keeps it stable): ten random questions
 * from an area, concept or course, the viewer's mistakes or recent concepts, or exactly `ids`.
 */
export function usePracticeSet(filter: PracticeFilter, session: string, enabled: boolean) {
  const { ids, ...rest } = filter;
  return useQuery({
    queryKey: ['practice', 'set', filter, session],
    queryFn: ({ signal }) =>
      api
        .get<{ items: Question[] }>('/practice/questions', { ...rest, ids: ids?.length ? ids.join(',') : undefined, limit: ids?.length || 10 }, signal)
        .then((r) => r.items),
    enabled,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
}

/** Checks an answer. With `quizRun` it counts in that quiz run (once per question). */
export function useAnswer() {
  return useMutation({
    mutationFn: ({ questionId, answer, quizRun }: { questionId: string; answer: string; quizRun?: string }) =>
      api.post<AnswerResult>(`/practice/questions/${questionId}/answer`, quizRun ? { answer, quiz_attempt: quizRun } : { answer }),
    onSuccess: (result, { quizRun }) => {
      // An exam keeps right and wrong for its results, so its answers don't buzz either.
      if (!quizRun) {
        if (result.correct) success();
        else warning();
      }
      // Answer XP shows in the session itself; only a level-up needs the global reaction.
      if (result.xp?.level_up) onXpGain(result.xp);
      else if (result.xp?.awarded) void queryClient.invalidateQueries({ queryKey: keys.myXp });
      // Stats, modes and history (['me', 'practice', …]), and each concept's record in the picker.
      void queryClient.invalidateQueries({ queryKey: ['me', 'practice'] });
      void queryClient.invalidateQueries({ queryKey: ['practice', 'topics'] });
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'paper' && q.queryKey[2] === 'learn-first' });
    },
    // A timed exam that ran out isn't a failure to report: the session finishes the run instead.
    onError: (error) => {
      if (!(error instanceof ApiError && error.code === 'QUIZ_TIME_UP')) failed();
    },
  });
}

/** Starts a quiz run; answers then carry its id, and finishing scores it on the server. */
export function useStartQuizRun() {
  return useMutation({ mutationFn: (quizId: string) => api.post<QuizRun>(`/quizzes/${quizId}/attempts`) });
}

export function useFinishQuizRun() {
  return useMutation({
    mutationFn: (runId: string) => api.post<QuizRunResult>(`/quiz-attempts/${runId}/finish`),
    onSuccess: (result) => {
      if (result.xp.level_up) onXpGain(result.xp);
      else void queryClient.invalidateQueries({ queryKey: keys.myXp });
      void queryClient.invalidateQueries({ queryKey: keys.quiz(result.quiz_id) });
      void queryClient.invalidateQueries({ queryKey: keys.quizAttempts(result.quiz_id) });
      // Quiz lists and a course's exam carry your best run.
      void queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      void queryClient.invalidateQueries({ queryKey: ['course'] });
    },
    onError: failed,
  });
}

export function usePracticeStats() {
  return useQuery({ queryKey: keys.practiceStats, queryFn: ({ signal }) => api.get<PracticeStats>('/me/practice/stats', undefined, signal) });
}

/** Whether "Recently studied" and "Review mistakes" have questions, and how many. */
export function usePracticeModes(field?: string) {
  return useQuery({
    queryKey: keys.practiceModes(field),
    queryFn: ({ signal }) => api.get<PracticeModes>('/me/practice/modes', { field }, signal),
  });
}

/** Concepts that have practice questions, with the viewer's record on each. */
export function usePracticeTopics(field?: string, enabled = true) {
  return useQuery({
    queryKey: keys.practiceTopics(field),
    queryFn: ({ signal }) => api.get<{ items: PracticeTopic[] }>('/practice/topics', { field }, signal).then((r) => r.items),
    enabled,
  });
}

/** Every answer, newest first; `result` keeps only the right or the wrong ones. */
export const usePracticeHistory = (result?: 'right' | 'wrong') =>
  useCursorList<HistoryEntry>(keys.practiceHistory(result), '/me/practice/history', { result }, { limit: 30 });

// ---------- Search ----------

export function useSearch(q: string, type?: keyof SearchResults) {
  return useQuery({
    queryKey: keys.search(q, type),
    queryFn: ({ signal }) => api.get<SearchResults>('/search', { q, type, limit: type ? 30 : 4 }, signal),
    enabled: q.trim().length > 0,
    staleTime: 5 * 60_000,
  });
}

export function useSuggest(q: string) {
  return useQuery({
    queryKey: keys.suggest(q),
    queryFn: ({ signal }) => api.get<{ items: Suggestion2[] }>('/search/suggest', { q }, signal).then((r) => r.items),
    enabled: q.trim().length >= 2,
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous,
  });
}
