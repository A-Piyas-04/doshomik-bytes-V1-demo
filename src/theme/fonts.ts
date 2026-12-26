import { Galada_400Regular } from '@expo-google-fonts/galada/400Regular';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium';
import { Newsreader_500Medium_Italic } from '@expo-google-fonts/newsreader/500Medium_Italic';
import { Newsreader_600SemiBold } from '@expo-google-fonts/newsreader/600SemiBold';
import { NotoSansBengali_400Regular } from '@expo-google-fonts/noto-sans-bengali/400Regular';
import { NotoSansBengali_500Medium } from '@expo-google-fonts/noto-sans-bengali/500Medium';
import { NotoSansBengali_600SemiBold } from '@expo-google-fonts/noto-sans-bengali/600SemiBold';
import { NotoSansBengali_700Bold } from '@expo-google-fonts/noto-sans-bengali/700Bold';
import { SourceSerif4_400Regular } from '@expo-google-fonts/source-serif-4/400Regular';
import { SourceSerif4_400Regular_Italic } from '@expo-google-fonts/source-serif-4/400Regular_Italic';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4/600SemiBold';
import { Unbounded_700Bold } from '@expo-google-fonts/unbounded/700Bold';
import { loadAsync } from 'expo-font';

/**
 * Fonts are loaded with useFonts on every platform so the family names are identical on Android,
 * iOS and web (the config plugin names them differently per platform). Each weight is its own
 * family: never combine these names with `fontWeight` (Android ignores or fakes it).
 *
 *   sans   Inter: interface text
 *   bangla Noto Sans Bengali: every Bengali run, UI or content
 *   serif  Source Serif 4: paper titles and paper-card reading text (it has no Bengali glyphs,
 *          so Bengali runs inside serif text fall back to the Bangla sans)
 *   mono   JetBrains Mono: metadata labels, step numbers, counts, code
 *   display Unbounded Bold (Galada for Bengali): the paper brief's section headings only
 *          (owner, 13 Dec 2026: an artistic heading font, not a bigger body font)
 */
export const fontAssets = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  NotoSansBengali_400Regular,
  NotoSansBengali_500Medium,
  NotoSansBengali_600SemiBold,
  NotoSansBengali_700Bold,
  SourceSerif4_400Regular,
  SourceSerif4_400Regular_Italic,
  SourceSerif4_600SemiBold,
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  Unbounded_700Bold,
  Galada_400Regular,
};

export type FontWeightName = 'regular' | 'medium' | 'semibold' | 'bold';
/** `editorial` is RD's heading face (Newsreader); the other themes never ask for it. */
export type FontRole = 'sans' | 'serif' | 'mono' | 'editorial';

const latin: Record<FontRole, Record<FontWeightName, string>> = {
  sans: { regular: 'Inter_400Regular', medium: 'Inter_500Medium', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold' },
  serif: { regular: 'SourceSerif4_400Regular', medium: 'SourceSerif4_600SemiBold', semibold: 'SourceSerif4_600SemiBold', bold: 'SourceSerif4_600SemiBold' },
  mono: { regular: 'JetBrainsMono_400Regular', medium: 'JetBrainsMono_500Medium', semibold: 'JetBrainsMono_500Medium', bold: 'JetBrainsMono_500Medium' },
  editorial: { regular: 'Newsreader_500Medium', medium: 'Newsreader_500Medium', semibold: 'Newsreader_600SemiBold', bold: 'Newsreader_600SemiBold' },
};

const bangla: Record<FontWeightName, string> = {
  regular: 'NotoSansBengali_400Regular',
  medium: 'NotoSansBengali_500Medium',
  semibold: 'NotoSansBengali_600SemiBold',
  bold: 'NotoSansBengali_700Bold',
};

export const serifItalic = 'SourceSerif4_400Regular_Italic';
/** RD's emphasis: Newsreader italic (in the accent blue, set by AppText). */
export const editorialItalic = 'Newsreader_500Medium_Italic';

/**
 * RD's fonts, loaded only when RD is chosen (never for light or dark): Newsreader for headings,
 * paper and course titles, and its italic for emphasis. Inter and JetBrains Mono are already loaded.
 * Bengali runs in these roles keep Noto Sans Bengali, as in every theme.
 */
export const rdFontAssets = { Newsreader_500Medium, Newsreader_500Medium_Italic, Newsreader_600SemiBold };

let rdFonts: Promise<void> | null = null;

/** Loads RD's fonts once; resolves even if they fail (the system serif stands in). */
export function loadRdFonts(): Promise<void> {
  rdFonts ??= loadAsync(rdFontAssets).catch(() => undefined);
  return rdFonts;
}

export function fontFamily(role: FontRole, weight: FontWeightName, script: 'latin' | 'bengali'): string {
  return script === 'bengali' ? bangla[weight] : latin[role][weight];
}

/**
 * The paper brief's heading face: Unbounded for Latin runs, Galada (a Bangla display face) for
 * Bengali. In RD, `editorial` swaps the Latin face for Newsreader, the theme's one heading face.
 */
export function displayFamily(script: 'latin' | 'bengali', editorial = false): string {
  if (script === 'bengali') return 'Galada_400Regular';
  return editorial ? 'Newsreader_600SemiBold' : 'Unbounded_700Bold';
}
