import { instructgpt } from './instructgpt';
import { studentdropout } from './studentdropout';
import type { LibraryPaper } from './types';

export * from './types';
export * from './briefs';

/**
 * Every paper the app lists. The demo carries only the two papers told in five sections (the
 * briefs): Student dropout prediction (ML fundamentals) and InstructGPT (LLMs), in the main app's
 * order. The main app's library (packages/shared/src/papers) has 21; the demo's snapshot
 * (tools/capture.mjs, DEMO_PAPERS) keeps the same two.
 */
export const PAPER_LIBRARY: readonly LibraryPaper[] = [studentdropout, instructgpt];

const BY_ID = new Map(PAPER_LIBRARY.map((paper) => [paper.id, paper]));
const BY_KEY = new Map(PAPER_LIBRARY.map((paper) => [paper.key, paper]));

/** A library paper by its public id, or null when the library doesn't have it. */
export const libraryPaper = (id: string): LibraryPaper | null => BY_ID.get(id) ?? null;

/** A library paper by its short key ("resnet"). */
export const libraryPaperByKey = (key: string): LibraryPaper | null => BY_KEY.get(key) ?? null;
