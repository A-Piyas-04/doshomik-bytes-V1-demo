/**
 * The paper brief: a paper told in five sections that are read top to bottom, with no part to open.
 * It sits beside the paper's 11-part card (`LibraryPaper.cards`), which stays as it is. A paper
 * with a brief opens on the redesigned page (Video | Summary | Connections). A paper without one
 * keeps the 11-part tree. docs/frontend-implementation-notes.md §27 and §27.1.
 *
 * A brief is content only. The app decides how each block looks, so every brief shares one design.
 * Write for a beginner reading the paper for the first time (owner, 13 Dec 2026): one short line
 * per point, plain words, only the technical terms the idea needs. In any text, `**words**` marks a
 * key term or number to set in bold. Use it sparingly.
 */

import { PAPER_BRIEF_SECTIONS, type PaperBriefSection } from '../../index';

/** The five sections, always in this order. Each can also have a short Breakdown video (paper_section_videos). */
export type BriefSectionKey = PaperBriefSection;

export const BRIEF_SECTION_ORDER: readonly BriefSectionKey[] = PAPER_BRIEF_SECTIONS;

/**
 * Where a redrawn chart or diagram comes from in the paper: its label as the paper prints it
 * ("Fig. 2", "Table 1", "§5.3") and its PDF page. The app shows it as a small link to that page.
 */
export interface BriefSource {
  label: string;
  page: number | null;
}

/** A labelled passage of two or three short sentences: the Problem, the Contribution. */
export interface BriefTextBlock {
  kind: 'text';
  label: string;
  text: string;
}

/** The paper's research questions: concrete, each one a question ending in "?". */
export interface BriefQuestionsBlock {
  kind: 'questions';
  label: string;
  items: string[];
}

/** A process drawn as numbered steps joined by arrows. `data` is a small fact for the step (its data size). */
export interface BriefFlowBlock {
  kind: 'flow';
  steps: { title: string; text: string; data?: string }[];
  source?: BriefSource;
}

/** A spec list: a term on the left, one line on the right (Data source, Models, Baselines, Evaluation). */
export interface BriefFactsBlock {
  kind: 'facts';
  items: { label: string; text: string }[];
}

/**
 * A horizontal bar chart of percentages. `emphasis` bars are ink, the rest a deeper yellow, so the
 * eye goes to the point. `reference` draws a marked line (50%, a tie).
 */
export interface BriefBarsBlock {
  kind: 'bars';
  title: string;
  /** The axis maximum; the largest value when not given. */
  max?: number;
  reference?: { value: number; label: string };
  /** One plain line on what the chart says, above the bars. */
  meaning?: string;
  /** The conditions the numbers hold under, small, under the bars. */
  note?: string;
  items: { label: string; value: number; plusMinus?: number; emphasis?: boolean }[];
  source: BriefSource;
}

/**
 * Two numbers side by side, each with a bar to scale: a before and after (`change`, joined by an
 * arrow) or two groups or models (`versus`). `emphasis` marks the paper's own side in ink. The
 * figure is shown as `display` ("41%", "1.3B"), and `text` says what the pair means.
 */
export interface BriefCompareBlock {
  kind: 'compare';
  title: string;
  relation: 'change' | 'versus';
  items: [BriefCompareSide, BriefCompareSide];
  text: string;
  source: BriefSource;
}

export interface BriefCompareSide {
  label: string;
  value: number;
  display: string;
  emphasis?: boolean;
}

/** Results as a big figure and one line on what it means. */
export interface BriefFindingsBlock {
  kind: 'findings';
  items: { value: string; text: string }[];
}

/**
 * Limitations or future work, one line each. Only what the paper itself says (with its section in
 * `source`); anything our team adds belongs in another block.
 */
export interface BriefPointsBlock {
  kind: 'points';
  /** A limitation is marked with a square, a future direction with an arrow forward. */
  role: 'limitations' | 'future';
  label: string;
  items: string[];
  source?: BriefSource;
}

export type BriefBlock = BriefTextBlock | BriefQuestionsBlock | BriefFlowBlock | BriefFactsBlock | BriefBarsBlock | BriefCompareBlock | BriefFindingsBlock | BriefPointsBlock;

/** A section: its title comes from the app (no number, no subtitle), its blocks from here. */
export interface BriefSection {
  key: BriefSectionKey;
  blocks: BriefBlock[];
}

/**
 * What the Video tab says before the explainer is served. The video itself is a media asset on the
 * paper's card (paper_cards.explainer_media_id), sent with the paper; when a card has one, the tab
 * plays it and this is not shown.
 */
export interface BriefVideo {
  status: 'coming';
  /** How long it will run, in minutes: { min: 1, max: 2 } reads "1–2 min". */
  minutes: { min: number; max: number };
  /** What the video will cover, in order: three or four short lines. */
  beats: string[];
}

/**
 * The one finding to remember, read before the five sections: a short figure and one line a
 * newcomer understands. Only what the paper reports, with where it says so.
 */
export interface BriefTakeaway {
  figure: string;
  text: string;
  source: BriefSource;
}

export interface PaperBrief {
  /** The library paper's id (`LibraryPaper.id`). */
  paperId: string;
  /** The library paper's key ("instructgpt"). */
  key: string;
  /** Briefs are written in English first. */
  lang: 'en';
  /** For editors, not shown: when every number was last checked against the paper, ISO date. */
  checkedOn: string;
  /** For editors, not shown: the version of the paper it was checked against ("arXiv v1"). */
  checkedAgainst: string;
  video: BriefVideo;
  takeaway: BriefTakeaway;
  /** Exactly the five sections, in BRIEF_SECTION_ORDER. */
  sections: [BriefSection, BriefSection, BriefSection, BriefSection, BriefSection];
}
