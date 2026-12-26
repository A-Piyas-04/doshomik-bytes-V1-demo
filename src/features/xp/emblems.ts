import { brandColors } from '@/theme/tokens';
import {
  Binoculars,
  BookOpen,
  FlagBanner,
  Flame,
  Hammer,
  Lighthouse,
  Lightbulb,
  Plant,
  PuzzlePiece,
  Signpost,
  Spiral,
  StarFour,
  Sun,
  Tree,
  type IconComponent,
} from '@/ui/icons';

/**
 * Alias emblems: the picture of an alias. The shape and its material show the tier (how far up the
 * ladder the alias sits); the glyph is the alias itself. Level slugs never change (staff can rename
 * a title, not its slug), so the art is keyed by slug on the device and needs no column in the
 * database. Aliases granted by the team (no level) share the team medallion.
 *
 * The glyphs avoid the area icons (Brain, Eye, Lightning, ChartLineUp, ChatsCircle, Compass) and
 * the streak's Fire, so an emblem never reads as a topic, and glyphs whose filled form is a box
 * (QuestionMark). The set runs from a sprout to a tree to the sun.
 */

export type EmblemTier = 1 | 2 | 3 | 4;
export type EmblemShape = 'hexagon' | 'shield' | 'rosette' | 'seal' | 'medallion';

export type EmblemSpec = { kind: 'level'; tier: EmblemTier; glyph: IconComponent } | { kind: 'team' };

const LEVEL_GLYPH: Record<string, { level: number; glyph: IconComponent }> = {
  newcomer: { level: 0, glyph: Plant },
  curious: { level: 1, glyph: Lightbulb },
  learner: { level: 2, glyph: BookOpen },
  explorer: { level: 3, glyph: Binoculars },
  'problem-solver': { level: 4, glyph: PuzzlePiece },
  builder: { level: 5, glyph: Hammer },
  pathfinder: { level: 6, glyph: Signpost },
  'deep-thinker': { level: 7, glyph: Spiral },
  trailblazer: { level: 8, glyph: Flame },
  sage: { level: 9, glyph: Tree },
  visionary: { level: 10, glyph: Lighthouse },
  pioneer: { level: 11, glyph: FlagBanner },
  luminary: { level: 12, glyph: Sun },
};

/** Levels 0–3, 4–6, 7–9, then 10 and up. */
export const tierFor = (level: number): EmblemTier => (level >= 10 ? 4 : level >= 7 ? 3 : level >= 4 ? 2 : 1);

export const TIER_SHAPE: Record<EmblemTier, EmblemShape> = { 1: 'hexagon', 2: 'shield', 3: 'rosette', 4: 'seal' };

/**
 * The emblem for an alias. A slug the app doesn't know yet (a level added after this build) gets a
 * star on its level's tier when the level is known; anything else is a team alias.
 */
export function resolveEmblem(slug: string | null | undefined, level?: number | null): EmblemSpec {
  const known = slug ? LEVEL_GLYPH[slug] : undefined;
  if (known) return { kind: 'level', tier: tierFor(known.level), glyph: known.glyph };
  if (level != null) return { kind: 'level', tier: tierFor(level), glyph: StarFour };
  return { kind: 'team' };
}

/** Whether the app knows this slug's art without looking up its level. */
export const isKnownSlug = (slug: string | null | undefined): boolean => !!slug && slug in LEVEL_GLYPH;

/**
 * The materials, from the palette only, light to rich: snow, bright teal, deep teal with gold, ink
 * with gold. The team medallion is gold with deep-teal ribbons. The same on both themes: an emblem is a
 * picture, and each one carries its own rim so it holds on the near-white page and on the ink.
 */
export interface EmblemPaint {
  fill: string;
  rim: string;
  /** The fine inset line (larger sizes only), drawn at `lineOpacity`. */
  line: string;
  lineOpacity: number;
  mark: string;
  /** The glyph's inner wash at 40 dp and up (duotone). None: the glyph stays line art. */
  wash?: { color: string; opacity: number };
  ribbon?: string;
  /** The emblem's side when it stands in depth (Progress): a deeper shade of its rim. */
  depth: string;
}

const { ink, snow, mint, teal, deepTeal, amber } = brandColors;
/** The sides of an emblem in depth: the deeper teal of the primary button's ledge, the XP block's amber edge. */
const TEAL_SIDE = '#075E6B';
const AMBER_SIDE = '#956A13';

export const EMBLEM_PAINT: Record<EmblemTier | 'team', EmblemPaint> = {
  // Each wash is a palette colour that stays clean on its fill; a gold wash on the dark tiers
  // turns olive or brown, so tier 3 darkens with ink and tier 4 keeps pure gold line art.
  1: { fill: snow, rim: teal, line: teal, lineOpacity: 0.35, mark: teal, wash: { color: mint, opacity: 0.45 }, depth: TEAL_SIDE },
  2: { fill: mint, rim: teal, line: snow, lineOpacity: 0.7, mark: ink, wash: { color: snow, opacity: 0.55 }, depth: TEAL_SIDE },
  3: { fill: deepTeal, rim: amber, line: amber, lineOpacity: 0.55, mark: amber, wash: { color: ink, opacity: 0.35 }, depth: AMBER_SIDE },
  4: { fill: ink, rim: amber, line: amber, lineOpacity: 0.55, mark: amber, depth: AMBER_SIDE },
  team: { fill: amber, rim: amber, line: ink, lineOpacity: 0.3, mark: ink, ribbon: deepTeal, depth: AMBER_SIDE },
};
