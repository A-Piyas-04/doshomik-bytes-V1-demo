import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { LearnFirst, PaperDetail } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { readableOn, useArea, type ColorBlock } from '@/theme/area';
import { BlockScope, useColors } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Bits';
import { BookOpen } from '@/ui/icons';
import { BLOCK, RaisedTap } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';
import { AreaGlyph, fieldName } from '../../fields';

/**
 * The header of a paper with a brief (owner's layout, 13 Dec 2026): one compact washed block.
 * - The area and venue, then the title in the app's sans (not the serif), sized for a phone.
 * - Beside the title, "Before you read" as a small raised square tile, no count (owner, 13
 *   Dec 2026), so the block ends right at the title.
 * No authors and no arXiv id (owner: "don't need these"). The Abstract page and PDF links moved to
 * the options menu; "Open paper" stays in the bottom bar.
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
  const lf = learnFirst && learnFirst.total > 0 ? learnFirst : null;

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

      <View style={styles.titleRow}>
        <AppText variant="headline" accessibilityRole="header" style={styles.title}>
          {paper.title}
        </AppText>
        {lf ? (
          <RaisedTap
            onPress={onLearnFirst}
            face={colors.surface}
            edge={colors.text}
            style={styles.ready}
            accessibilityLabel={t('paper.beforeRead')}
            accessibilityHint={t('lf.title')}
          >
            <View style={[styles.badge, { backgroundColor: colors.text }]}>
              <BookOpen size={18} weight="fill" color={colors.surface} />
            </View>
            <AppText variant="label" weight="bold" align="center" numberOfLines={2} style={styles.readyLabel}>
              {t('paper.beforeRead')}
            </AppText>
          </RaisedTap>
        ) : null}
      </View>
    </View>
  );
}

export interface BriefTabOption<T extends string> {
  value: T;
  label: string;
  /** A small amber label floating on the tab's top edge ("Trial" on Breakdown, demo only). */
  badge?: string;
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
/** How far a tab's top sits below the bar's: the bar's padding, the track's border and its padding. */
const TAB_TOP = space.xs + 2 + 1 + TRACK;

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
    <View style={[styles.tabBar, { backgroundColor: colors.surface, borderBottomColor: colors.divider }]}>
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
              {option.badge ? (
                <View pointerEvents="none" style={[styles.badgeTag, { backgroundColor: colors.highlight, borderColor: colors.surface }]}>
                  <AppText variant="tiny" weight="bold" style={[styles.badgeText, { color: readableOn(colors.highlight) }]}>
                    {option.badge}
                  </AppText>
                </View>
              ) : null}
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.lg, gap: space.sm, borderBottomWidth: BLOCK.bottom },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  areaPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: radius.xs, paddingHorizontal: 6, height: 22 },
  venue: { letterSpacing: 0.8, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { flex: 1 },
  // A small square tile beside the title, black and white only (owner): a white face on a solid ink
  // rim and ledge, the book in a round ink badge, the label under it (up to two lines). No count.
  ready: { width: 92, minHeight: 92, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: space.xs, paddingVertical: space.sm, borderWidth: 2 },
  badge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  readyLabel: { fontSize: 12, lineHeight: 15 },
  tabBar: { paddingHorizontal: layout.screenPadding, paddingVertical: space.xs + 2, borderBottomWidth: StyleSheet.hairlineWidth },
  // A soft grey track, so the unselected tabs sit on something and the white bar isn't all white.
  // Corners scaled with the bar (12 → 10, the pill 8 → 6) so it keeps its shape.
  tabRow: { flexDirection: 'row', padding: TRACK, borderRadius: 10, borderWidth: 1 },
  pillSlot: { position: 'absolute', top: TRACK, bottom: TRACK, left: TRACK },
  pill: { flex: 1, borderRadius: 6, borderWidth: 1.5, borderBottomWidth: 3 },
  // A label alone, the text a touch above centre to sit on the pill's ledge.
  tab: { flex: 1, minHeight: TAB_HEIGHT, alignItems: 'center', justifyContent: 'center', paddingTop: space.xs + 1, paddingBottom: space.sm },
  // Floats over the tab's top-right corner, its top flush with the bar's, ringed in the bar's
  // colour so it reads as lifted off the track. A badge's 4 dp corners (radius.xs), not a pill.
  badgeTag: { position: 'absolute', top: -TAB_TOP, right: space.xs, paddingHorizontal: 5, paddingVertical: 1, borderRadius: radius.xs, borderWidth: 1 },
  badgeText: { textTransform: 'uppercase', letterSpacing: 0.6 },
});
