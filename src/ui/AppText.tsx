import { Children, isValidElement, memo, type ReactNode } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { splitScripts } from '@/lib/script';
import { editorialItalic, fontFamily, serifItalic, type FontWeightName } from '@/theme/fonts';
import { useTheme } from '@/theme/theme';
import type { ColorToken } from '@/theme/tokens';
import { rdType, type, type TypeName } from '@/theme/typography';

export interface AppTextProps extends Omit<TextProps, 'children'> {
  variant?: TypeName;
  tone?: ColorToken;
  weight?: FontWeightName;
  italic?: boolean;
  align?: TextStyle['textAlign'];
  /**
   * RD's editorial emphasis: Newsreader italic in the accent blue, for the one line on a page that
   * carries the point (a paper's takeaway). Light and dark ignore it.
   */
  emphasis?: boolean;
  children?: ReactNode;
}

/** A bare figure ("1130", "40%", "1130 / 1400"; not "8 of 23"): RD sets these in mono. */
const FIGURE = /^[\d\s.,:/%+\u2212\u2013-]*\d[\d\s.,:/%+\u2212\u2013-]*$/;

/** Plain text content, or null when children include elements (nested Text). */
function plainText(children: ReactNode): string | null {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  const parts = Children.toArray(children);
  if (parts.length && parts.every((part) => typeof part === 'string' || typeof part === 'number')) return parts.join('');
  if (parts.some(isValidElement)) return null;
  return parts.length ? parts.join('') : '';
}

/**
 * The only text component. It picks the font per script: Bengali runs get Noto Sans Bengali and a
 * taller line height, Latin runs the variant's family (Inter, Source Serif or JetBrains Mono).
 * Mixed strings are split into nested runs so "Transformer-এর attention" renders both scripts
 * properly. Upper-casing and letter-spacing apply to Latin only; Bangla has no case.
 */
export const AppText = memo(function AppText({
  variant = 'body',
  tone = 'text',
  weight,
  italic,
  align,
  emphasis,
  style,
  children,
  maxFontSizeMultiplier = 2,
  ...rest
}: AppTextProps) {
  const { scheme, colors } = useTheme();
  // RD sets headings and titles in its own scale (Newsreader); the other themes never read it.
  const rd = scheme === 'rd';
  const v = (rd ? rdType : type)[variant];
  const w = weight ?? v.weight;
  const text = plainText(children);
  const emphasised = rd && emphasis;
  // RD's metrics, counts and XP read as data: a bare figure takes JetBrains Mono, whatever the variant.
  const figure = rd && text !== null && FIGURE.test(text);

  const latinFamily = emphasised
    ? editorialItalic
    : figure
      ? fontFamily('mono', w, 'latin')
      : italic && v.role === 'serif'
        ? serifItalic
        : italic && v.role === 'editorial'
          ? editorialItalic
          : fontFamily(v.role, w, 'latin');
  const base: TextStyle = { fontSize: v.size, color: emphasised ? colors.accent : colors[tone], textAlign: align };

  if (text === null) {
    // Nested elements (inline links, bold spans): the outer text sets Latin metrics.
    return (
      <Text {...rest} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[base, { fontFamily: latinFamily, lineHeight: v.line }, style]}>
        {children}
      </Text>
    );
  }

  const runs = splitScripts(text);
  const anyBengali = runs.some((run) => run.bengali);
  const allBengali = anyBengali && runs.every((run) => run.bengali);
  const latin = (value: string) => (v.upper ? value.toUpperCase() : value);
  const outer: TextStyle = {
    ...base,
    lineHeight: anyBengali ? v.bnLine : v.line,
    letterSpacing: anyBengali ? 0 : (v.tracking ?? 0),
    fontFamily: allBengali ? fontFamily(v.role, w, 'bengali') : latinFamily,
  };

  if (runs.length <= 1) {
    return (
      <Text {...rest} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[outer, style]}>
        {allBengali ? text : latin(text)}
      </Text>
    );
  }

  const bengaliFamily = fontFamily(v.role, w, 'bengali');
  return (
    <Text {...rest} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[outer, style]}>
      {runs.map((run, index) =>
        run.bengali ? (
          <Text key={index} style={{ fontFamily: bengaliFamily }}>
            {run.text}
          </Text>
        ) : (
          <Text key={index} style={{ fontFamily: latinFamily }}>
            {latin(run.text)}
          </Text>
        ),
      )}
    </Text>
  );
});
