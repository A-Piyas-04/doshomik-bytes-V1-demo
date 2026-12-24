/**
 * Design tokens. Every colour, size and radius in the app comes from here; components never use
 * literals.
 *
 * Colour theme (owner, 5 Dec 2026: "white, a teal bluish colour and a yellow"): ink #151820,
 * teal-blue #0B7A8C, bright teal #2BB3C0, deep teal #0F4C5C, amber #EBA10A, Practice yellow #F3C55B,
 * snow #F0F4F6. It replaces the 30 Nov cream palette, whose beige page, tan borders and dusty teal
 * read dull. Light-first: a cool near-white page, pure white surfaces, ink text, teal-blue for
 * actions and progress, amber for XP and reward, yellow for Practice. Nothing is beige: borders,
 * tracks and text on ink are cool greys and white. The dark theme (14 Dec 2026) is pure black with
 * near-white text, neutral greys and the bright teal, like X's "Lights out"; the ink stays a light-
 * theme and logo colour only. Red stays only for errors, likes and wrong answers; the learn areas keep
 * their own colours, in their own file (areaColors.ts).
 */

export type SchemeName = 'dark' | 'light';

export interface Palette {
  /** Page background (between cards and rows). */
  bg: string;
  /** Cards, rows, inputs, sheets: the white layer on the near-white page. */
  surface: string;
  /** Pressed states, skeleton blocks, the language switch track. */
  elevated: string;
  border: string;
  /** Hairlines between list rows. */
  divider: string;
  /**
   * The ledge: the 3 dp bottom edge of a raised sheet (`Raised`), the edge under each feed post and
   * under a white block on the page. A clear cool grey, so sections separate on the near-white page
   * without shadows (owner, 5 Dec 2026).
   */
  edge: string;
  /**
   * Every header's band (owner, 24 Dec 2026: the header must stand apart from the page). Solid
   * silver in light, a solid grey on the black page in dark, with no border. Neutral on purpose:
   * green, purple, red, amber, blue and yellow each already mean something. Used through
   * `headerBand` (ui/ScreenHeader.tsx). A header with its own colour (a paper's area) keeps that.
   */
  header: string;
  /** The empty part of a progress bar on the header. */
  headerTrack: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  /** Deep teal: primary actions, links, filled bookmarks, progress, the reading dots. */
  accent: string;
  /** Text and icons on an accent fill. */
  onAccent: string;
  /** The ledge under an accent fill (the primary button): a deeper teal. */
  accentEdge: string;
  /** Pale teal wash behind accent tags ("#MLBasics", "Read") and selected rows. */
  accentWash: string;
  /** Amber, the second accent: XP and reward, "New"/"Trending" badges, highlight text on ink. */
  highlight: string;
  highlightWash: string;
  highlightText: string;
  /** Ink blocks: the selected chip, the "Up next" banner. */
  inverse: string;
  onInverse: string;
  /**
   * A raised ink control (Practice's Start on the yellow band): a lifted slate face over a
   * near-black ledge, the same in both themes, since a ledge darker than plain ink can't be seen.
   */
  inkFace: string;
  inkEdge: string;
  /** The "Up next" banner: ink on the light page, a raised block on the dark one. */
  banner: string;
  onBanner: string;
  /** The empty part of a bar on the banner: white, faint. */
  bannerTrack: string;
  /** A light teal label on the banner ("Continue learning"), AA on it in both themes. */
  bannerAccent: string;
  /**
   * A raised banner tile (Learn's Continue tile): `bannerFace` is a lifted slate face and
   * `bannerEdge` the near-black ledge under it. A ledge darker than plain ink can't be seen, so the
   * face lifts instead (owner, 5 Dec 2026).
   */
  bannerFace: string;
  bannerEdge: string;
  /**
   * Practice's yellow (the owner's Learn tile design, 5 Dec 2026): the Practice tile, the Practice
   * page's lead block, and the actions that start practice or an exam. `onPractice` is the ink on
   * it, `practiceDeep` the deeper yellow of a mark on it (the tile's glyph square, the bar on the
   * Continue tile), `practiceWash` a pale yellow behind practice states on white, and
   * `practiceText` yellow-family text on surfaces.
   */
  practice: string;
  onPractice: string;
  practiceDeep: string;
  practiceWash: string;
  practiceText: string;
  /** The ledge under a yellow block (the Practice tile): a deeper yellow. */
  practiceEdge: string;
  /**
   * The paper brief's one colour (owner, 13 Dec 2026: "low opacity, less contrast, low saturation
   * yellow" for every card, varied by strength only). `briefFace` the card, `briefBand` its heading
   * band, `briefDeep` the research-questions panel and the quiet bars, `briefWell` a sunken figure
   * panel, `briefRim` the card's rim and ledge, `briefBack` the offset layer behind each card,
   * `briefShadow` the one soft shadow under it, `briefEmboss` the extruded shadow of a heading.
   */
  briefFace: string;
  briefBand: string;
  briefDeep: string;
  briefWell: string;
  briefRim: string;
  briefBack: string;
  briefShadow: string;
  briefEmboss: string;
  like: string;
  danger: string;
  warning: string;
  success: string;
  /** Unread notification dot (coral). */
  alert: string;
  scrim: string;
}

const brand = {
  ink: '#151820',
  /** The cool near-white of the light page and of text on ink. */
  snow: '#F0F4F6',
  /** The bright teal: the accent on ink (dark theme), confetti, emblem fills. */
  mint: '#2BB3C0',
  /** Teal-blue: actions, links, progress and done in the light theme. */
  teal: '#0B7A8C',
  /** Deep teal: the dark theme's banner, emblem rims. */
  deepTeal: '#0F4C5C',
  /** XP and reward. */
  amber: '#EBA10A',
};

export const palettes: Record<SchemeName, Palette> = {
  light: {
    bg: brand.snow,
    surface: '#FFFFFF',
    elevated: '#E9EFF1',
    border: '#D5DDE1',
    divider: '#E4EAED',
    edge: '#BFCAD1',
    // Silver. Ink on it is 11.9:1, textSecondary 5.5:1. Amber and teal text fall under 4:1: use ink.
    header: '#CDD4DA',
    headerTrack: '#FFFFFF',
    text: brand.ink,
    // 7.4:1 on the page.
    textSecondary: '#46505A',
    // 5.4:1 on the surface, 4.8:1 on the page: metadata stays AA even at caption size.
    textTertiary: '#626C76',
    // 5.0:1 on white, 4.5:1 on the page.
    accent: brand.teal,
    onAccent: '#FFFFFF',
    // 1.5:1 against the teal face, like the other ledges.
    accentEdge: '#075E6B',
    accentWash: '#DDF1F3',
    highlight: brand.amber,
    highlightWash: '#FFF3D6',
    // 5.9:1 on white, 5.4:1 on the wash.
    highlightText: '#8A5A00',
    inverse: brand.ink,
    onInverse: '#FFFFFF',
    inkFace: '#262D3A',
    inkEdge: '#07090D',
    banner: brand.ink,
    onBanner: '#FFFFFF',
    bannerTrack: 'rgba(255, 255, 255, 0.2)',
    // 10:1 on the ink banner.
    bannerAccent: '#5FD3DD',
    // 7.8:1 for the teal label, 14:1 for white text.
    bannerFace: '#262D3A',
    bannerEdge: '#07090D',
    // A softer yellow than the first #F6B829 (owner, 5 Dec 2026: "reduce the contrast a bit");
    // ink on it is 10.9:1.
    practice: '#F3C55B',
    onPractice: brand.ink,
    practiceDeep: '#E8B44A',
    practiceEdge: '#D9A23A',
    practiceWash: '#FFF6DA',
    practiceText: '#8A5A00',
    // A clear pale yellow, not cream: ink on it is 15.9:1, textSecondary 7.4:1.
    briefFace: '#FFF3C4',
    briefBand: '#F7D36E',
    briefDeep: '#F3C55B',
    briefWell: '#FFFAE3',
    briefRim: brand.ink,
    briefBack: '#E8B44A',
    briefShadow: 'rgba(21, 24, 32, 0.22)',
    briefEmboss: '#FFFFFF',
    like: '#E5484D',
    danger: '#D33A40',
    warning: '#8A5A00',
    success: brand.teal,
    alert: '#EF5350',
    // Light enough that the screen under a sheet stays readable as context.
    scrim: 'rgba(21, 24, 32, 0.34)',
  },
  // Pure black, like X's "Lights out" and Instagram's dark mode (owner, 14 Dec 2026: the old ink
  // page and slate cards "read navy"; the dark mode should be solid black with white text that
  // stands out). Every grey is neutral or X's barely-cool grey; nothing in the dark theme is navy.
  // Cards and sheets sit a hair above the page and separate by hairlines and the grey ledge.
  dark: {
    bg: '#000000',
    surface: '#0F0F0F',
    elevated: '#1F1F1F',
    border: '#2F3336',
    divider: '#202327',
    edge: '#3A3D41',
    // Neutral, like every grey here; textSecondary on it is 6.7:1.
    header: '#26282B',
    headerTrack: '#4A4E53',
    // 19.8:1 on the page, 18:1 on the surface.
    text: '#F7F9F9',
    // 9.5:1 on the page, 8.6:1 on the surface.
    textSecondary: '#ABAFB3',
    // 6.0:1 on the page, 5.5:1 on the surface, 4.7:1 on elevated.
    textTertiary: '#868A8F',
    // 7.6:1 on the surface; black on it is 8.3:1.
    accent: brand.mint,
    onAccent: '#000000',
    accentEdge: '#178692',
    // Solid, never see-through (owner, 14 Dec 2026: low-opacity colour on black reads as neon
    // glassmorphism). In dark a selected or unread row is the neutral elevated grey; its mark
    // (a check, a filled icon) carries the colour. Badges on a wash use the solid colour (Bits.Tag).
    accentWash: '#1F1F1F',
    highlight: '#F0B23A',
    highlightWash: '#1F1F1F',
    highlightText: '#F5C96B',
    inverse: '#F7F9F9',
    onInverse: '#000000',
    // A neutral charcoal face (the light theme's slate read navy on black), black ledge.
    inkFace: '#26282B',
    inkEdge: '#000000',
    banner: brand.deepTeal,
    // 8.9:1 on the deep teal banner.
    onBanner: '#F7F9F9',
    bannerTrack: 'rgba(255, 255, 255, 0.22)',
    // 6.0:1 on the deep teal banner.
    bannerAccent: '#7FDCE4',
    bannerFace: brand.deepTeal,
    bannerEdge: '#062A33',
    // A touch softer than in light, so the block doesn't glare on the ink page.
    practice: '#E2B45A',
    onPractice: '#000000',
    practiceDeep: '#CFA048',
    practiceEdge: '#A87F30',
    practiceWash: '#1F1F1F',
    practiceText: '#F5C96B',
    // Solid, never see-through (owner, 13 Dec 2026: low-opacity yellow over the ink "just not
    // working"): a white card with a solid yellow rim and band, ink text inside (briefInsideDark).
    // Ink on the face is 17.6:1, ink on the band 9.2:1.
    briefFace: '#FFFFFF',
    briefBand: '#E2B45A',
    briefDeep: '#F3C55B',
    briefWell: '#FFF8E1',
    briefRim: '#E2B45A',
    briefBack: '#A87F30',
    briefShadow: 'rgba(0, 0, 0, 0.55)',
    briefEmboss: '#FFFFFF',
    like: '#F2545B',
    danger: '#EF5A5F',
    warning: '#F5C96B',
    success: brand.mint,
    alert: '#F2545B',
    scrim: 'rgba(0, 0, 0, 0.6)',
  },
};

/**
 * Inside a paper brief's card in the dark theme: the light palette (ink text, light rules and
 * charts) on a solid white face and well, with the dark theme's yellow band. The card's own rim,
 * ledge and back layer stay in the dark palette's solid yellows (`Slab`, brief/parts.tsx).
 */
export const briefInsideDark: Palette = {
  ...palettes.light,
  briefFace: palettes.dark.briefFace,
  briefBand: palettes.dark.briefBand,
  briefWell: palettes.dark.briefWell,
};

/** The colours of the logo itself, for the loading screen and splash. */
export const brandColors = brand;

/** 4 dp grid. Nothing uses an off-scale value. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, x3: 32, x4: 40, x5: 48 } as const;

/** Small radii on purpose: blocks 12, buttons and chips 8, badges 4. No pills; only avatars are circles. */
export const radius = { xs: 4, sm: 8, md: 12, lg: 14, sheet: 18, full: 999 } as const;

export const hairline = 1;

/** Touch targets are at least this, even when the glyph is 20 dp. */
export const minTouch = 44;

export const layout = {
  screenPadding: 16,
  headerHeight: 52,
  tabBarHeight: 58,
  /** The offline strip above the tab bar (toasts sit above it while it shows). */
  offlineStripHeight: 30,
  /** Readable measure for long text (paper summaries, lessons). */
  maxTextWidth: 640,
} as const;

/** Motion durations (ms). Springs only for the like pop, sheet drag and the level-up emblem. */
export const motion = { tap: 150, state: 200, screen: 260, loader: 220 } as const;
