import { SEARCH_SUGGEST_DEBOUNCE_MS } from '@doshomik/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePrefs } from '@/lib/prefs';
import { ALL } from '../../fields';

/** A search the reader ran: its results show until they type again. */
export interface CommittedSearch {
  q: string;
  /** "Search instead for …": exactly what was typed, no automatic correction. */
  exact: boolean;
}

/** What the panel under the search field shows. */
export type SearchView = 'start' | 'suggest' | 'results';

/**
 * Paper search's state, shared by the in-place search in the Research header and the Library's
 * search page: the text in the field, the search whose results show, and whether the reader is
 * typing (suggestions) or reading results. Searching remembers the query on the device.
 */
export function usePaperSearchState() {
  const remember = usePrefs((s) => s.rememberSearch);
  const [text, setTextState] = useState('');
  /** `text` after a short pause: what suggestions are asked for. */
  const [typed, setTyped] = useState('');
  const [committed, setCommitted] = useState<CommittedSearch | null>(null);
  const [editing, setEditing] = useState(true);
  const [field, setField] = useState(ALL);

  useEffect(() => {
    // Suggestions follow the typing after the Prototype 2 pause; the "search for" row follows it at once.
    const timer = setTimeout(() => setTyped(text), SEARCH_SUGGEST_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const setText = useCallback((value: string) => {
    setTextState(value);
    setEditing(true);
  }, []);

  const commit = useCallback(
    (q: string, exact = false) => {
      const clean = q.trim().replace(/\s+/g, ' ');
      if (!clean) return;
      setTextState(clean);
      setTyped(clean);
      setCommitted({ q: clean, exact });
      setEditing(false);
      remember('recentPaperSearches', clean);
    },
    [remember],
  );

  /** Empties the field and the results (the field's clear button). */
  const clear = useCallback(() => {
    setTextState('');
    setTyped('');
    setCommitted(null);
    setEditing(true);
  }, []);

  /** Back to a fresh search (after the search closes). */
  const reset = useCallback(() => {
    clear();
    setField(ALL);
  }, [clear]);

  const view: SearchView = editing ? (text.trim() ? 'suggest' : 'start') : committed ? 'results' : 'start';

  return useMemo(
    () => ({ text, typed, setText, committed, commit, editing, setEditing, field, setField, view, clear, reset }),
    [text, typed, setText, committed, commit, editing, field, view, clear, reset],
  );
}

export type PaperSearchState = ReturnType<typeof usePaperSearchState>;
