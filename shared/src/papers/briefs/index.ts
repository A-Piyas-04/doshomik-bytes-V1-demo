import { instructgptBrief } from './instructgpt';
import { studentdropoutBrief } from './studentdropout';
import type { PaperBrief } from './types';

export * from './types';

/**
 * The papers told in five sections. Only these open on the redesigned page; every other paper keeps
 * its 11-part card. To give a paper a brief: write `briefs/<key>.ts` and add it here.
 */
export const PAPER_BRIEFS: readonly PaperBrief[] = [instructgptBrief, studentdropoutBrief];

const BY_PAPER = new Map(PAPER_BRIEFS.map((brief) => [brief.paperId, brief]));

/** A paper's brief by the paper's id, or null when it has none (the 11-part page). */
export const paperBrief = (paperId: string): PaperBrief | null => BY_PAPER.get(paperId) ?? null;
