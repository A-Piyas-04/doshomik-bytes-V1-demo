/**
 * THE ONE FILE FOR AREA AND BLOCK COLOURS. To try new colours for a learn area (or for Practice's
 * yellow blocks, or a paper's level dot), change them here: every chip, badge, hero, card band,
 * layered card, level dot and coloured post in the app reads them from this file, in both themes.
 * Nothing else holds an area colour.
 *
 * Each area has two looks, `light` and `dark`, each with:
 * - `solid`, `on`, `tint`, `ink`: the area as a mark. `solid` a fill and `on` the text on it, `tint`
 *   a badge's background (a pale solid in light; the solid itself in dark, since any lighter mix over
 *   black reads as see-through, owner 14 Dec 2026), `ink` the colour as text or a glyph on the page.
 * - `block`: the area as a coloured block (a page head, a card's heading band, a tile, a text post):
 *   - `face`  the block's fill
 *   - `edge`  its rim and ledge, a deep shade
 *   - `back`  the offset layer behind a layered card, the full colour
 *   - `ink`   coloured words and marks on the face (a kicker, a lesson number)
 *   - `text`  the words on the face
 *   - `soft`  secondary words on the face
 *   - `emboss` the hard shadow under a display title on the face
 *
 * Every value is opaque (owner, 14 Dec 2026: no washes, no glass). The block is the same solid
 * colour in both themes today; give `dark` its own values to make it differ. The layered card's
 * body and shape are at the end (`LAYER_CARD`).
 */
import type { SchemeName } from './tokens';

export interface ColorBlock {
  face: string;
  edge: string;
  back: string;
  ink: string;
  text: string;
  soft: string;
  emboss: string;
}

export interface AreaColor {
  solid: string;
  on: string;
  tint: string;
  ink: string;
  block: ColorBlock;
}

type Looks = Record<SchemeName, AreaColor>;
/** An area's light and dark looks, as written; its RD look is derived from the light one (`withRd`). */
type BaseLooks = Omit<Looks, 'rd'>;

// ---------- RD: every block derived from its light look, on parchment ----------

/** RD's page and its ink, the two colours every RD block is mixed toward or written in. */
const RD_PAPER = '#F7F4EE';
const RD_INK = '#0E1B2C';

/** `a` moved toward `b` by `t` (0 to 1), as an opaque hex: a quieter shade, never a see-through one. */
function mix(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

/**
 * RD keeps every area's hue, so the colours still mean what they mean (an area, a level), but
 * settles it onto parchment: the face and the offset layer a third of the way to the page, the deep
 * edge kept, words in RD's navy, a parchment emboss. The badge tint goes most of the way to paper.
 */
function rdBlock(block: ColorBlock): ColorBlock {
  return { ...block, face: mix(block.face, RD_PAPER, 0.3), back: mix(block.back, RD_PAPER, 0.25), text: RD_INK, emboss: RD_PAPER };
}

function withRd(looks: BaseLooks): Looks {
  const { light } = looks;
  return { ...looks, rd: { ...light, tint: mix(light.tint, RD_PAPER, 0.45), block: rdBlock(light.block) } };
}

// ---------- The five learn areas ----------

const ML_FUNDAMENTALS_BLOCK: ColorBlock = { face: '#7ACAB6', edge: '#116956', back: '#0E9F7A', ink: '#124E44', text: '#151820', soft: '#2B3F41', emboss: '#FFFFFF' };
const DEEP_LEARNING_BLOCK: ColorBlock = { face: '#AD9DFA', edge: '#4837A0', back: '#6A4CF5', ink: '#372D75', text: '#151820', soft: '#363550', emboss: '#FFFFFF' };
const COMPUTER_VISION_BLOCK: ColorBlock = { face: '#F7A29B', edge: '#983D39', back: '#F0564A', ink: '#6D3131', text: '#151820', soft: '#47363B', emboss: '#FFFFFF' };
const TRANSFORMERS_BLOCK: ColorBlock = { face: '#FACF7B', edge: '#9B6E16', back: '#F5A70F', ink: '#6F5119', text: '#151820', soft: '#474034', emboss: '#FFFFFF' };
const LLMS_BLOCK: ColorBlock = { face: '#8AB5F7', edge: '#22529D', back: '#2A78F0', ink: '#1D3E73', text: '#151820', soft: '#2F3B4F', emboss: '#FFFFFF' };

const BASE_AREAS: Record<string, BaseLooks> = {
  'ml-fundamentals': {
    light: { solid: '#0E9F7A', on: '#FFFFFF', tint: '#DDF4EC', ink: '#0B6E55', block: ML_FUNDAMENTALS_BLOCK },
    dark: { solid: '#18B88E', on: '#06231B', tint: '#18B88E', ink: '#5FD6B2', block: ML_FUNDAMENTALS_BLOCK },
  },
  'deep-learning': {
    light: { solid: '#6A4CF5', on: '#FFFFFF', tint: '#ECE8FF', ink: '#4A2FC9', block: DEEP_LEARNING_BLOCK },
    dark: { solid: '#7D63FF', on: '#FFFFFF', tint: '#7D63FF', ink: '#B3A3FF', block: DEEP_LEARNING_BLOCK },
  },
  'computer-vision': {
    light: { solid: '#F0564A', on: '#FFFFFF', tint: '#FFE6E2', ink: '#B9342A', block: COMPUTER_VISION_BLOCK },
    dark: { solid: '#FF6A5E', on: '#2A0805', tint: '#FF6A5E', ink: '#FF9E95', block: COMPUTER_VISION_BLOCK },
  },
  transformers: {
    light: { solid: '#F5A70F', on: '#1F1600', tint: '#FFF0CF', ink: '#8A5600', block: TRANSFORMERS_BLOCK },
    dark: { solid: '#F7B32B', on: '#1F1600', tint: '#F7B32B', ink: '#FFD27A', block: TRANSFORMERS_BLOCK },
  },
  llms: {
    light: { solid: '#2A78F0', on: '#FFFFFF', tint: '#E2EDFF', ink: '#1956BB', block: LLMS_BLOCK },
    dark: { solid: '#4A8CFF', on: '#FFFFFF', tint: '#4A8CFF', ink: '#9CC0FF', block: LLMS_BLOCK },
  },
};

// ---------- Areas added later (they cycle through these by slug) ----------

const EXTRA_PINK_BLOCK: ColorBlock = { face: '#EA98C1', edge: '#8B3262', back: '#D9448E', ink: '#632A4C', text: '#151820', soft: '#443443', emboss: '#FFFFFF' };
const EXTRA_BLUE_BLOCK: ColorBlock = { face: '#7BC1D6', edge: '#115F79', back: '#0F8FB5', ink: '#13485C', text: '#151820', soft: '#2B3D48', emboss: '#FFFFFF' };

const BASE_EXTRAS: BaseLooks[] = [
  {
    light: { solid: '#D9448E', on: '#FFFFFF', tint: '#FDE4F0', ink: '#A12A65', block: EXTRA_PINK_BLOCK },
    dark: { solid: '#EF5FA6', on: '#2A0517', tint: '#EF5FA6', ink: '#F7A3CC', block: EXTRA_PINK_BLOCK },
  },
  {
    light: { solid: '#0F8FB5', on: '#FFFFFF', tint: '#DDF2F9', ink: '#0A6683', block: EXTRA_BLUE_BLOCK },
    dark: { solid: '#27A9CF', on: '#03202A', tint: '#27A9CF', ink: '#86D3EA', block: EXTRA_BLUE_BLOCK },
  },
];

// ---------- No area (a post without a topic): quiet grey ----------

const NEUTRAL_BLOCK: ColorBlock = { face: '#F0F3F5', edge: '#91959A', back: '#E4E9EC', ink: '#686C72', text: '#151820', soft: '#45484F', emboss: '#FFFFFF' };

const NEUTRAL: Looks = {
  light: { solid: '#E4E9EC', on: '#15181E', tint: '#EEF2F4', ink: '#3A4048', block: NEUTRAL_BLOCK },
  dark: { solid: '#2F3336', on: '#F7F9F9', tint: '#16181C', ink: '#C9CCCF', block: NEUTRAL_BLOCK },
  // RD: plain parchment, the page's own elevated and border shades.
  rd: {
    solid: '#E8E2D4',
    on: RD_INK,
    tint: '#EFEADF',
    ink: '#2D3D55',
    block: { face: '#EFEADF', edge: '#A3967A', back: '#E8E2D4', ink: '#5C6677', text: RD_INK, soft: '#2D3D55', emboss: RD_PAPER },
  },
};

const AREAS: Record<string, Looks> = Object.fromEntries(Object.entries(BASE_AREAS).map(([slug, looks]) => [slug, withRd(looks)]));
const EXTRAS: Looks[] = BASE_EXTRAS.map(withRd);

// ---------- Blocks that are not an area ----------

/**
 * `practice`: Practice's yellow (an exam's card, a chapter quiz). `highlight`: XP's amber (an
 * evolution trail). The pages' own yellow and amber (Practice tile, buttons) stay in tokens.ts.
 */
export type ToneName = 'practice' | 'highlight';

export const TONE_BLOCKS: Record<ToneName, Record<SchemeName, ColorBlock>> = {
  practice: {
    light: { face: '#F8DFA5', edge: '#9A8043', back: '#F3C55B', ink: '#6E5D38', text: '#151820', soft: '#47443D', emboss: '#FFFFFF' },
    dark: { face: '#F8DFA5', edge: '#9A8043', back: '#F3C55B', ink: '#6E5D38', text: '#151820', soft: '#47443D', emboss: '#FFFFFF' },
    // RD: the ochre of RD's Practice, on parchment.
    rd: { face: '#EEDFBC', edge: '#8F7442', back: '#E3C78E', ink: '#6A5530', text: RD_INK, soft: '#3F3A30', emboss: RD_PAPER },
  },
  highlight: {
    light: { face: '#F4CB78', edge: '#956A13', back: '#EBA10A', ink: '#6B4F17', text: '#151820', soft: '#463F33', emboss: '#FFFFFF' },
    dark: { face: '#F4CB78', edge: '#956A13', back: '#EBA10A', ink: '#6B4F17', text: '#151820', soft: '#463F33', emboss: '#FFFFFF' },
    // RD: the brief's gold, oklch(0.70 0.10 80) = #BF9752, as the full layer; a pale gold face.
    rd: { face: '#E9D6AA', edge: '#86662A', back: '#BF9752', ink: '#664C18', text: RD_INK, soft: '#3F382B', emboss: RD_PAPER },
  },
};

// ---------- A paper's level, as a dot (Research's paper tiles) ----------

/**
 * Green beginner, yellow intermediate, red advanced (owner, 14 Dec 2026: "just a small dot, no
 * writing", then "less bright": muted, not traffic-light vivid). `fill` is the dot; `ring` its 1 dp
 * outline, a deeper shade so even the yellow holds on white.
 */
export type LevelName = 'beginner' | 'intermediate' | 'advanced';

export const LEVEL_DOTS: Record<LevelName, Record<SchemeName, { fill: string; ring: string }>> = {
  beginner: {
    light: { fill: '#6AAE80', ring: '#4A8A5F' },
    dark: { fill: '#5E9E73', ring: '#4E8762' },
    rd: { fill: '#6AAE80', ring: '#4A8A5F' },
  },
  intermediate: {
    light: { fill: '#DDBC5E', ring: '#AE8E36' },
    dark: { fill: '#C9AA55', ring: '#AD9045' },
    rd: { fill: '#DDBC5E', ring: '#AE8E36' },
  },
  advanced: {
    light: { fill: '#D27373', ring: '#AA5252' },
    dark: { fill: '#C06464', ring: '#A55252' },
    rd: { fill: '#D27373', ring: '#AA5252' },
  },
};

// ---------- A paper tile's aura (Research's paper tiles) ----------

/**
 * Every paper tile wears the same soft colour, whatever its area (owner, 14 Dec 2026: no green,
 * purple or red border per area; "a different subtle aura of colour to generalize them", the area
 * label says which area). Light: a solid ink `rim` and `ledge`, no glow (owner, 14 Dec 2026: the
 * raised edge "should be solid blackish", not the pale teal it was, which read green on the white
 * page). Dark: a warm beige rim and ledge, no glow (a glow on black reads neon).
 */
export const PAPER_TILE: Record<SchemeName, { rim: string; ledge: string; glow: string | null }> = {
  light: { rim: '#151820', ledge: '#151820', glow: null },
  // Dark: a muted warm beige (owner, 14 Dec 2026: the teal read green on black). Sand, not cream:
  // it only ever draws the rim and ledge on a black tile, never a surface.
  dark: { rim: '#3D372D', ledge: '#7A6B52', glow: null },
  // RD: a thin navy rim and ledge, as RD draws every deliberate border; the card's soft shadow
  // comes from the palette (`cardShadow`).
  rd: { rim: '#2D3D55', ledge: '#2D3D55', glow: null },
};

// ---------- The layered card (ui/LayerCard) ----------

/**
 * The layered card: a heading band in the block's `face`, rows on its `body`, a rim and ledge in
 * the block's `edge`, and the `back` layer offset behind it. Its body is the page's surface: white
 * in light, black in dark (owner, 14 Dec 2026: a white card on the black page "defeats the whole
 * idea of dark mode"). Sizes in dp.
 */
export const LAYER_CARD = {
  body: { light: '#FFFFFF', dark: '#0F0F0F', rd: '#EFEADF' } satisfies Record<SchemeName, string>,
  /** How far the back layer sits down and right. */
  back: 6,
  /** The rim around the face and the back layer. */
  rim: 2,
  /** The ledge under the face. */
  ledge: 5,
  /** The band's rule under its title. */
  bandRule: 2,
  radius: 12,
} as const;

// ---------- A field's roadmap (Research's Roadmaps) ----------

/**
 * A roadmap's colours, all from its area. Light (owner's references, 24 Dec 2026): a pale head on an
 * ink rim with the area's block colour behind it. Dark: the solid block, as every other card's head.
 */
export interface RoadmapPaint {
  /** The head's fill, the layer behind it (and behind the next paper), and their rim. */
  face: string;
  back: string;
  rim: string;
  /** The words on the head. */
  text: string;
  soft: string;
  /** The head's progress bar. */
  fill: string;
  track: string;
  /** Rail markers and the next paper's outline, and the check or number on a marker. */
  mark: string;
  onMark: string;
  /** "Next paper", on a card. */
  label: string;
  /** The selected topic chip. */
  chip: string;
  onChip: string;
}

export function roadmapPaint(slug: string | null | undefined, scheme: SchemeName): RoadmapPaint {
  const { solid, on, tint, ink, block } = areaColor(slug, scheme);
  const words = { text: block.text, soft: block.soft, label: ink };
  // RD reads like light (a pale head on an ink rim), with parchment where light has white.
  const paper = scheme === 'rd' ? LAYER_CARD.body.rd : '#FFFFFF';
  return scheme !== 'dark'
    ? { ...words, face: tint, back: block.face, rim: block.text, fill: block.edge, track: paper, mark: block.edge, onMark: scheme === 'rd' ? RD_PAPER : '#FFFFFF', chip: tint, onChip: ink }
    : { ...words, face: block.face, back: block.back, rim: block.edge, fill: block.back, track: LAYER_CARD.body.dark, mark: solid, onMark: on, chip: solid, onChip: on };
}

// ---------- Lookups ----------

function hash(text: string): number {
  let h = 0;
  for (const char of text) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h;
}

/** The colours of a learn area (by field slug) in a theme; neutral when there is no area. */
export function areaColor(slug: string | null | undefined, scheme: SchemeName): AreaColor {
  if (!slug) return NEUTRAL[scheme];
  return (AREAS[slug] ?? EXTRAS[hash(slug) % EXTRAS.length]!)[scheme];
}

/** A stable colour for a person (avatar fallbacks), drawn from the area colours. */
export function personColor(name: string, scheme: SchemeName): AreaColor {
  const all = Object.values(AREAS);
  return all[hash(name) % all.length]![scheme];
}

// ---------- Progress: the level card and the level collection (features/xp) ----------

/**
 * The achievement surfaces of Progress (26 Dec 2026). The level card is the banner's dark face
 * (tokens.ts) in a layered frame: `heroBack` is the full-colour layer offset behind it, XP's amber.
 * The collection's four states: earned and current tiles are the page's surface (white in light,
 * black in dark), the next level is the `highlight` tone block, and a locked tile is a flat grey
 * face with diagonal `lockedHatch` lines and a greyscale emblem (`lockedEmblem`), so "not earned"
 * reads from shape and texture, never from fading alone. Every value is opaque.
 */
export interface ProgressPaint {
  heroBack: string;
  lockedFace: string;
  lockedEdge: string;
  lockedHatch: string;
  /** A locked emblem: its fill, rim and glyph, and the padlock badge on it. */
  lockedEmblem: { fill: string; rim: string; mark: string; depth: string };
  lock: { face: string; edge: string; glyph: string };
}

export const PROGRESS_PAINT: Record<SchemeName, ProgressPaint> = {
  light: {
    heroBack: '#EBA10A',
    lockedFace: '#E9EEF1',
    lockedEdge: '#C9D2D8',
    lockedHatch: '#D6DEE3',
    lockedEmblem: { fill: '#F4F6F8', rim: '#9AA4AD', mark: '#7B858F', depth: '#B9C2C9' },
    lock: { face: '#46505A', edge: '#2A3038', glyph: '#FFFFFF' },
  },
  dark: {
    heroBack: '#EBA10A',
    lockedFace: '#161718',
    lockedEdge: '#2F3336',
    lockedHatch: '#232527',
    lockedEmblem: { fill: '#26282B', rim: '#5C6166', mark: '#868A8F', depth: '#3A3D41' },
    lock: { face: '#ABAFB3', edge: '#5C6166', glyph: '#000000' },
  },
  // RD: the gold layer behind the navy level card; locked tiles in the page's elevated parchment.
  rd: {
    heroBack: '#BF9752',
    lockedFace: '#E8E2D4',
    lockedEdge: '#D2C8AE',
    lockedHatch: '#DCD4C1',
    lockedEmblem: { fill: '#F2EEE5', rim: '#A0998A', mark: '#7C7668', depth: '#C9C1AE' },
    lock: { face: '#2D3D55', edge: '#0E1B2C', glyph: '#F7F4EE' },
  },
};
