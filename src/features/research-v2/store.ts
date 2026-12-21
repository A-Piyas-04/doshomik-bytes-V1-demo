import { create } from 'zustand';
import { storage } from '@/lib/storage';
import type { RxStatus } from './model';

/**
 * Research V2's own device state (MOCK PERSISTENCE, experimental). Everything the API can't hold
 * yet lives here under one storage key (`localStorage` on the web, AsyncStorage on Android):
 * followed topics, collections, notes, reading history, started trails, and the save and reading
 * state of mock papers. Real papers keep their save and reading state on the server (data.ts).
 * Nothing here touches production data; `resetRx()` or removing the key wipes it.
 */
export const RX_STORAGE_KEY = 'research-v2:mock:v1';

export interface RxNote {
  text: string;
  at: string;
}

export interface RxCollection {
  id: string;
  name: string;
  keys: string[];
  at: string;
}

interface Persisted {
  follows: string[];
  mockSaved: string[];
  mockStatus: Record<string, RxStatus>;
  /** When each paper (any source) was saved, started or completed in V2: orders the Library. */
  savedAt: Record<string, string>;
  statusAt: Record<string, string>;
  notes: Record<string, RxNote>;
  history: { key: string; at: string }[];
  collections: RxCollection[];
  startedTrails: Record<string, string>;
}

interface RxStore extends Persisted {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  toggleFollow: (slug: string, follow?: boolean) => void;
  markSaved: (key: string, saved: boolean, mock: boolean) => void;
  markStatus: (key: string, status: RxStatus, mock: boolean) => void;
  setNote: (key: string, text: string) => void;
  recordOpen: (key: string) => void;
  clearHistory: () => void;
  createCollection: (name: string, firstKey?: string) => string;
  renameCollection: (id: string, name: string) => void;
  deleteCollection: (id: string) => void;
  toggleInCollection: (id: string, key: string) => void;
  startTrail: (id: string) => void;
  resetRx: () => void;
}

const HISTORY_LIMIT = 40;

const empty = (): Persisted => ({
  follows: [],
  mockSaved: [],
  mockStatus: {},
  savedAt: {},
  statusAt: {},
  notes: {},
  history: [],
  collections: [],
  startedTrails: {},
});

const now = () => new Date().toISOString();

function persisted(state: RxStore): Persisted {
  const { follows, mockSaved, mockStatus, savedAt, statusAt, notes, history, collections, startedTrails } = state;
  return { follows, mockSaved, mockStatus, savedAt, statusAt, notes, history, collections, startedTrails };
}

let hydrating: Promise<void> | null = null;

export const useRx = create<RxStore>((set, get) => {
  /** Apply a change and write the whole state back (it is small). */
  const update = (changes: Partial<Persisted>) => {
    set(changes);
    void storage.set(RX_STORAGE_KEY, persisted(get()));
  };

  return {
    ...empty(),
    hydrated: false,
    hydrate: () => {
      if (get().hydrated) return Promise.resolve();
      hydrating ??= storage.get<Partial<Persisted>>(RX_STORAGE_KEY).then((saved) => {
        set({ ...empty(), ...(saved ?? {}), hydrated: true });
      });
      return hydrating;
    },
    toggleFollow: (slug, follow) => {
      const following = get().follows.includes(slug);
      const next = follow ?? !following;
      if (next === following) return;
      update({ follows: next ? [slug, ...get().follows] : get().follows.filter((s) => s !== slug) });
    },
    markSaved: (key, saved, mock) => {
      const savedAt = { ...get().savedAt };
      if (saved) savedAt[key] = now();
      else delete savedAt[key];
      const changes: Partial<Persisted> = { savedAt };
      if (mock) changes.mockSaved = saved ? [key, ...get().mockSaved.filter((k) => k !== key)] : get().mockSaved.filter((k) => k !== key);
      update(changes);
    },
    markStatus: (key, status, mock) => {
      const statusAt = { ...get().statusAt, [key]: now() };
      const changes: Partial<Persisted> = { statusAt };
      if (mock) {
        const mockStatus = { ...get().mockStatus };
        if (status === 'none') delete mockStatus[key];
        else mockStatus[key] = status;
        changes.mockStatus = mockStatus;
      }
      update(changes);
    },
    setNote: (key, text) => {
      const notes = { ...get().notes };
      const clean = text.trim();
      if (clean) notes[key] = { text: clean, at: now() };
      else delete notes[key];
      update({ notes });
    },
    recordOpen: (key) => {
      const history = [{ key, at: now() }, ...get().history.filter((h) => h.key !== key)].slice(0, HISTORY_LIMIT);
      update({ history });
    },
    clearHistory: () => update({ history: [] }),
    createCollection: (name, firstKey) => {
      const id = `col-${Date.now().toString(36)}`;
      update({ collections: [{ id, name: name.trim(), keys: firstKey ? [firstKey] : [], at: now() }, ...get().collections] });
      return id;
    },
    renameCollection: (id, name) => update({ collections: get().collections.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)) }),
    deleteCollection: (id) => update({ collections: get().collections.filter((c) => c.id !== id) }),
    toggleInCollection: (id, key) =>
      update({
        collections: get().collections.map((c) => (c.id !== id ? c : { ...c, keys: c.keys.includes(key) ? c.keys.filter((k) => k !== key) : [...c.keys, key] })),
      }),
    startTrail: (id) => {
      if (get().startedTrails[id]) return;
      update({ startedTrails: { ...get().startedTrails, [id]: now() } });
    },
    resetRx: () => update(empty()),
  };
});
