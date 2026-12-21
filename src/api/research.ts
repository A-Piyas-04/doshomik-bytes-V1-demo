import { SEARCH_SUGGEST_MAX_CHARS, SEARCH_SUGGEST_MIN_CHARS, type ReportReason, type ReportTargetType } from '@doshomik/shared';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { translate } from '@/i18n';
import { tick } from '@/lib/haptics';
import { toast } from '@/ui/Toast';
import { patchEverywhere, restore } from './cache';
import { api } from './client';
import { useCursorList } from './paging';
import { keys, queryClient } from './query';
import type {
  Field,
  LearnFirst,
  Lineage,
  PaperCard,
  PaperDetail,
  PaperSearchPage,
  PaperSuggestions,
  ReadingPass,
  Ref,
  Roadmap,
} from './types';

const failed = () => toast(translate('common.actionFailed'), { tone: 'error' });

// ---------- Reads ----------

export function useFields() {
  return useQuery({
    queryKey: keys.fields,
    queryFn: ({ signal }) => api.get<{ items: Field[] }>('/fields', undefined, signal).then((r) => r.items),
    staleTime: 60 * 60_000,
    meta: { persist: true },
  });
}

export function useInterests() {
  return useQuery({
    queryKey: keys.interests,
    queryFn: ({ signal }) => api.get<{ items: Ref[] }>('/me/interests', undefined, signal).then((r) => r.items),
    meta: { persist: true },
  });
}

export function usePapers(filter: { field?: string; sort?: 'trend' | 'newest'; interests?: boolean; q?: string }, enabled = true) {
  return useCursorList<PaperCard>(
    keys.papers(filter),
    '/papers',
    { field: filter.field, sort: filter.sort, interests: filter.interests ? 'true' : undefined, q: filter.q },
    { enabled, persist: !filter.q },
  );
}

/**
 * Paper search (GET /papers/search): by meaning as well as by words, typos corrected. `query` says
 * what was searched (a correction, a "did you mean", the related words it also looked for); the
 * cursor pages through one ranking, which the API keeps for a minute. `isPlaceholderData` is true
 * while the previous search's results stand in for the next one's.
 */
export function usePaperSearch(filter: { q: string; field?: string; exact?: boolean }, enabled = true) {
  const result = useInfiniteQuery({
    queryKey: keys.paperSearch(filter),
    queryFn: ({ pageParam, signal }) =>
      api.get<PaperSearchPage>(
        '/papers/search',
        { q: filter.q, field: filter.field, exact: filter.exact ? 'true' : undefined, limit: 20, cursor: pageParam },
        signal,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: enabled && filter.q.length > 0,
    staleTime: 60_000,
    // A new search keeps the last results on screen (dimmed by the caller) until its own arrive.
    placeholderData: (previous) => previous,
  });
  // Pages come from one ranking; if it expired between pages (five idle minutes), the next page is
  // cut from a fresh one, so a paper could come twice: keep its first place.
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (result.data?.pages.flatMap((page) => page.items) ?? []).filter((item) => !seen.has(item.id) && Boolean(seen.add(item.id)));
  }, [result.data]);
  const query = result.data?.pages[0]?.query ?? null;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = result;
  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  };
  return { ...result, items, query, loadMore };
}

/**
 * As-you-type suggestions (GET /papers/search/suggest): completed phrases, typo fixes, matching
 * papers. Answered from the API's memory, so cheap; the last answer stays on screen while the next
 * loads, so the list never blinks empty between keystrokes. Pass the text as typed: a trailing
 * space means the last word is finished.
 */
export function usePaperSuggest(q: string, field?: string) {
  const text = q.trimStart().slice(0, SEARCH_SUGGEST_MAX_CHARS);
  return useQuery({
    queryKey: keys.paperSuggest(text, field),
    queryFn: ({ signal }) => api.get<PaperSuggestions>('/papers/search/suggest', { q: text, field }, signal),
    enabled: [...text.trim()].length >= SEARCH_SUGGEST_MIN_CHARS,
    placeholderData: (previous) => previous,
    staleTime: 5 * 60_000,
  });
}

export function usePaper(id: string, enabled = true) {
  return useQuery({ queryKey: keys.paper(id), queryFn: ({ signal }) => api.get<PaperDetail>(`/papers/${id}`, undefined, signal), enabled: enabled && !!id });
}

export function useLearnFirst(id: string) {
  return useQuery({ queryKey: keys.learnFirst(id), queryFn: ({ signal }) => api.get<LearnFirst>(`/papers/${id}/learn-first`, undefined, signal) });
}

export function useLineage(id: string, limit: number, enabled = true) {
  return useQuery({
    queryKey: keys.lineage(id, limit),
    queryFn: ({ signal }) => api.get<Lineage>(`/papers/${id}/lineage`, { limit }, signal),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useRelated(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.related(id),
    queryFn: ({ signal }) => api.get<{ items: PaperCard[] }>(`/papers/${id}/related`, { limit: 5 }, signal).then((r) => r.items),
    enabled,
  });
}

export function useUpNext() {
  return useQuery({
    queryKey: keys.upNext,
    queryFn: ({ signal }) => api.get<{ paper: PaperCard | null }>('/me/papers/up-next', undefined, signal).then((r) => r.paper),
    meta: { persist: true },
  });
}

export function useMyPapers(list: 'saved') {
  return useCursorList<PaperCard>(keys.myPapers(list), '/me/papers', { list });
}

export function useRoadmap(field: string | undefined) {
  return useQuery({
    queryKey: keys.roadmap(field ?? ''),
    queryFn: ({ signal }) => api.get<Roadmap>(`/fields/${field}/roadmap`, undefined, signal),
    enabled: !!field,
  });
}

// ---------- Saving and the private note ----------
// The reading tracker (Mark read and its three steps) was removed on 13 Dec 2026. The API keeps
// its endpoints and data: V2's paper page still sets the step and the note.

const invalidateMyReading = () => {
  void queryClient.invalidateQueries({ queryKey: ['me', 'papers'] });
  void queryClient.invalidateQueries({ queryKey: keys.readingStats });
};

/** Save or unsave a paper, everywhere at once; rolls back with a toast if the request fails. */
export function useToggleSave() {
  return useMutation({
    mutationFn: ({ id, save }: { id: string; save: boolean }) => (save ? api.put(`/papers/${id}/save`) : api.delete(`/papers/${id}/save`)),
    onMutate: ({ id, save }) => {
      tick();
      return patchEverywhere<PaperCard>(id, 'saved_by_me', { saved_by_me: save });
    },
    onSuccess: (_, { save }) => {
      if (save) toast(translate('research.savedToast'));
    },
    onError: (_, __, snapshot) => {
      if (snapshot) restore(snapshot);
      failed();
    },
    onSettled: invalidateMyReading,
  });
}

export function useSaveNote(id: string) {
  return useMutation({
    mutationFn: (note: string | null) => api.put<ReadingPass & { paper_id: string }>(`/papers/${id}/note`, { note }),
    onSuccess: (pass) => {
      queryClient.setQueryData<PaperDetail>(keys.paper(id), (paper) => (paper ? { ...paper, my_reading: pass } : paper));
      toast(translate('reading.noteSaved'));
    },
    onError: failed,
  });
}

// ---------- Learn before reading ----------

export function useKnowTopic() {
  return useMutation({
    mutationFn: ({ slug, known }: { slug: string; known: boolean }) => (known ? api.put(`/topics/${slug}/known`) : api.delete(`/topics/${slug}/known`)),
    onMutate: ({ known }) => {
      if (known) tick();
    },
    onError: failed,
    onSettled: () => queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'paper' && q.queryKey[2] === 'learn-first' }),
  });
}

// ---------- Interests ----------

export function useSetInterests() {
  return useMutation({
    mutationFn: (fields: string[]) => api.put<{ items: Ref[] }>('/me/interests', { fields }),
    onSuccess: (result) => {
      queryClient.setQueryData(keys.interests, result.items);
      void queryClient.invalidateQueries({ queryKey: ['papers'] });
      toast(translate('int.saved'));
    },
    onError: failed,
  });
}

// ---------- Reports ----------

export function useReport() {
  return useMutation({
    mutationFn: (input: { target_type: ReportTargetType; target_id: string; reason: ReportReason }) => api.post('/reports', input),
    onSuccess: () => toast(translate('report.sent')),
    onError: failed,
  });
}
