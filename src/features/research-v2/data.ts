import { useMutation, useQueries } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { patchEverywhere, restore } from '@/api/cache';
import { api } from '@/api/client';
import { keys, queryClient } from '@/api/query';
import { useFields, usePapers } from '@/api/research';
import { LIBRARY_FIELDS, PAPER_LIBRARY } from '@doshomik/shared/papers';
import type { PaperCard, PaperDetail, Roadmap } from '@/api/types';
import { translate } from '@/i18n';
import { success, tick } from '@/lib/haptics';
import { toast } from '@/ui/Toast';
import { CATALOG } from './mock/catalog';
import { MOCK_TRAILS } from './mock/trails';
import type { CatalogEntry, Difficulty, RxPaper, RxStatus, RxTrail, TrailDef } from './model';
import { useRx } from './store';
import { translateRx } from './strings';

/**
 * Research V2's data layer: one catalog of papers for every V2 screen (and V1's Papers pane), so a
 * save, a status change or a note shows up everywhere at once.
 *
 * The papers are the app's library (@doshomik/shared/papers): title, authors, area and links come
 * from the code, never from a request, so the list is complete offline. Editorial fields come from
 * mock/catalog.ts. Only the student's state (saved, reading step) comes from the server, from the
 * same `/v1/papers` query V1 uses (one shared cache), and V2 writes saves and steps back through
 * the same endpoints.
 */

const MAX_PAGES = 5;
const FIELD_NAME = new Map(LIBRARY_FIELDS.map((field) => [field.slug, field.name]));
const EDITORIAL = new Map(CATALOG.map((entry) => [entry.key, entry]));

function statusFromStep(step: number): RxStatus {
  if (step >= 2) return 'completed';
  if (step === 1) return 'reading';
  return 'none';
}

function editorialOf(entry: CatalogEntry) {
  const { headline, simple, why, problem, idea, method, findings, limitations } = entry;
  return { headline, simple, why, problem, idea, method, findings, limitations };
}

export function useRxCatalog() {
  const hydrate = useRx((s) => s.hydrate);
  // The student's state for the library's papers: the same query as V1's default list.
  const state = usePapers({ sort: 'trend' });

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // The collection is small: read all of it (a few pages at most).
  const pages = state.data?.pages.length ?? 0;
  useEffect(() => {
    if (state.hasNextPage && !state.isFetchingNextPage && pages < MAX_PAGES) state.loadMore();
  }, [state, pages]);

  const papers = useMemo(() => {
    const mine = new Map(state.items.map((card) => [card.id, card]));
    return PAPER_LIBRARY.map((paper): RxPaper => {
      const entry = EDITORIAL.get(paper.key);
      const card = mine.get(paper.id);
      const step = card?.my_step ?? 0;
      return {
        key: paper.key,
        source: 'api',
        apiId: paper.id,
        title: paper.title,
        authors: paper.authors,
        year: paper.year,
        venue: paper.venue,
        domain: paper.field,
        domainName: FIELD_NAME.get(paper.field) ?? null,
        difficulty: entry?.difficulty ?? ('intermediate' as Difficulty),
        topics: entry?.topics ?? [],
        applications: entry?.applications ?? [],
        classic: entry ? !!entry.classic : paper.year <= 2015,
        curious: !!entry?.curious,
        editorial: entry ? editorialOf(entry) : null,
        citations: null,
        url: paper.paper_url,
        code: paper.code_url,
        saved: card?.saved_by_me ?? false,
        status: statusFromStep(step),
        apiStep: step,
      };
    });
  }, [state.items]);

  const byKey = useMemo(() => new Map(papers.map((p) => [p.key, p])), [papers]);
  const byApiId = useMemo(() => new Map(papers.map((p) => [p.apiId!, p])), [papers]);

  return {
    papers,
    byKey,
    byApiId,
    // The papers are in the app, so nothing waits for the server.
    isLoading: false,
    apiError: state.isError,
    refetch: () => state.refetch(),
    isRefetching: state.isRefetching,
  };
}

export type RxCatalog = ReturnType<typeof useRxCatalog>;

/** Stable across renders while the roadmaps are unchanged (TanStack memoises a stable combine). */
const roadmapResults = (results: { data?: Roadmap }[]) => results.map((r) => r.data);

/** Learning trails (mock, plus the team's real roadmaps) and evolution trails, with progress. */
export function useRxTrails(catalog: RxCatalog) {
  const fields = useFields();
  const started = useRx((s) => s.startedTrails);
  const roadmapData = useQueries({
    queries: (fields.data ?? []).map((field) => ({
      queryKey: keys.roadmap(field.slug),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.get<Roadmap>(`/fields/${field.slug}/roadmap`, undefined, signal),
      staleTime: 10 * 60_000,
    })),
    combine: roadmapResults,
  });

  return useMemo(() => {
    const defs: TrailDef[] = [...MOCK_TRAILS];
    for (const roadmap of roadmapData) {
      if (!roadmap || roadmap.steps.length < 2) continue;
      defs.push({
        id: `roadmap-${roadmap.field.slug}`,
        kind: 'learning',
        source: 'roadmap',
        title: { en: roadmap.field.name, bn: null },
        summary: roadmap.field.description ?? '',
        domain: roadmap.field.slug,
        difficulty: 'beginner',
        outcomes: [],
        steps: roadmap.steps.map((step) => ({
          paper: catalog.byApiId.get(step.paper.id)?.key ?? `api-${step.paper.id}`,
          note: step.note ?? '',
        })),
      });
    }
    const trails: RxTrail[] = defs.map((def) => {
      const steps = def.steps.map((step) => ({ ...step, item: catalog.byKey.get(step.paper) ?? null })).filter((s) => s.item);
      const done = steps.filter((s) => s.item!.status === 'completed').length;
      const next = steps.find((s) => s.item!.status !== 'completed') ?? null;
      return {
        ...def,
        steps,
        done,
        total: steps.length,
        next,
        // Started means the student pressed Start; progress alone (papers completed elsewhere) shows
        // on the trail but doesn't put it in My trails.
        started: !!started[def.id],
        completed: steps.length > 0 && done === steps.length,
      };
    });
    return {
      all: trails,
      learning: trails.filter((t) => t.kind === 'learning'),
      evolution: trails.filter((t) => t.kind === 'evolution'),
      byId: new Map(trails.map((t) => [t.id, t])),
      /** Trails that include a paper (the paper page lists them). */
      forPaper: (key: string) => trails.filter((t) => t.steps.some((s) => s.paper === key)),
    };
  }, [catalog.byKey, catalog.byApiId, started, roadmapData]);
}

// ---------- Actions ----------

const invalidateMyReading = () => {
  void queryClient.invalidateQueries({ queryKey: ['me', 'papers'] });
  void queryClient.invalidateQueries({ queryKey: keys.readingStats });
};

const failed = () => toast(translate('common.actionFailed'), { tone: 'error' });

/**
 * Every V2 action in one place. Real papers go through the API (the same endpoints as V1, so V1
 * shows the change too); mock papers only change the device store.
 */
export function useRxActions() {
  const markSaved = useRx((s) => s.markSaved);
  const markStatus = useRx((s) => s.markStatus);
  const setNoteLocal = useRx((s) => s.setNote);

  const save = useMutation({
    mutationFn: ({ id, value }: { id: string; value: boolean; key: string }) => (value ? api.put(`/papers/${id}/save`) : api.delete(`/papers/${id}/save`)),
    onMutate: ({ id, value }) => patchEverywhere<PaperCard>(id, 'saved_by_me', { saved_by_me: value }),
    onError: (_, { key, value }, snapshot) => {
      if (snapshot) restore(snapshot);
      markSaved(key, !value, false);
      failed();
    },
    onSettled: invalidateMyReading,
  });

  const step = useMutation({
    mutationFn: ({ id, value }: { id: string; value: number; key: string }) => api.put(`/papers/${id}/reading`, { step: value }),
    onMutate: ({ id, value }) => {
      const snapshot = patchEverywhere<PaperCard>(id, 'my_step', { my_step: value as PaperCard['my_step'] });
      queryClient.setQueryData<PaperDetail>(keys.paper(id), (paper) => (paper ? { ...paper, my_step: value as PaperCard['my_step'] } : paper));
      return snapshot;
    },
    onError: (_, __, snapshot) => {
      if (snapshot) restore(snapshot);
      failed();
    },
    onSettled: (_, __, { id }) => {
      invalidateMyReading();
      void queryClient.invalidateQueries({ queryKey: keys.paper(id) });
    },
  });

  return {
    toggleSave: (paper: RxPaper, value = !paper.saved) => {
      tick();
      markSaved(paper.key, value, paper.source === 'mock');
      if (paper.source === 'api' && paper.apiId) save.mutate({ id: paper.apiId, value, key: paper.key });
      if (value) toast(translate('research.savedToast'));
    },
    setStatus: (paper: RxPaper, status: RxStatus) => {
      if (status === paper.status) return;
      if (status === 'completed') success();
      else tick();
      markStatus(paper.key, status, paper.source === 'mock');
      if (paper.source === 'api' && paper.apiId) {
        // Completed is "Studied" (2) on the server; never lower a "Reproduced" (3).
        const value = status === 'completed' ? Math.max(2, paper.apiStep) : status === 'reading' ? 1 : 0;
        step.mutate({ id: paper.apiId, value, key: paper.key });
      }
      if (status === 'completed') toast(translateRx('rx.toastCompleted'));
      else if (status === 'reading') toast(translateRx('rx.toastReading'));
    },
    saveNote: (paper: RxPaper, text: string) => {
      setNoteLocal(paper.key, text);
      toast(translate('reading.noteSaved'));
      // Real papers also keep the note on the server (V1's private note), best effort.
      if (paper.source === 'api' && paper.apiId) {
        api
          .put(`/papers/${paper.apiId}/note`, { note: text.trim() || null })
          .then(() => queryClient.invalidateQueries({ queryKey: keys.paper(paper.apiId!) }))
          .catch(() => undefined);
      }
    },
  };
}
