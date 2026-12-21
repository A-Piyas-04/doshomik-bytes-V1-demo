import type { Application, Difficulty, RxPaper } from './model';

/**
 * Discover's ranking (experimental, on the device). Deliberately not citation-driven: a paper rises
 * for matching the topics you follow and the fields you picked, for being beginner-friendly while
 * you are new, and for being a curious story; what you have completed sinks to the end.
 */
export interface Signals {
  follows: string[];
  /** Field slugs from the real interests (`/v1/me/interests`). */
  interests: string[];
  completedCount: number;
}

export function score(paper: RxPaper, signals: Signals): number {
  const followed = paper.topics.filter((t) => signals.follows.includes(t)).length;
  let value = followed * 3;
  if (signals.interests.includes(paper.domain)) value += 2;
  if (signals.completedCount < 3 && paper.difficulty === 'beginner') value += 1.5;
  if (paper.difficulty === 'advanced' && signals.completedCount < 3) value -= 1;
  if (paper.curious) value += 0.75;
  if (paper.status === 'reading') value += 0.5;
  if (paper.status === 'completed') value -= 10;
  return value;
}

export type DiscoverFilter = 'for-you' | 'following' | 'beginner' | 'classic';

export function discoverList(papers: RxPaper[], filter: DiscoverFilter, signals: Signals): RxPaper[] {
  const ranked = (list: RxPaper[]) =>
    list
      .map((paper, index) => ({ paper, s: score(paper, signals), index }))
      .sort((a, b) => b.s - a.s || a.index - b.index)
      .map((x) => x.paper);
  switch (filter) {
    case 'following':
      return ranked(papers.filter((p) => p.topics.some((t) => signals.follows.includes(t))));
    case 'beginner':
      return ranked(papers.filter((p) => p.difficulty === 'beginner'));
    case 'classic':
      return papers.filter((p) => p.classic).sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
    default:
      return ranked(papers);
  }
}

/** Why a paper was recommended, for the card's small reason line. */
export function reasonFor(paper: RxPaper, signals: Signals, topicName: (slug: string) => string): { kind: 'topic'; topic: string } | { kind: 'field' } | null {
  const topic = paper.topics.find((t) => signals.follows.includes(t));
  if (topic) return { kind: 'topic', topic: topicName(topic) };
  if (signals.interests.includes(paper.domain)) return { kind: 'field' };
  return null;
}

/** Papers that share topics with this one, then its domain. */
export function related(paper: RxPaper, papers: RxPaper[], limit = 6): RxPaper[] {
  return papers
    .filter((p) => p.key !== paper.key)
    .map((p) => ({ p, s: p.topics.filter((t) => paper.topics.includes(t)).length * 2 + (p.domain === paper.domain ? 1 : 0) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.p);
}

export interface ExploreFilters {
  q: string;
  /** Any of these domains; empty means every domain. */
  domains: string[];
  difficulty: Difficulty | null;
  application: Application | null;
}

/** Explore's search and filters: words in the headline, title, authors, topics or domain. */
export function explore(papers: RxPaper[], filters: ExploreFilters, topicName: (slug: string) => string): RxPaper[] {
  const words = filters.q.toLowerCase().split(/\s+/).filter(Boolean);
  return papers.filter((p) => {
    if (filters.domains.length && !filters.domains.includes(p.domain)) return false;
    if (filters.difficulty && p.difficulty !== filters.difficulty) return false;
    if (filters.application && !p.applications.includes(filters.application)) return false;
    if (!words.length) return true;
    const haystack = [p.title, p.authors ?? '', p.editorial?.headline.en ?? '', p.editorial?.headline.bn ?? '', p.editorial?.simple ?? '', p.domainName ?? p.domain, ...p.topics.map(topicName), String(p.year ?? '')]
      .join(' ')
      .toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}
