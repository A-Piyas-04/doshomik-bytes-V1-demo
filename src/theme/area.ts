import { usePageScheme, useTheme } from './theme';
import { areaColor, LEVEL_DOTS, PAPER_TILE, personColor, roadmapPaint, TONE_BLOCKS, type AreaColor, type ColorBlock, type LevelName, type RoadmapPaint, type ToneName } from './areaColors';

export type { AreaColor, ColorBlock, LevelName, ToneName } from './areaColors';

/**
 * Hooks over areaColors.ts, the one file that holds every area and block colour: they pick the
 * current theme's look. A coloured block's colours are `useAreaBlock(slug)` (or `.block` of an area
 * read outside any scope).
 */

/** The colour of a learn area, in the current theme. */
export function useArea(slug: string | null | undefined): AreaColor {
  const { scheme } = useTheme();
  return areaColor(slug, scheme);
}

/** A colour lookup for many areas at once (lists). */
export function useAreaPalette(): (slug: string | null | undefined) => AreaColor {
  const { scheme } = useTheme();
  return (slug) => areaColor(slug, scheme);
}

/**
 * An area's coloured block in the app's theme. It reads the app's own scheme, so it is right even
 * inside a BlockScope or PageScope (a block's colours never follow a scope).
 */
export function useAreaBlock(slug: string | null | undefined): ColorBlock {
  return areaColor(slug, usePageScheme()).block;
}

/** The colours of a field's roadmap, in the app's theme. */
export function useRoadmapPaint(slug: string | null | undefined): RoadmapPaint {
  return roadmapPaint(slug, usePageScheme());
}

/** A block that is not an area's: Practice's yellow (an exam's card) or XP's amber. */
export function useToneBlock(tone: ToneName): ColorBlock {
  return TONE_BLOCKS[tone][usePageScheme()];
}

/** A paper's level dot (green beginner, yellow intermediate, red advanced), in the app's theme. */
export function useLevelDot(level: LevelName): { fill: string; ring: string } {
  return LEVEL_DOTS[level][usePageScheme()];
}

/** The one edge every paper tile wears (rim, ledge, optional glow), in the app's theme. */
export function usePaperTileAura(): { rim: string; ledge: string; glow: string | null } {
  return PAPER_TILE[usePageScheme()];
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Black or white, whichever reads better on `color` (a solid badge in the dark theme). */
export function readableOn(color: string): string {
  if (!HEX.test(color)) return '#000000';
  const lum = (i: number) => {
    const c = parseInt(color.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * lum(0) + 0.7152 * lum(1) + 0.0722 * lum(2);
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#000000' : '#FFFFFF';
}

/**
 * The background of a text post (feed blocks, grid tiles): its area's block face, the block's ink
 * for its glyph and its text for the words. A post with no topic keeps the neutral solid (light grey
 * in the light theme, charcoal in dark).
 */
export function useTextPostPaint(slug: string | null | undefined): { bg: string; fg: string; text: string } {
  const area = useArea(slug);
  if (!slug) return { bg: area.solid, fg: area.on, text: area.on };
  return { bg: area.block.face, fg: area.block.ink, text: area.block.text };
}

export function usePersonColor(name: string): AreaColor {
  const { scheme } = useTheme();
  return personColor(name, scheme);
}
