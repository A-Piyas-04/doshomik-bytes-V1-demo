import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { usePrefs } from '@/lib/prefs';
import { palettes, type Palette, type SchemeName } from './tokens';

interface Theme {
  scheme: SchemeName;
  colors: Palette;
}

const ThemeContext = createContext<Theme>({ scheme: 'dark', colors: palettes.dark });
/** The app's own theme, which no scope below changes (PageScope reads it). */
const RootThemeContext = createContext<Theme>({ scheme: 'dark', colors: palettes.dark });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = usePrefs((s) => s.theme);
  const system = useColorScheme();
  const scheme: SchemeName = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const value = useMemo(() => ({ scheme, colors: palettes[scheme] }), [scheme]);
  return (
    <RootThemeContext.Provider value={value}>
      <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
    </RootThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
export const useColors = () => useContext(ThemeContext).colors;
/** The app's own palette, whatever scope this sits in (a page-coloured mark on a coloured face). */
export const usePageColors = () => useContext(RootThemeContext).colors;
/** The app's own scheme, whatever scope this sits in (a block's colours follow the app's theme). */
export const usePageScheme = () => useContext(RootThemeContext).scheme;

/**
 * A subtree drawn in another palette: a paper brief's white card keeps ink text in the dark theme.
 * Everything inside (text, rows, avatars) reads this palette and scheme.
 */
export function ThemeScope({ scheme, colors, children }: { scheme: SchemeName; colors: Palette; children: ReactNode }) {
  const value = useMemo(() => ({ scheme, colors }), [scheme, colors]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Words drawn straight on a coloured face (areaColors.ts blocks): a hero, a card's heading band, a tile. The
 * face is the same solid colour in both themes, so in the dark theme what is written on it takes the
 * light palette's ink (owner, 14 Dec 2026: nothing coloured dims into "glass" on black). Only the
 * face: a card's body, and any white tile, pill or chip on the face, stays in the page's own theme
 * (black in dark, PageScope), since a white block on the black page defeats dark mode (owner, 14 Dec
 * 2026). In the light theme it changes nothing. Hooks read the scope only below it: put the face's
 * own body in a child component.
 */
export function BlockScope({ children }: { children: ReactNode }) {
  const { scheme } = useTheme();
  if (scheme === 'light') return <>{children}</>;
  return (
    <ThemeScope scheme="light" colors={palettes.light}>
      {children}
    </ThemeScope>
  );
}

/**
 * Back to the app's own theme inside a BlockScope: a tile, pill or chip that sits on a coloured face
 * is a surface of the page, so in dark it is black with white words, not white.
 */
export function PageScope({ children }: { children: ReactNode }) {
  const root = useContext(RootThemeContext);
  const current = useTheme();
  if (current.scheme === root.scheme && current.colors === root.colors) return <>{children}</>;
  return (
    <ThemeScope scheme={root.scheme} colors={root.colors}>
      {children}
    </ThemeScope>
  );
}
