import { DB_KEY, QUERY_CACHE_KEY, UPLOADS_IDB } from './keys';

// Runs before anything else in the app (the entry point, index.ts, imports it ahead of Expo
// Router). Web only, and only plain browser storage: no React Native module is loaded yet.

const isBrowser = typeof window !== 'undefined' && typeof window.location?.href === 'string' && typeof document !== 'undefined';

/**
 * `?reset` on any demo URL starts the demo over: the saved state, the app's cached screens and the
 * visitor's uploads are forgotten, and the address loses `?reset`, so reloading afterwards keeps
 * the new progress. It has to happen before Expo Router reads the address, or `?reset` comes back.
 */
function resetIfAsked(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('reset')) return;
  try {
    window.localStorage.removeItem(DB_KEY);
    window.localStorage.removeItem(QUERY_CACHE_KEY);
  } catch {
    // storage unavailable: nothing was saved either
  }
  if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase(UPLOADS_IDB);
  url.searchParams.delete('reset');
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

/**
 * The visitor's uploads are shown through object URLs (`blob:`), which die with the page. The app
 * keeps a few screens on disk to show them before the network answers (api/query.ts); a saved
 * screen holding a `blob:` URL from an earlier page would show a broken picture until it refreshed.
 * Those screens are dropped before the app restores the rest, so they load fresh like any other.
 */
function dropDeadUploadUrls(): void {
  try {
    const raw = window.localStorage.getItem(QUERY_CACHE_KEY);
    if (!raw || !raw.includes('"blob:')) return;
    const saved = JSON.parse(raw) as { clientState?: { queries?: { state?: unknown }[] } };
    const queries = saved.clientState?.queries;
    if (!Array.isArray(queries)) return window.localStorage.removeItem(QUERY_CACHE_KEY);
    saved.clientState!.queries = queries.filter((query) => !JSON.stringify(query.state ?? null).includes('"blob:'));
    window.localStorage.setItem(QUERY_CACHE_KEY, JSON.stringify(saved));
  } catch {
    // unreadable cache: drop it, the app fetches everything as on a first visit
    try {
      window.localStorage.removeItem(QUERY_CACHE_KEY);
    } catch {
      // storage unavailable
    }
  }
}

if (isBrowser) {
  resetIfAsked();
  dropDeadUploadUrls();
}
