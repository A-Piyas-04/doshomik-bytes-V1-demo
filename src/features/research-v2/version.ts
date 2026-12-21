import { create } from 'zustand';
import { storage } from '@/lib/storage';

/**
 * Which Research UI to show while both are being compared (development only). The choice is kept
 * on the device (`localStorage` on the web). In a release build the switch does not exist and V1
 * always shows: see `RESEARCH_V2_ENABLED`.
 */
export type ResearchVersion = 'v1' | 'v2';

/** Turn the comparison off by setting this to false (or delete the research-v2 folder: README). */
export const RESEARCH_V2_ENABLED = __DEV__;

const KEY = 'research-ui:version';

interface VersionStore {
  version: ResearchVersion;
  hydrated: boolean;
  setVersion: (version: ResearchVersion) => void;
  hydrate: () => Promise<void>;
}

export const useResearchVersion = create<VersionStore>((set, get) => ({
  version: 'v1',
  hydrated: false,
  setVersion: (version) => {
    set({ version });
    void storage.set(KEY, version);
  },
  hydrate: async () => {
    if (get().hydrated) return;
    const saved = await storage.get<ResearchVersion>(KEY);
    set({ version: saved === 'v2' ? 'v2' : 'v1', hydrated: true });
  },
}));
