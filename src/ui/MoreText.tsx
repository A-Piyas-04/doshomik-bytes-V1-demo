import { useMemo, useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { useT } from '@/i18n';
import { AppText } from './AppText';
import { SmoothHeight } from './Reveal';
import { Tap } from './Tap';

interface MoreTextProps {
  text: string;
  /** A bold lead-in on the same line, such as the username before a feed caption. */
  lead?: string;
  expanded: boolean;
  onToggle: () => void;
  /** Colour and shadow of the words (white on video, the theme's text elsewhere). */
  textStyle?: StyleProp<TextStyle>;
  /** The "more" label: quieter than the text, but always readable. */
  moreStyle?: StyleProp<TextStyle>;
}

/**
 * Text cut to two lines that ends in an inline "… more", never a lone "…" on a line of its own.
 * On the phone an invisible full-length copy reports where its lines break (`onTextLayout`), so
 * "more" lands at the end of the second line. The web build has no line events and estimates the
 * breaks from the width. A tap toggles; when the text fits, it is plain text.
 */
export function MoreText({ text, lead, expanded, onToggle, textStyle, moreStyle }: MoreTextProps) {
  const t = useT();
  const more = t('common.more');
  const full = lead ? `${lead} ${text}` : text;
  const [measured, setMeasured] = useState<string[] | null>(null);
  const [width, setWidth] = useState(0);
  const lines = useMemo(() => (Platform.OS === 'web' ? (width > 0 ? estimateLines(full, width) : null) : measured), [full, width, measured]);
  const clipped = useMemo(() => (lines && lines.length > 2 ? clip(lines, [...more].length) : null), [lines, more]);
  const long = lines === null || clipped !== null;

  const body = (value: string) =>
    lead && value.startsWith(`${lead} `) ? (
      <>
        <AppText variant="bodyStrong" weight="semibold" style={textStyle}>{`${lead} `}</AppText>
        <AppText variant="body" style={textStyle}>
          {value.slice(lead.length + 1)}
        </AppText>
      </>
    ) : (
      <AppText variant="body" style={textStyle}>
        {value}
      </AppText>
    );

  return (
    <View onLayout={Platform.OS === 'web' ? (e) => setWidth(e.nativeEvent.layout.width) : undefined}>
      {Platform.OS === 'web' ? null : (
        <AppText
          variant="body"
          style={[styles.measure, textStyle]}
          onTextLayout={(e) => setMeasured(e.nativeEvent.lines.map((line) => line.text))}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {body(full)}
        </AppText>
      )}
      <Tap feedback="none" onPress={long ? onToggle : undefined} disabled={!long} accessibilityRole={long ? 'button' : 'text'} accessibilityLabel={full}>
        {/* Opening and closing glide to the new height instead of jumping. */}
        <SmoothHeight>
        {expanded ? (
          <AppText variant="body" style={textStyle}>
            {body(full)}
          </AppText>
        ) : clipped !== null ? (
          <AppText variant="body" numberOfLines={2} style={textStyle}>
            {body(clipped)}
            <AppText variant="body" style={textStyle}>
              {'… '}
            </AppText>
            <AppText variant="body" weight="semibold" style={[textStyle, moreStyle]}>
              {more}
            </AppText>
          </AppText>
        ) : (
          <AppText variant="body" numberOfLines={2} style={textStyle}>
            {body(full)}
          </AppText>
        )}
        </SmoothHeight>
      </Tap>
    </View>
  );
}

/**
 * The first two lines, the last of them shortened to leave room for "… more". When the second
 * line is blank (a title, then a paragraph break), "… more" follows the first line instead. Line
 * width is estimated from the longest line, in characters.
 */
function clip(lines: string[], moreLength: number): string {
  const perLine = Math.max(...lines.map((line) => [...line.replace(/\s+$/, '')].length));
  const room = Math.max(0, perLine - (moreLength + 5));
  const first = lines[0] ?? '';
  const second = (lines[1] ?? '').replace(/\s+$/, '');
  return second ? `${first}${fit(second, room)}` : fit(first.replace(/\s+$/, ''), room);
}

/** A line cut to `room` characters, on a word boundary when one is close. */
function fit(line: string, room: number): string {
  const chars = [...line];
  if (chars.length <= room) return line;
  let cut = chars.slice(0, room).join('');
  const wordEnd = cut.lastIndexOf(' ');
  if (wordEnd > 0 && wordEnd > cut.length - 12) cut = cut.slice(0, wordEnd);
  return cut.replace(/\s+$/, '');
}

/** Average width of a 14 dp Inter glyph, on the wide side so an estimated "… more" still fits. */
const WEB_GLYPH = 7.6;

/** Web only: wraps text by words at an estimated line length, in the shape onTextLayout reports. */
function estimateLines(text: string, width: number): string[] {
  const perLine = Math.max(8, Math.floor(width / WEB_GLYPH));
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && [...next].length > perLine) {
        lines.push(`${line} `);
        line = word;
      } else line = next;
    }
    lines.push(`${line}\n`);
  }
  return lines;
}

const styles = StyleSheet.create({
  measure: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },
});
