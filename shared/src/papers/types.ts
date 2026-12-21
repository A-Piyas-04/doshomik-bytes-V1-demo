import type { PaperSummarySection } from '../index';

/**
 * The paper library: every paper the app lists, with its whole Paper Card, kept in the code so the
 * app shows a paper without asking the server for it (owner, 12 Dec 2026). The API seeds the same
 * papers from this library, under the same ids, so saves, reading steps, notes and discussion
 * (which belong to the student, not the paper) still live on the server.
 */

/** The five learn areas, as their slugs (the API's `fields.slug`). */
export type LibraryField = 'ml-fundamentals' | 'deep-learning' | 'computer-vision' | 'transformers' | 'llms';

export const LIBRARY_FIELDS: readonly { slug: LibraryField; name: string }[] = [
  { slug: 'ml-fundamentals', name: 'ML fundamentals' },
  { slug: 'deep-learning', name: 'Deep learning' },
  { slug: 'computer-vision', name: 'Computer vision' },
  { slug: 'transformers', name: 'Transformers' },
  { slug: 'llms', name: 'LLMs' },
];

/**
 * One language's card: every section, each with at least one paragraph or item. All 11 keys are
 * required, so a paper cannot be added with a part missing.
 */
export type LibraryCard = Record<PaperSummarySection, string[]>;

export interface LibraryText {
  en: string;
  bn?: string;
}

/**
 * A figure of the paper, described in words: which figure, where it is, what it shows. The image
 * itself is not in the library. The papers' figures are under the publishers' copyright, so the
 * app links to the figure's page in the PDF instead (the demo figure images stay 'demo_only' on
 * the server, never served in production).
 */
export interface LibraryFigure {
  /** As the paper names it: "Figure 2", "Table 1". */
  label: string;
  /** The PDF page it is on, when known. */
  page: number | null;
  /** The card sections it illustrates, in part order. */
  sections: PaperSummarySection[];
  caption: LibraryText;
  explanation: LibraryText;
}

export interface LibraryPaper {
  /** The paper's public id, the same as `papers.public_id` on the server. Never change it. */
  id: string;
  /** A short stable name ("resnet"), used by the app's editorial data and the demo figures. */
  key: string;
  field: LibraryField;
  title: string;
  authors: string;
  year: number;
  venue: string;
  /** ISO date, when the paper has one (arXiv's first version). */
  published_on: string | null;
  /** The abstract page. */
  paper_url: string;
  pdf_url: string | null;
  code_url: string | null;
  arxiv_id: string | null;
  /** English always; Bangla where written. */
  cards: { en: LibraryCard; bn?: LibraryCard };
  figures: LibraryFigure[];
}
