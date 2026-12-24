import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useCourse, useCourses, useMyCourses } from '@/api/learn';
import type { Course } from '@/api/types';
import { countKey, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowRight, Play, Target } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { Tap } from '@/ui/Tap';
import { block } from '@/ui/Raised';

// The top of the Learn tab (5 Dec 2026, from the owner's design): two tiles side by side. The ink
// one picks up the course you're in; the yellow one opens Practice, which used to be a tab of
// Learn. The owner's design brings in the glyph square and the round arrow button, both kept to
// these two tiles (docs/frontend-implementation-notes.md §15). Compact since 24 Dec 2026, so the
// courses start higher on the screen (§49).

/**
 * The course to pick up: the one you're in (started, not finished), else the first of ours you
 * haven't opened (`fresh`). It ignores the area filter: the tiles sit above the filter and stand
 * for you, not the list. `pending` while your courses load.
 */
function useResume(): { course: Course | undefined; fresh: boolean; pending: boolean } {
  const mine = useMyCourses();
  const all = useCourses();
  const resume = mine.items.find((course) => !course.external_url && !course.my_progress?.completed_at && (course.my_progress?.last_position ?? 0) > 0);
  if (resume) return { course: resume, fresh: false, pending: false };
  const start = all.items.find((course) => !course.external_url && !course.my_progress);
  return { course: start, fresh: !!start, pending: mine.isPending || all.isPending };
}

/**
 * The two tiles. Continue on the left, Practice on the right, the same height. With no course to
 * pick up, Practice takes the whole row (an ink placeholder holds Continue's place while yours load). Always renders (the Learn list counts on it as its first
 * child for the sticky tabs under it).
 */
export function LearnHero() {
  const { course, fresh, pending } = useResume();
  return (
    <View style={styles.row}>
      {course ? <ContinueTile course={course} fresh={fresh} /> : pending ? <TileShell tone="banner" /> : null}
      <PracticeTile />
    </View>
  );
}

/**
 * Continue learning: a play glyph and the eyebrow in light teal, the course title in white-on-ink
 * bold sans (two lines at most), then a yellow bar with "40% complete" beside it. A tap opens the next lesson (the course, until
 * its lessons have loaded). A course not started yet says "Start with" and counts its lessons.
 */
function ContinueTile({ course, fresh }: { course: Course; fresh: boolean }) {
  const t = useT();
  const colors = useColors();
  const detail = useCourse(course.id);
  const reached = course.my_progress?.last_position ?? 0;
  const items = detail.data?.items ?? [];
  const next = items.length ? items[Math.min(reached, items.length - 1)] : undefined;
  const share = course.item_count ? reached / course.item_count : 0;
  const eyebrow = fresh ? t('learn.startWith') : t('learn.continueLearning');
  const foot = fresh ? t(countKey(course.item_count, 'learn.lessonOne', 'learn.lessonCount'), { n: course.item_count }) : t('learn.percentComplete', { n: Math.round(share * 100) });
  const ink = { color: colors.onBanner };

  return (
    <TileShell
      tone="banner"
      onPress={() => (next ? go.lesson(next.id, { id: course.id, step: next.step }) : go.course(course.id))}
      label={`${eyebrow}: ${course.title}. ${foot}`}
    >
      <View style={styles.eyebrow}>
        <Play size={12} weight="fill" color={colors.bannerAccent} />
        <AppText variant="caption" weight="semibold" numberOfLines={1} style={[styles.shrink, { color: colors.bannerAccent }]}>
          {eyebrow}
        </AppText>
      </View>
      <AppText variant="bodyStrong" numberOfLines={2} style={[styles.grow, ink]}>
        {course.title}
      </AppText>
      <View style={styles.foot}>
        {fresh ? null : <ProgressBar value={share} color={colors.practice} track={colors.bannerTrack} style={styles.bar} />}
        <AppText variant="caption" weight="semibold" numberOfLines={1} style={ink}>
          {foot}
        </AppText>
      </View>
    </TileShell>
  );
}

/**
 * Practice: the target in a deeper-yellow square and the round ink arrow on the top line, then
 * "Practice" and what is in it at the foot. Opens the Practice page.
 */
function PracticeTile() {
  const t = useT();
  const colors = useColors();
  const ink = { color: colors.onPractice };
  return (
    <TileShell tone="practice" onPress={go.practice} label={`${t('practice.title')}. ${t('learn.practiceTileHint')}`}>
      <View style={styles.top}>
        <View style={[styles.glyph, { backgroundColor: colors.practiceDeep }]}>
          <Target size={18} weight="bold" color={colors.onPractice} />
        </View>
        <View style={[styles.go, { backgroundColor: colors.onPractice }]}>
          <ArrowRight size={14} weight="bold" color={colors.practice} />
        </View>
      </View>
      <View style={styles.grow} />
      <View>
        <AppText variant="title" style={ink}>
          {t('practice.title')}
        </AppText>
        <AppText variant="caption" weight="medium" numberOfLines={2} style={ink}>
          {t('learn.practiceTileHint')}
        </AppText>
      </View>
    </TileShell>
  );
}

/**
 * A tile: the block's colour, padding and corner, raised on a ledge (a 1.5 dp edge round it and
 * 4 dp under it in a darker shade of the block, owner 5 Dec 2026), and a slight press-in (scale
 * 0.97) instead of a fade, so the block keeps its colour under the finger. Without `onPress` it is
 * a still placeholder (the Continue tile while your courses load).
 */
function TileShell({ tone, onPress, label, children }: { tone: 'banner' | 'practice'; onPress?: () => void; label?: string; children?: ReactNode }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const fill = tone === 'banner' ? block(colors.bannerFace, colors.bannerEdge) : block(colors.practice, colors.practiceEdge);
  if (!onPress) return <View style={[styles.half, styles.tile, fill]} />;
  return (
    <Tap
      feedback="none"
      onPress={onPress}
      onPressIn={() => {
        if (!reduced) scale.set(withTiming(0.97, { duration: 90 }));
      }}
      onPressOut={() => scale.set(withSpring(1, { damping: 14, stiffness: 300 }))}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.half}
    >
      <Animated.View style={[styles.tile, fill, pressed]}>{children}</Animated.View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, paddingHorizontal: layout.screenPadding, paddingTop: space.xs, paddingBottom: space.xs },
  // Each tile takes an equal share of the row: half beside the other, the whole row alone.
  half: { flex: 1, flexBasis: 0 },
  tile: { flex: 1, minHeight: 92, borderRadius: radius.lg, paddingHorizontal: space.sm + space.xxs, paddingVertical: space.sm, gap: space.xs },
  shrink: { flexShrink: 1 },
  grow: { flexGrow: 1 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + space.xxs },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bar: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  glyph: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  // The owner's round button: a circle only here, the one way into Practice.
  go: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
