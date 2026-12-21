import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LearnItem } from '@/api/types';
import { countKey, useT, type MessageKey } from '@/i18n';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Article, FlowArrow, HandTap, ImageGlyph, NotePencil, PlayCircle, type IconComponent } from '@/ui/icons';

/**
 * The kinds of lesson, in the order a concept lists them: the order a chapter teaches in (watch,
 * work it through, try it, see it whole), then the older figure and note kinds.
 */
export const KINDS = ['video', 'board', 'interactive', 'diagram', 'image', 'text'] as const;

export const KIND_ICON: Record<string, IconComponent> = { video: PlayCircle, board: NotePencil, image: ImageGlyph, text: Article, interactive: HandTap, diagram: FlowArrow };
export const KIND_LABEL: Record<string, MessageKey> = {
  video: 'learn.video',
  board: 'learn.board',
  image: 'learn.figure',
  text: 'learn.note',
  interactive: 'learn.interactive',
  diagram: 'learn.diagram',
};
const KIND_COUNT: Record<string, [MessageKey, MessageKey]> = {
  video: ['learn.videoOne', 'learn.videos'],
  board: ['learn.boardOne', 'learn.boards'],
  image: ['learn.figureOne', 'learn.figures'],
  text: ['learn.noteOne', 'learn.notes'],
  interactive: ['learn.interactiveOne', 'learn.interactives'],
  diagram: ['learn.diagramOne', 'learn.diagrams'],
};

export const kindIcon = (kind: string): IconComponent => KIND_ICON[kind] ?? Article;

/** "Video · 4 min", "Note". */
export function useKindLine(): (item: Pick<LearnItem, 'kind' | 'duration_seconds'>) => string {
  const t = useT();
  return (item) => [t(KIND_LABEL[item.kind] ?? 'learn.lesson'), minutesOf(item, t)].filter(Boolean).join(' · ');
}

/** "4 min", or null when the length is unknown. */
export function minutesOf(item: Pick<LearnItem, 'duration_seconds'>, t: ReturnType<typeof useT>): string | null {
  return item.duration_seconds ? t('common.minutes', { n: Math.max(1, Math.round(item.duration_seconds / 60)) }) : null;
}

/**
 * What a lesson asks of you, as its glyph and name ("▶ Video"). The same pair in every place a
 * lesson shows, so a kind is recognised before it is read: course steps, concept lists, the
 * lesson's own header.
 */
export function LessonTypeIndicator({ kind, extra, tone = 'textSecondary' }: { kind: string; extra?: string | null; tone?: 'textSecondary' | 'textTertiary' }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={styles.indicator}>
      {createElement(kindIcon(kind), { size: 14, weight: 'bold', color: colors[tone] })}
      <AppText variant="caption" weight="medium" tone={tone} numberOfLines={1}>
        {[t(KIND_LABEL[kind] ?? 'learn.lesson'), extra].filter(Boolean).join(' · ')}
      </AppText>
    </View>
  );
}

/**
 * What a concept holds, as glyph and number pairs ("▶ 2  ☝ 1  ⤳ 1") instead of a sentence. Screen
 * readers get the sentence ("2 videos, 1 interactive, 1 diagram").
 */
export function KindCounts({ counts }: { counts: Record<string, number> }) {
  const t = useT();
  const colors = useColors();
  const present = KINDS.filter((kind) => counts[kind]);
  if (!present.length) return null;
  const spoken = present.map((kind) => t(countKey(counts[kind]!, KIND_COUNT[kind]![0], KIND_COUNT[kind]![1]), { n: counts[kind] })).join(', ');
  return (
    <View style={styles.counts} accessible accessibilityLabel={spoken}>
      {present.map((kind) => (
        <View key={kind} style={styles.count}>
          {createElement(kindIcon(kind), { size: 14, weight: 'bold', color: colors.textSecondary })}
          <AppText variant="caption" weight="semibold" tone="textSecondary">
            {String(counts[kind])}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  indicator: { flexDirection: 'row', alignItems: 'center', gap: space.xs + space.xxs, flexShrink: 1 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  count: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
