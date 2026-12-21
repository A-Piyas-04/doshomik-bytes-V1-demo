import { persist, ready, S } from './db';
import { DemoHttpError } from './errors';
import { learnRoutes } from './learn';
import { mediaRoutes } from './media';
import { practiceRoutes } from './practice';
import { researchRoutes } from './research';
import { searchRoutes } from './search';
import { socialRoutes } from './social';
import { resolveBlobs } from './uploads';
import { page, type Query } from './views';
import { getMyXp, listMyTitles, listMyXpEvents, setDisplayedTitle } from './xp';

// The demo API: every request the app makes (api/client.ts) is answered here, in the page, from
// the captured content and the visitor's saved state. Same paths, shapes, status codes and error
// codes as apps/api, so every screen runs unchanged.

export type Handler = (request: { params: Record<string, string | undefined>; query: Query; body: unknown }) => unknown;
export type Route = [method: string, pattern: string, handler: Handler];

const xpRoutes: Route[] = [
  ['GET', '/me/xp', () => getMyXp()],
  ['GET', '/me/xp/events', ({ query }) => page(listMyXpEvents(), query)],
  ['GET', '/me/titles', () => listMyTitles()],
  ['PUT', '/me/title', ({ body }) => void setDisplayedTitle((body as { title?: string | null })?.title ?? null)],
  ['GET', '/levels', () => ({ items: S.levels })],
  ['GET', '/xp/rules', () => ({ items: S.xp_rules_shown })],
];

interface Compiled {
  method: string;
  segments: string[];
  statics: number;
  handler: Handler;
}

const table: Compiled[] = [...socialRoutes, ...learnRoutes, ...practiceRoutes, ...xpRoutes, ...researchRoutes, ...searchRoutes, ...mediaRoutes].map(
  ([method, pattern, handler]) => {
    const segments = pattern.split('/').filter(Boolean);
    return { method, segments, statics: segments.filter((s) => !s.startsWith(':')).length, handler };
  },
);

/** The route for a request; a fixed segment wins over a parameter ("/papers/search" over "/papers/:id"). */
function route(method: string, path: string) {
  const parts = path.split('?')[0]!.split('/').filter(Boolean).map(decodeURIComponent);
  let best: { route: Compiled; params: Record<string, string> } | null = null;
  for (const candidate of table) {
    if (candidate.method !== method || candidate.segments.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const fits = candidate.segments.every((segment, i) => {
      if (segment.startsWith(':')) {
        params[segment.slice(1)] = parts[i]!;
        return true;
      }
      return segment === parts[i];
    });
    if (fits && (!best || candidate.statics > best.route.statics)) best = { route: candidate, params };
  }
  return best;
}

/** A believable network round trip, so loading states and optimistic updates show as on the real app. */
function roundTrip(signal?: AbortSignal): Promise<void> {
  const ms = 80 + Math.random() * 140;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMExceptionLike());
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMExceptionLike());
    };
    signal?.addEventListener('abort', abort, { once: true });
  });
}

/** What fetch throws when a request is cancelled. */
class DOMExceptionLike extends Error {
  constructor() {
    super('The operation was aborted.');
    this.name = 'AbortError';
  }
}

export interface DemoRequest {
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Answers one API request (path without the /v1 prefix). Resolves with the JSON body, or undefined for 204. */
export async function serve(method: string, path: string, request: DemoRequest = {}): Promise<unknown> {
  try {
    await ready();
  } catch (error) {
    // The captured content could not be fetched: to the app this is the network failing.
    throw new DemoHttpError(0, 'NETWORK', error instanceof Error ? error.message : 'Network error');
  }
  await roundTrip(request.signal);
  const match = route(method, path);
  if (!match) throw new DemoHttpError(404, 'NOT_FOUND', `Route ${method}:/v1${path} not found`);

  const query: Query = {};
  for (const [key, value] of Object.entries(request.query ?? {})) {
    if (value !== undefined && value !== null && value !== '') query[key] = String(value);
  }
  // Bodies travel as JSON, as they would over the network: the handler never holds the app's objects.
  const body = request.body === undefined ? undefined : (JSON.parse(JSON.stringify(request.body)) as unknown);
  const result = await match.route.handler({ params: match.params, query, body });
  if (method !== 'GET') persist();
  return result === undefined ? undefined : resolveBlobs(JSON.parse(JSON.stringify(result)) as unknown);
}

// Development builds only: call the demo API from the browser console, e.g.
//   await __demoApi('GET', '/me/xp')   or   await __demoApi('PUT', '/posts/<id>/like')
if (__DEV__ && typeof window !== 'undefined') {
  (window as unknown as { __demoApi: unknown }).__demoApi = (method: string, path: string, request?: DemoRequest) => serve(method, path, request);
}
