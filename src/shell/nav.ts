import { router } from 'expo-router';

export interface PracticeSessionParams {
  field?: string;
  topic?: string;
  course?: string;
  quiz?: string;
  mode?: 'mistakes' | 'recent';
  ids?: string[];
}

const sessionParams = ({ ids, ...rest }: PracticeSessionParams): Record<string, string> => {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(rest)) if (value) params[key] = value;
  if (ids?.length) params.ids = ids.join(',');
  return params;
};

/**
 * Navigation in one place. Shared screens exist in every tab's stack, so pushing one keeps the
 * user in the tab they are in (Instagram-style per-tab history).
 */
export const go = {
  paper: (id: string) => router.push({ pathname: '/paper/[id]', params: { id } }),
  learnFirst: (id: string) => router.push({ pathname: '/paper/[id]/learn-first', params: { id } }),
  /** A paper's section videos, one at a time, opened at one section. A page over the tabs. */
  paperBreakdown: (id: string, section: string) => router.push({ pathname: '/breakdown/[id]', params: { id, section } }),
  /** Every part of the paper's card on one page, in a card language when one was picked. */
  paperSummary: (id: string, lang?: 'en' | 'bn') => router.push({ pathname: '/paper/[id]/summary', params: lang ? { id, lang } : { id } }),
  roadmaps: (field?: string) => router.push({ pathname: '/roadmaps', params: field ? { field } : {} }),
  library: () => router.push('/library'),
  paperSearch: () => router.push('/paper-search'),
  course: (id: string) => router.push({ pathname: '/course/[id]', params: { id } }),
  lesson: (id: string, course?: { id: string; step: number }) =>
    router.push({ pathname: '/lesson/[id]', params: course ? { id, course: course.id, step: String(course.step) } : { id } }),
  /** Inside a course: swap the lesson in place, so Back returns to the course. */
  courseStep: (id: string, course: { id: string; step: number }) =>
    router.replace({ pathname: '/lesson/[id]', params: { id, course: course.id, step: String(course.step) } }),
  topic: (slug: string) => router.push({ pathname: '/topic/[slug]', params: { slug } }),
  practice: () => router.push('/practice'),
  /** A course exam or concept exam: what it asks, your record, and Start. */
  exam: (id: string) => router.push({ pathname: '/exam/[id]', params: { id } }),
  /**
   * A practice session: a quiz, or ten questions from an area, concept, course or mode, or exactly
   * `ids`. `replace` swaps the current session for the new one (Review mistakes from results).
   */
  practiceSession: (params: PracticeSessionParams, replace = false) => {
    const href = { pathname: '/practice/session' as const, params: sessionParams(params) };
    if (replace) router.replace(href);
    else router.push(href);
  },
  practiceHistory: () => router.push('/practice/history'),
  /** Level, XP, the ladder and aliases. */
  progress: () => router.push('/progress'),
  xpHistory: () => router.push('/progress/history'),
  post: (id: string) => router.push({ pathname: '/post/[id]', params: { id } }),
  comments: (kind: 'posts' | 'papers', id: string, focus?: boolean) =>
    router.push({ pathname: '/comments/[kind]/[id]', params: focus ? { kind, id, focus: '1' } : { kind, id } }),
  user: (id: string) => router.push({ pathname: '/user/[id]', params: { id } }),
  notifications: () => router.push('/notifications'),
  settings: () => router.push('/settings'),
  savedPosts: () => router.push('/settings/saved'),
  blocked: () => router.push('/settings/blocked'),
  editProfile: () => router.push('/edit-profile'),
  reel: (id: string) => router.push({ pathname: '/reel/[id]', params: { id } }),
  /** The reels feed: a page of its own over the tabs, opened from Home's header. */
  reels: () => router.push('/reels'),
  image: (url: string) => router.push({ pathname: '/viewer', params: { url } }),
  create: (kind: 'text' | 'image' | 'reel') => router.push(`/create/${kind}`),
  explore: () => router.navigate('/explore'),
  /** The Learn tab, from elsewhere (Progress's first-XP prompt). */
  learn: () => router.navigate('/learn'),
  /** The Research tab (trending papers), from elsewhere. */
  research: () => router.navigate('/research'),
};
