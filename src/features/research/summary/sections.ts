import type { CardContent, PaperFigure, PaperSummarySection } from '@/api/types';
import type { MessageKey } from '@/i18n';

/** The 11 parts of the paper page, in reading order. */
export type PartKey =
  | 'key_idea'
  | 'problem'
  | 'research_gap'
  | 'questions'
  | 'contributions'
  | 'method'
  | 'data'
  | 'findings'
  | 'figures'
  | 'limitations'
  | 'applications';

export interface SummaryPart {
  key: PartKey;
  /** 1–11. */
  n: number;
  title: MessageKey;
  /** The owner's one-line guide to what the part answers. */
  guide: MessageKey;
  /** The card sections it reads, in order. Part 08 reads findings, then evaluation. */
  reads: PaperSummarySection[];
  /** Paragraphs, or numbered items. */
  shape: 'text' | 'list';
}

const part = (key: PartKey, n: number, title: MessageKey, guide: MessageKey, reads: PaperSummarySection[], shape: 'text' | 'list'): SummaryPart => ({
  key,
  n,
  title,
  guide,
  reads,
  shape,
});

/**
 * The owner's 10 parts plus Figures. Figures is 09: a paper's figures mix method diagrams and
 * result plots, so after the method and results text every figure has its context, and the last
 * two parts stay the wrap-up (docs/frontend-implementation-notes.md §20).
 */
export const PARTS: readonly SummaryPart[] = [
  part('key_idea', 1, 'part.keyIdea', 'part.keyIdeaGuide', ['key_idea'], 'text'),
  part('problem', 2, 'part.problem', 'part.problemGuide', ['problem'], 'text'),
  part('research_gap', 3, 'part.gap', 'part.gapGuide', ['research_gap'], 'text'),
  part('questions', 4, 'part.questions', 'part.questionsGuide', ['questions'], 'list'),
  part('contributions', 5, 'part.contributions', 'part.contributionsGuide', ['contributions'], 'list'),
  part('method', 6, 'part.method', 'part.methodGuide', ['method'], 'list'),
  part('data', 7, 'part.data', 'part.dataGuide', ['data'], 'text'),
  part('findings', 8, 'part.findings', 'part.findingsGuide', ['findings', 'evaluation'], 'text'),
  part('figures', 9, 'part.figures', 'part.figuresGuide', [], 'text'),
  part('limitations', 10, 'part.limitations', 'part.limitationsGuide', ['limitations'], 'text'),
  part('applications', 11, 'part.applications', 'part.applicationsGuide', ['applications'], 'list'),
];

export const PART_COUNT = PARTS.length;

/** "04". */
export const partNumber = (n: number) => String(n).padStart(2, '0');

/** The figures a part shows: every figure in part 09, the ones tagged with its sections elsewhere. */
export function figuresFor(card: CardContent, part: SummaryPart): PaperFigure[] {
  if (part.key === 'figures') return card.figures;
  return card.figures.filter((figure) => figure.sections.some((section) => part.reads.includes(section)));
}

/** Whether the card has anything for this part. */
export function partHasContent(card: CardContent, part: SummaryPart): boolean {
  if (part.key === 'figures') return card.figures.length > 0;
  return part.reads.some((section) => (card.sections[section]?.length ?? 0) > 0);
}

/** A sentence ends with . ! ? or the Bangla dari, then space, then what starts a sentence. */
const SENTENCE_BREAK = /([.!?।])\s+(?=["“'(\[]?[A-Z0-9ঀ-৿])/g;

/** A paragraph as sentences ("28.4 BLEU" and "e.g. the" stay whole). */
export function sentencesOf(text: string): string[] {
  return text
    .replace(SENTENCE_BREAK, '$1\u0001')
    .split('\u0001')
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/**
 * An item's head, to set in bold: the words before a colon when they are short ("Scaled dot-product
 * attention: …"), else the first sentence when more follow. Otherwise no head.
 */
export function splitHead(text: string): { head: string | null; rest: string } {
  const colon = text.indexOf(': ');
  if (colon > 0 && colon <= 60) return { head: text.slice(0, colon + 1), rest: text.slice(colon + 2) };
  const [first, ...more] = sentencesOf(text);
  if (first && more.length) return { head: first, rest: more.join(' ') };
  return { head: null, rest: text };
}

/** What a part holds, for its card: list items, or sentences, and its figures. */
export function partCounts(card: CardContent, part: SummaryPart): { items: number; figures: number } {
  const figures = figuresFor(card, part).length;
  const main = part.reads[0] ? (card.sections[part.reads[0]] ?? []) : [];
  const items = part.shape === 'list' ? main.length : main.flatMap(sentencesOf).length;
  return { items, figures };
}
