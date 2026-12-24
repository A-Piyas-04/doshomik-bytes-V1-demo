import { LIBRARY_FIELDS, PAPER_LIBRARY, libraryPaper, type LibraryPaper } from '@doshomik/shared/papers';
import type { ContentLang } from '@doshomik/shared';
import { useMemo } from 'react';
import { usePaper } from '@/api/research';
import type { CardContent, PaperDetail, PaperFigure } from '@/api/types';

/**
 * The paper library in the app (owner, 12 Dec 2026): every paper the app lists is in the code, with
 * its whole card, so a paper page opens at once, offline too, and every paper has the same 11
 * parts. Only what belongs to the student (saved, reading step, note) comes from the server, which
 * keeps the same papers under the same ids (apps/api/src/scripts/paper-library.ts).
 */

const FIELD_NAME = new Map(LIBRARY_FIELDS.map((field) => [field.slug, field.name]));

/** "…/paper.pdf#page=3": the figure's page in the paper, for papers that give one. */
function pageLink(paper: LibraryPaper, page: number | null): string | null {
  if (!paper.pdf_url) return null;
  return page ? `${paper.pdf_url}#page=${page}` : paper.pdf_url;
}

function figures(paper: LibraryPaper, lang: 'en' | 'bn'): PaperFigure[] {
  return paper.figures.map((figure, index) => ({
    id: `${paper.key}-${index + 1}`,
    label: figure.label,
    page: figure.page,
    // The images are under the publishers' copyright, so the app has none: the figure is described
    // in words and links to its page in the paper.
    url: null,
    thumbnail_url: null,
    full_url: null,
    width: null,
    height: null,
    source_url: pageLink(paper, figure.page),
    caption: (lang === 'bn' ? figure.caption.bn : null) ?? figure.caption.en,
    explanation: (lang === 'bn' ? figure.explanation.bn : null) ?? figure.explanation.en,
    sections: figure.sections,
  }));
}

function card(paper: LibraryPaper, lang: 'en' | 'bn'): CardContent | undefined {
  const sections = paper.cards[lang];
  if (!sections) return undefined;
  // Explainer videos are media in storage, so only the API's copy of a paper has one.
  return { sections, figures: figures(paper, lang), explainer: null, section_videos: {}, source: 'staff', updated_at: '' };
}

/** A library paper as the paper page reads it, before the student's own state is added. */
function toDetail(paper: LibraryPaper): PaperDetail {
  return {
    id: paper.id,
    title: paper.title,
    authors: paper.authors,
    year: paper.year,
    venue: paper.venue,
    created_at: '',
    field: { slug: paper.field, name: FIELD_NAME.get(paper.field) ?? paper.field },
    share_url: paper.paper_url,
    question: { en: paper.cards.en.questions[0] ?? null, bn: paper.cards.bn?.questions[0] ?? null },
    tldr: null,
    citation_count: null,
    hf_upvotes: null,
    trend_rank: null,
    is_trending: false,
    is_new: false,
    saved_by_me: false,
    my_step: 0,
    paper_url: paper.paper_url,
    abstract: null,
    doi: null,
    arxiv_id: paper.arxiv_id,
    published_on: paper.published_on,
    links: { open_url: paper.paper_url, pdf_url: paper.pdf_url, code_url: paper.code_url },
    cards: { en: card(paper, 'en'), bn: card(paper, 'bn') },
    my_reading: null,
  };
}

const DETAILS = new Map(PAPER_LIBRARY.map((paper) => [paper.id, toDetail(paper)]));

/** The library's paper page data, or null for a paper the app doesn't carry. */
export const libraryDetail = (id: string): PaperDetail | null => DETAILS.get(id) ?? null;

export const isLibraryPaper = (id: string) => DETAILS.has(id);

export { libraryPaper };

/**
 * A paper for the paper page: from the library, with the student's saved state, reading step and
 * note, and the cards' explainer videos, from the server once they arrive (the page never waits for them). A paper staff added on the
 * server after this build still opens, from the server.
 */
export function usePaperDetail(id: string) {
  const local = libraryDetail(id);
  const remote = usePaper(id);
  const account = remote.data;
  const data = useMemo<PaperDetail | undefined>(() => {
    if (!local) return account;
    if (!account) return local;
    return {
      ...local,
      share_url: account.share_url,
      saved_by_me: account.saved_by_me,
      my_step: account.my_step,
      my_reading: account.my_reading,
      // The text is the library's; each card's videos exist only on the server.
      cards: Object.fromEntries(
        Object.entries(local.cards).map(([lang, card]) => {
          const served = account.cards[lang as ContentLang];
          return [lang, card && { ...card, explainer: served?.explainer ?? null, section_videos: served?.section_videos ?? {} }];
        }),
      ),
    };
  }, [local, account]);
  return {
    data,
    /** The server's copy, which alone has the videos, is still on its way. */
    videosPending: remote.isPending,
    isPending: local ? false : remote.isPending,
    isError: local ? false : remote.isError,
    error: local ? null : remote.error,
    refetch: remote.refetch,
  };
}
