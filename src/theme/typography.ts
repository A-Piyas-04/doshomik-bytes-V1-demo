import type { FontRole, FontWeightName } from './fonts';

/**
 * The type scale (project-context §2.3). `size` and `line` are Latin metrics; Bengali text gets the
 * taller `bnLine` because conjuncts and matras need vertical room. Never uppercase or track Bangla.
 */
export interface TextVariant {
  size: number;
  line: number;
  bnLine: number;
  role: FontRole;
  weight: FontWeightName;
  /** Letter spacing for Latin only. */
  tracking?: number;
  /** Uppercase for Latin only (labels). */
  upper?: boolean;
}

const scale = {
  /** A single figure that is the point of its section (practice accuracy). */
  stat: { size: 40, line: 46, bnLine: 52, role: 'sans', weight: 'bold', tracking: -1 },
  /** Screen titles (Learn, Explore). */
  display: { size: 26, line: 32, bnLine: 40, role: 'sans', weight: 'bold', tracking: -0.4 },
  /** Paper title on the paper screen. */
  paperTitle: { size: 23, line: 29, bnLine: 38, role: 'serif', weight: 'semibold' },
  /** The question being answered in a practice session: the largest text on that screen. */
  question: { size: 22, line: 29, bnLine: 36, role: 'sans', weight: 'bold', tracking: -0.3 },
  /** A heading inside a screen (a result, a sheet's lead line). */
  headline: { size: 20, line: 26, bnLine: 32, role: 'sans', weight: 'bold', tracking: -0.3 },
  /** Section heads, sheet titles. */
  title: { size: 18, line: 24, bnLine: 30, role: 'sans', weight: 'bold', tracking: -0.2 },
  /** Paper titles in lists and cards. */
  paperRow: { size: 16, line: 21, bnLine: 27, role: 'serif', weight: 'semibold' },
  /** A paper tile's headline (Research's Papers list): the serif a size under paperRow, so more fit. */
  paperTile: { size: 15, line: 20, bnLine: 25, role: 'serif', weight: 'semibold' },
  /** The paper's question; short text posts on colour. */
  lead: { size: 17, line: 24, bnLine: 30, role: 'sans', weight: 'semibold', tracking: -0.1 },
  /** Post text, captions, comments. */
  body: { size: 14, line: 20, bnLine: 25, role: 'sans', weight: 'regular' },
  /** Long reading text: paper sections, long posts. */
  reading: { size: 15, line: 23, bnLine: 27, role: 'sans', weight: 'regular' },
  /** A lesson's text: one size up and a looser line, for reading on its own page. */
  lesson: { size: 16, line: 26, bnLine: 30, role: 'sans', weight: 'regular' },
  /** Account names, row titles. */
  bodyStrong: { size: 14, line: 19, bnLine: 24, role: 'sans', weight: 'bold' },
  label: { size: 13, line: 18, bnLine: 22, role: 'sans', weight: 'medium' },
  caption: { size: 12, line: 16, bnLine: 20, role: 'sans', weight: 'regular' },
  /** Labels in mono, upper-case Latin. */
  meta: { size: 10.5, line: 13, bnLine: 17, role: 'mono', weight: 'medium', tracking: 0.8, upper: true },
  micro: { size: 11, line: 14, bnLine: 17, role: 'sans', weight: 'semibold' },
  /** A small badge's label (a paper tile's area, "ML"): well under the headline beside it. */
  tiny: { size: 9, line: 11, bnLine: 14, role: 'sans', weight: 'semibold', tracking: 0.3 },
  mono: { size: 12, line: 17, bnLine: 20, role: 'mono', weight: 'regular' },
} satisfies Record<string, TextVariant>;

export type TypeName = keyof typeof scale;
export const type: Record<TypeName, TextVariant> = scale;

/**
 * RD's scale: the same sizes and roles, except the editorial ones. Screen, section and sheet titles,
 * headlines, the page header's title and every paper or course title set in Newsreader (a size up
 * where its smaller x-height needs it, tracking eased); a single figure (`stat`) in JetBrains Mono,
 * as RD sets every metric. Body, labels, buttons and forms stay Inter; metadata stays mono.
 */
export const rdType: Record<TypeName, TextVariant> = {
  ...scale,
  stat: { ...scale.stat, role: 'mono', weight: 'medium', tracking: -1.5 },
  display: { ...scale.display, size: 27, line: 32, role: 'editorial', weight: 'semibold', tracking: -0.3 },
  paperTitle: { ...scale.paperTitle, size: 24, line: 30, role: 'editorial', weight: 'semibold', tracking: -0.2 },
  headline: { ...scale.headline, size: 21, line: 26, role: 'editorial', weight: 'semibold', tracking: -0.2 },
  title: { ...scale.title, size: 19, line: 24, role: 'editorial', weight: 'semibold', tracking: -0.1 },
  paperRow: { ...scale.paperRow, size: 17, line: 22, role: 'editorial', weight: 'semibold' },
  paperTile: { ...scale.paperTile, size: 16, line: 21, role: 'editorial', weight: 'semibold' },
  lead: { ...scale.lead, size: 18, line: 24, role: 'editorial', weight: 'medium', tracking: 0 },
};
