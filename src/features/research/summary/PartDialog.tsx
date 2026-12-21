import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CardContent } from '@/api/types';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import type { AreaColor } from '@/theme/areaColors';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { ArrowLeft, ArrowRight, X } from '@/ui/icons';
import { block } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';
import { useDialogMotion } from '@/ui/usePresence';
import { SectionBody } from './SectionBody';
import { PART_COUNT, PARTS, partNumber, type SummaryPart } from './sections';

/** The window's share of the screen's height (owner, 12 Dec 2026: "70 or 80% of the screen"). */
const HEIGHT = 0.82;
const MAX_WIDTH = 600;

interface PartDialogProps {
  card: CardContent;
  area: AreaColor;
  /** The open part's index (0–10), or null when closed. */
  index: number | null;
  onChange: (index: number) => void;
  onClose: () => void;
  onOpenFigure: (url: string) => void;
}

/**
 * One part of the paper in a window over the page, about four fifths of the screen, opening from
 * its centre like the ring it came from. Its head is the area's wash: "04 / 11", the 11-part track,
 * a ✕, the part's title and what it answers. Then the part, structured (SectionBody), and at the
 * foot the parts on either side by name, to walk the paper without going back to the ring.
 */
export function PartDialog({ card, area, index, onChange, onClose, onOpenFigure }: PartDialogProps) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  // The last open part stays drawn while the window shrinks away, so closing animates like opening.
  const [shownIndex, setShownIndex] = useState(index);
  if (index !== null && index !== shownIndex) setShownIndex(index);
  const motion = useDialogMotion(index !== null);
  const current = index ?? shownIndex;
  const part = current === null ? null : PARTS[current];
  if (!motion.mounted || !part || current === null) return null;

  const paint = area.block;
  const height = Math.min(screen.height * HEIGHT, screen.height - insets.top - insets.bottom - space.xl * 2);
  const previous = current > 0 ? PARTS[current - 1]! : null;
  const next = current < PART_COUNT - 1 ? PARTS[current + 1]! : null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, motion.scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
      </Animated.View>
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          style={[styles.dialog, block(colors.surface, colors.edge), { height, width: Math.min(screen.width - space.md * 2, MAX_WIDTH) }, motion.card]}
        >
          <View style={[styles.head, { backgroundColor: paint.face, borderBottomColor: paint.edge }]}>
            <View style={styles.headTop}>
              <AppText variant="mono" weight="bold" style={{ color: paint.ink }}>
                {`${partNumber(part.n)} / ${PART_COUNT}`}
              </AppText>
              <View style={styles.track} accessible={false}>
                {PARTS.map((each, i) => (
                  // Solid ticks: parts read in the deep shade, this one in ink, the rest white (the head is the same block in both themes).
                  <View key={each.key} style={[styles.tickBar, { backgroundColor: i < current ? paint.edge : i === current ? paint.text : '#FFFFFF' }]} />
                ))}
              </View>
              <IconButton icon={X} color={paint.text} label={t('common.close')} onPress={onClose} style={styles.close} />
            </View>
            <AppText variant="display" accessibilityRole="header" style={{ color: paint.text }}>
              {t(part.title)}
            </AppText>
            <AppText variant="body" style={{ color: paint.soft }}>
              {t(part.guide)}
            </AppText>
          </View>

          <ScrollView key={part.key} contentContainerStyle={styles.body}>
            <Animated.View entering={FadeIn.duration(180)}>
              <SectionBody part={part} card={card} area={area} onOpenFigure={onOpenFigure} />
            </Animated.View>
          </ScrollView>

          <View style={[styles.foot, { borderTopColor: colors.border }]}>
            <Neighbour part={previous} direction="previous" onPress={() => onChange(current - 1)} />
            <View style={[styles.footRule, { backgroundColor: colors.border }]} />
            <Neighbour part={next} direction="next" onPress={() => onChange(current + 1)} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** The part before or after, by number and name. */
function Neighbour({ part, direction, onPress }: { part: SummaryPart | null; direction: 'previous' | 'next'; onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  if (!part) return <View style={styles.neighbour} />;
  const next = direction === 'next';
  const Arrow = next ? ArrowRight : ArrowLeft;
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t(next ? 'part.next' : 'part.previous')}: ${t(part.title)}`}
      style={[styles.neighbour, next ? styles.neighbourNext : null]}
    >
      <View style={[styles.neighbourLabel, next ? styles.neighbourLabelNext : null]}>
        {next ? null : <Arrow size={14} color={colors.accent} weight="bold" />}
        <AppText variant="meta" tone="accent">
          {t(next ? 'part.next' : 'part.previous')}
        </AppText>
        {next ? <Arrow size={14} color={colors.accent} weight="bold" /> : null}
      </View>
      <AppText variant="label" weight="semibold" numberOfLines={1} align={next ? 'right' : 'left'}>
        {`${partNumber(part.n)}  ${t(part.title)}`}
      </AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dialog: { borderRadius: radius.lg, overflow: 'hidden' },
  head: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.lg, gap: space.xs, borderBottomWidth: 2 },
  headTop: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xs },
  track: { flex: 1, flexDirection: 'row', gap: 3 },
  tickBar: { flex: 1, height: 4, borderRadius: 1 },
  close: { marginRight: -space.md },
  body: { padding: space.xl, paddingBottom: space.x3, maxWidth: layout.maxTextWidth + space.xl * 2 },
  foot: { flexDirection: 'row', alignItems: 'stretch', borderTopWidth: StyleSheet.hairlineWidth },
  footRule: { width: StyleSheet.hairlineWidth },
  neighbour: { flex: 1, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xxs, minHeight: 56 },
  neighbourNext: { alignItems: 'flex-end' },
  neighbourLabel: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  neighbourLabelNext: { justifyContent: 'flex-end' },
});
