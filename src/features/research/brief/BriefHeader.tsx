import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { LearnFirst, PaperDetail } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { useArea, type ColorBlock } from '@/theme/area';
import { BlockScope, useColors } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Bits';
import { BLOCK } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';
import { AreaGlyph, fieldName } from '../../fields';
import { KeyConceptsLink } from '../KeyConceptsLink';

/**
 * The header of a paper with a brief (owner's layout, 13 Dec 2026): one compact washed block.
 * - The area and venue, then the title in the app's sans (not the serif), sized for a phone.
 * - Under it, "Key concepts" as an icon and words, marked optional (24 Dec 2026; it was a square
 *   "Before you read" tile beside the title), so the title has the full width.
 * No authors and no arXiv id (owner: "don't need these"). The Abstract page and PDF links moved to
 * the options menu; "Open paper" is in the page's header and at the end of the Summary.
 * Papers without a brief keep their own header (PaperScreen).
 * The same in both themes: in dark the block and all on it take the light palette (BlockScope).
 */
type BriefHeroProps = {
  paper: PaperDetail;
  paint: ColorBlock;
  learnFirst: LearnFirst | undefined;
  onLearnFirst: () => void;
};

export function BriefHero(props: BriefHeroProps) {
  return (
    <BlockScope>
      <BriefHeroBody {...props} />
    </BlockScope>
  );
}

function BriefHeroBody({ paper, paint, learnFirst, onLearnFirst }: BriefHeroProps) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const areaInk = useArea(paper.field.slug).ink;
  const hasConcepts = !!learnFirst && learnFirst.total > 0;

  return (
    <View style={[styles.hero, { backgroundColor: paint.face, borderBottomColor: paint.edge }]}>
      <View style={styles.metaLine}>
        <View style={[styles.areaPill, { borderColor: areaInk, backgroundColor: colors.surface }]}>
          <AreaGlyph slug={paper.field.slug} size={13} weight="fill" color={areaInk} />
          <AppText variant="micro" tone="text">
            {fieldName(paper.field, lang)}
          </AppText>
        </View>
        <AppText variant="micro" weight="bold" style={[styles.venue, { color: paint.soft }]}>
          {String(paper.venue ?? paper.year ?? '')}
        </AppText>
        {paper.is_new ? <Tag label={t('common.new')} tone="highlight" /> : paper.is_trending ? <Tag label={t('common.trending')} tone="highlight" /> : null}
      </View>

      <AppText variant="headline" accessibilityRole="header">
        {paper.title}
      </AppText>
      {hasConcepts ? <KeyConceptsLink onPress={onLearnFirst} soft={paint.soft} /> : null}
    </View>
  );
}

export interface BriefTabOption<T extends string> {
  value: T;
  label: string;
}

const EASE = Easing.out(Easing.cubic);
/** The grey track's inner padding around the tabs and the pill. */
const TRACK = 3;
/**
 * The bar is 20% shorter than it was (owner, 14 Dec 2026): 70 → 55 dp, the track 54 → 43. A tab is 35 dp
 * tall, so a hit slop above and below keeps the touch target at 45 dp.
 */
const TAB_HEIGHT = 35;
const TAB_SLOP = { top: 5, bottom: 5 } as const;

/**
 * The brief's tabs: the labels alone, no icons (owner, 14 Dec 2026: "only the names"), on a soft grey
 * track (owner: the all-white bar made the labels fade), and the selected one a raised teal pill (the accent
 * on its own deeper ledge, like the primary button) that slides to the tab you pick. Equal widths,
 * so the pill's place is just its index.
 */
export function BriefTabs<T extends string>({ options, value, onChange }: { options: BriefTabOption<T>[]; value: T; onChange: (value: T) => void }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const placed = useRef(false);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  // The row is a padded track; the pill moves inside its padding.
  const segment = Math.max(0, width - TRACK * 2) / options.length;

  useEffect(() => {
    if (!segment) return;
    const to = index * segment;
    // The first placement jumps; every change after it slides.
    if (!placed.current || reduced) {
      x.set(to);
      placed.current = true;
      return;
    }
    x.set(withTiming(to, { duration: motion.screen, easing: EASE }));
  }, [index, segment, reduced, x]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View style={styles.tabBar}>
      <View accessibilityRole="tablist" style={[styles.tabRow, { backgroundColor: colors.elevated, borderColor: colors.border }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {segment ? (
          <Animated.View pointerEvents="none" style={[styles.pillSlot, { width: segment }, pill]}>
            <View style={[styles.pill, { backgroundColor: colors.accent, borderColor: colors.accentEdge }]} />
          </Animated.View>
        ) : null}
        {options.map((option) => {
          const selected = option.value === value;
          const tint = selected ? colors.onAccent : colors.text;
          return (
            <Tap key={option.value} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => onChange(option.value)} hitSlop={TAB_SLOP} style={styles.tab}>
              {/* A long label shrinks a little rather than wrap. */}
              <AppText variant="caption" weight={selected ? 'bold' : 'semibold'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ color: tint }}>
                {option.label}
              </AppText>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: layout.screenPadding, paddingTop: space.xs, paddingBottom: space.md, gap: space.sm, borderBottomWidth: BLOCK.bottom },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  areaPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: radius.xs, paddingHorizontal: 6, height: 22 },
  venue: { letterSpacing: 0.8, textTransform: 'uppercase' },
  // The page draws the rule under it, below the reading progress when that shows.
  tabBar: { paddingHorizontal: layout.screenPadding, paddingVertical: space.xs + 1 },
  // A soft grey track, so the unselected tabs sit on something and the white bar isn't all white.
  // Corners scaled with the bar (12 → 10, the pill 8 → 6) so it keeps its shape.
  tabRow: { flexDirection: 'row', padding: TRACK, borderRadius: 10, borderWidth: 1 },
  pillSlot: { position: 'absolute', top: TRACK, bottom: TRACK, left: TRACK },
  pill: { flex: 1, borderRadius: 6, borderWidth: 1.5, borderBottomWidth: 3 },
  // A label alone, the text a touch above centre to sit on the pill's ledge.
  tab: { flex: 1, minHeight: TAB_HEIGHT, alignItems: 'center', justifyContent: 'center', paddingTop: space.xs + 1, paddingBottom: space.sm },
});
