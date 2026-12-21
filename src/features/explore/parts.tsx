import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { EDGE } from '@/ui/Raised';
import { Bone, Pulse } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';

/**
 * A section's head on Explore: the title, and at most one action across from it ("See all"). Plain
 * and bold like Practice's heads, with no glyph in front: a column of icon-plus-heading blocks is
 * one of the patterns the app avoids.
 */
export function ExploreHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.head}>
      <AppText variant="title" accessibilityRole="header" style={styles.flex}>
        {title}
      </AppText>
      {action && onAction ? (
        <Tap onPress={onAction} hitSlop={8} style={styles.action}>
          <AppText variant="label" weight="semibold" tone="accent">
            {action}
          </AppText>
        </Tap>
      ) : null}
    </View>
  );
}

/** A section that failed to load says so in one line, with Retry, instead of silently vanishing. */
export function SectionError({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <View style={styles.error}>
      <AppText variant="label" tone="textSecondary" style={styles.flex}>
        {t('explore.sectionError')}
      </AppText>
      <Tap onPress={onRetry} hitSlop={8} style={styles.action}>
        <AppText variant="label" weight="semibold" tone="accent">
          {t('common.retry')}
        </AppText>
      </Tap>
    </View>
  );
}

/** A horizontal rail loading: raised card shapes at the cards' own size, so nothing jumps when they land. */
export function RailSkeleton({ width, height, lines = 3 }: { width: number; height: number; lines?: number }) {
  const colors = useColors();
  return (
    <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
      <Pulse style={styles.railRow}>
        {[0, 1].map((i) => (
          <View key={i} style={[styles.card, { width, height, borderColor: colors.elevated }]}>
            <Bone width={96} height={12} />
            <Bone width="86%" height={16} />
            {Array.from({ length: lines }, (_, k) => (
              <Bone key={k} width={`${80 - k * 14}%`} height={12} />
            ))}
          </View>
        ))}
      </Pulse>
    </ScrollView>
  );
}

/**
 * The same `count` items all day, and a different set tomorrow: a shuffle seeded by the date, so
 * Explore's concept picks change daily without jumping on every visit.
 */
export function pickForDay<T>(items: readonly T[], count: number, salt = ''): T[] {
  const today = new Date();
  let seed = 0;
  for (const char of `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}${salt}`) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy.slice(0, count);
}

export function useDebounced<T>(value: T, ms: number): T {
  const [state, setState] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setState(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return state;
}

export const RAIL_GAP = space.md;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // More room above than below, so a head belongs to what follows it.
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.screenPadding, paddingTop: space.x3, paddingBottom: space.sm, minHeight: 44 },
  action: { minHeight: 44, justifyContent: 'center' },
  error: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, minHeight: 44 },
  rail: { paddingHorizontal: layout.screenPadding },
  railRow: { flexDirection: 'row', gap: RAIL_GAP },
  card: { borderRadius: radius.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom, padding: space.lg, gap: space.sm },
});
