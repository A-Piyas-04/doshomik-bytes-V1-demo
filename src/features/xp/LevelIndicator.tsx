import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useMyXp } from '@/api/xp';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ProgressBar } from '@/ui/ProgressBar';
import { Tap } from '@/ui/Tap';
import { useCountUp } from '@/ui/useCountUp';
import { Emblem } from './Emblem';

/**
 * The level in the Learn header: the level's emblem, then "Level 4" in the reward colour with the
 * XP total beside it, over a 6 dp bar to the next level. The total counts up and the bar fills when
 * XP arrives; the emblem bounces once on a new level. Opens Progress. Hidden until the first load,
 * so the header never jumps from a placeholder.
 */
export function LevelIndicator() {
  const t = useT();
  const colors = useColors();
  const xp = useMyXp();
  const total = useCountUp(xp.data?.total ?? 0);
  const bounce = useLevelBounce(xp.data?.level.level);
  if (!xp.data) return null;
  const { level, progress } = xp.data;
  return (
    <Tap onPress={go.progress} hitSlop={8} accessibilityLabel={t('xp.openProgress', { n: level.level, xp: xp.data.total })} style={styles.meter}>
      <Animated.View style={bounce}>
        <Emblem slug={level.title.slug} level={level.level} size={34} />
      </Animated.View>
      <View style={styles.stack}>
        <View style={styles.line}>
          <AppText variant="label" weight="bold" style={{ color: colors.highlightText }}>
            {t('xp.levelN', { n: level.level })}
          </AppText>
          <AppText variant="caption" weight="medium" tone="textSecondary">
            {t('xp.amount', { n: total })}
          </AppText>
        </View>
        <ProgressBar value={progress} height={6} />
      </View>
    </Tap>
  );
}

/** One spring when the level goes up (never on the first load). Reduced motion keeps it still. */
function useLevelBounce(level: number | undefined) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const last = useRef(level);
  useEffect(() => {
    if (level !== undefined && last.current !== undefined && level > last.current && !reduced) {
      scale.set(withSequence(withTiming(0.7, { duration: 120 }), withSpring(1, { damping: 6, stiffness: 260 })));
    }
    last.current = level;
  }, [level, reduced, scale]);
  return useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
}

const styles = StyleSheet.create({
  meter: { flexDirection: 'row', alignItems: 'center', gap: space.sm + space.xxs, paddingVertical: space.xs },
  stack: { minWidth: 104, gap: space.xs + space.xxs },
  line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
});
