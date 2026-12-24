import { BRIEF_SECTION_ORDER } from '@doshomik/shared/papers';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, motion, space } from '@/theme/tokens';
import { Tap } from '@/ui/Tap';
import { SECTION_TITLE } from './section-videos';

/** The strip's height. The hit slop below it brings a segment's touch height to 44. */
export const PROGRESS_HEIGHT = 20;
const SLOP = { top: 6, bottom: 18 } as const;
/** A section counts as being read once its top is this far below the pinned bars. */
const READING_LINE = 140;

interface SectionProgressProps {
  scrollY: SharedValue<number>;
  /** The furthest the page scrolls. */
  maxScroll: SharedValue<number>;
  /** Where each section starts in the page, less the bars pinned above it. */
  starts: SharedValue<number[]>;
  onJump: (index: number) => void;
}

/**
 * Where you are in the five sections: five thin segments under the tabs, filled up to the section on
 * screen, the current one thicker. Tap one to go there. No labels; screen readers hear the title.
 */
export function SectionProgress({ scrollY, maxScroll, starts, onJump }: SectionProgressProps) {
  const t = useT();
  const [current, setCurrent] = useState(0);

  useAnimatedReaction(
    () => {
      const tops = starts.get();
      const max = maxScroll.get();
      // The last section may be too near the end to reach the reading line: the end of the page is it.
      if (max > 0 && scrollY.get() >= max - 2) return BRIEF_SECTION_ORDER.length - 1;
      let index = 0;
      for (let i = 1; i < tops.length; i++) if (scrollY.get() + READING_LINE >= tops[i]!) index = i;
      return index;
    },
    (index, previous) => {
      if (index !== previous) runOnJS(setCurrent)(index);
    },
  );

  return (
    <View style={styles.row} accessibilityLabel={t('brief.sections')}>
      {BRIEF_SECTION_ORDER.map((section, index) => (
        <Tap
          key={section}
          onPress={() => onJump(index)}
          hitSlop={SLOP}
          accessibilityLabel={t('brief.goToSection', { title: t(SECTION_TITLE[section]), n: index + 1, total: BRIEF_SECTION_ORDER.length })}
          aria-selected={index === current}
          style={styles.segment}
        >
          <Segment reached={index <= current} current={index === current} />
        </Tap>
      ))}
    </View>
  );
}

function Segment({ reached, current }: { reached: boolean; current: boolean }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const fill = useSharedValue(reached ? 1 : 0);
  const thick = useSharedValue(current ? 1 : 0);
  useEffect(() => {
    const timing = { duration: reduced ? 0 : motion.state };
    fill.set(withTiming(reached ? 1 : 0, timing));
    thick.set(withTiming(current ? 1 : 0, timing));
  }, [reached, current, reduced, fill, thick]);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.6 + 0.4 * thick.get() }] }));
  const filled = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  return (
    <Animated.View style={[styles.bar, { backgroundColor: colors.border }, bar]}>
      <Animated.View style={[styles.fill, { backgroundColor: colors.accent }, filled]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs, height: PROGRESS_HEIGHT, paddingHorizontal: layout.screenPadding },
  segment: { flex: 1, justifyContent: 'center' },
  bar: { height: 5, borderRadius: 2, overflow: 'hidden' },
  fill: { flex: 1, transformOrigin: 'left' },
});
