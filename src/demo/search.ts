import type { SearchResults, Suggestion2 } from '@/api/types';
import { D, S } from './db';
import { badRequest } from './errors';
import { findPapers } from './research';
import type { Route } from './router';
import { fuzzyMatch, matchesAllWords, similarity } from './text';
import { canSeeProfile, isSearchablePost, isVisiblePost, learnItemView, newestFirst, postView, userSummary } from './views';

// The Explore search box: apps/api/src/modules/search/search.service.ts on the demo database.

const TYPES = ['users', 'posts', 'topics', 'learn_items', 'courses', 'papers'] as const;
type SearchType = (typeof TYPES)[number];

const searchers: Record<SearchType, (q: string, limit: number) => unknown[]> = {
  users: (q, limit) =>
    Object.values(D.profiles)
      .filter((p) => canSeeProfile(p.id) && (fuzzyMatch(p.username, q) || (p.display_name ?? '').toLocaleLowerCase().includes(q.toLocaleLowerCase())))
      .sort((a, b) => similarity(b.username, q) - similarity(a.username, q))
      .slice(0, limit)
      .map((p) => ({ ...userSummary(p.id)!, is_private: p.is_private })),

  posts: (q, limit) =>
    newestFirst(
      D.posts.filter((post) => isVisiblePost(post) && isSearchablePost(post) && matchesAllWords(post.caption ?? '', q)),
      (p) => p.created_at,
    )
      .slice(0, limit)
      .map(postView),

  topics: (q, limit) =>
    S.topics
      .filter((t) => fuzzyMatch(t.name, q))
      .sort((a, b) => similarity(b.name, q) - similarity(a.name, q))
      .slice(0, limit),

  learn_items: (q, limit) =>
    newestFirst(
      S.learn_item_order.map(learnItemView).filter((item) => matchesAllWords(`${item.title} ${item.body ?? ''}`, q)),
      (item) => item.created_at,
    )
      .slice(0, limit)
      .map(({ id, topic, title, kind }) => ({ id, topic, title, kind })),

  courses: (q, limit) =>
    newestFirst(
      S.course_order.map((id) => S.courses[id]!).filter((c) => matchesAllWords(`${c.title} ${c.description ?? ''}`, q)),
      (c) => c.created_at,
    )
      .slice(0, limit)
      .map(({ id, title, description, thumbnail_url, external_url, field }) => ({ id, title, description, thumbnail_url, external_url, field })),

  papers: (q, limit) => findPapers(q).slice(0, limit),
};

const fieldOfTopic = (slug: string) => S.topics.find((t) => t.slug === slug)?.field?.slug ?? null;

export const searchRoutes: Route[] = [
  [
    'GET',
    '/search',
    ({ query }) => {
      const q = (query.q ?? '').trim();
      if (!q) throw badRequest('q is required', 'VALIDATION_ERROR');
      const limit = Math.min(50, Math.max(1, Number(query.limit ?? 5)));
      const types = query.type ? TYPES.filter((type) => type === query.type) : TYPES;
      return Object.fromEntries(types.map((type) => [type, searchers[type](q, limit)])) as SearchResults;
    },
  ],
  [
    'GET',
    '/search/suggest',
    ({ query }) => {
      const q = (query.q ?? '').trim();
      if (q.length < 2) throw badRequest('At least 2 characters', 'VALIDATION_ERROR');
      const lower = q.toLocaleLowerCase();
      const users = Object.values(D.profiles)
        .filter((p) => canSeeProfile(p.id) && p.username.toLocaleLowerCase().startsWith(lower))
        .sort((a, b) => a.username.length - b.username.length)
        .slice(0, 3)
        .map((p): Suggestion2 => ({ type: 'user', id: p.id, label: p.username }));
      const topics = S.topics
        .filter((t) => t.name.toLocaleLowerCase().startsWith(lower) || fuzzyMatch(t.name, q))
        .sort((a, b) => similarity(b.name, q) - similarity(a.name, q))
        .slice(0, 3)
        .map((t): Suggestion2 => ({ type: 'topic', id: t.slug, label: t.name, field: fieldOfTopic(t.slug) }));
      const papers = S.paper_order
        .map((id) => S.paper_cards[id]!)
        .filter((card) => card.title.toLocaleLowerCase().includes(lower))
        .slice(0, 3)
        .map((card): Suggestion2 => ({ type: 'paper', id: card.id, label: card.title, field: card.field.slug }));
      const courses = S.course_order
        .map((id) => S.courses[id]!)
        .filter((c) => c.title.toLocaleLowerCase().includes(lower))
        .slice(0, 2)
        .map((c): Suggestion2 => ({ type: 'course', id: c.id, label: c.title, field: c.field?.slug ?? null }));
      return { items: [...topics, ...papers, ...courses, ...users].slice(0, 8) };
    },
  ],
];
