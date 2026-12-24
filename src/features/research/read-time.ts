import { PAPER_LIBRARY, paperBrief, type BriefBlock, type LibraryPaper } from '@doshomik/shared/papers';

/** A comfortable pace for a beginner reading about something new. */
const WORDS_PER_MINUTE = 180;

/** Every string a value holds: a block's labels, lines and figures, but not its keys. */
function textOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(textOf);
  if (value && typeof value === 'object') return Object.values(value).flatMap(textOf);
  return [];
}

const wordsIn = (text: string[]) => text.join(' ').split(/\s+/).filter(Boolean).length;

function minutes(paper: LibraryPaper): number {
  const brief = paperBrief(paper.id);
  const blocks: BriefBlock[] | undefined = brief?.sections.flatMap((section) => [...section.blocks, ...(section.more?.blocks ?? [])]);
  return Math.max(1, Math.round(wordsIn(textOf(blocks ?? paper.cards.en)) / WORDS_PER_MINUTE));
}

const MINUTES = new Map(PAPER_LIBRARY.map((paper) => [paper.id, minutes(paper)]));

/**
 * About how long the app's own summary of a paper takes to read, counted from its words: the five
 * sections, or the 11-part card. Not the paper itself. Null for a paper the library doesn't have.
 */
export const summaryMinutes = (paperId: string): number | null => MINUTES.get(paperId) ?? null;
