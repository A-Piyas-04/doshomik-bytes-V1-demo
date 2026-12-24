import { forwardRef, useImperativeHandle, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, runOnJS, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useFields, useInterests, useRoadmap } from '@/api/research';
import { useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useRoadmapPaint } from '@/theme/area';
import { LAYER_CARD } from '@/theme/areaColors';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Books, MapTrifold } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { RaisedTap } from '@/ui/Raised';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { FadeInView } from '@/ui/TabSwap';
import { fieldName } from '../fields';
import { FieldSwipe } from './FieldSwipe';
import { FieldTabs, FieldTabsSkeleton } from './FieldTabs';
import { pathProgress, Timeline } from './Timeline';

export interface ScrollableHandle {
  scrollToTop: () => void;
}

/** The scroll distance over which the compact bar takes over from the head. */
const HANDOVER = 36;

/**
 * Roadmaps (24 Dec 2026), shared by the Research tab's pane and the Roadmaps screen. The topic
 * chips stay on top. Under them the field's head (name, what it is, the Library, progress) scrolls
 * away with the papers, and as it leaves a compact bar with the name, "1/6 read" and the progress
 * takes its place and stays. It opens on `initialField`, else the user's first interest, else the
 * first field. A tap on a chip or a sideways swipe changes field and starts it from the top.
 */
export const RoadmapView = forwardRef<ScrollableHandle, { initialField?: string }>(function RoadmapView({ initialField }, ref) {
  const t = useT();
  const lang = useLang();
  const fields = useFields();
  const interests = useInterests();
  const [picked, setPicked] = useState<string | undefined>(initialField);
  const list = fields.data ?? [];
  const field = picked ?? interests.data?.[0]?.slug ?? list[0]?.slug;
  // It opens on the user's first field, so it waits for their interests too.
  const ready = list.length > 0 && !!field && (!!picked || !interests.isPending);

  const roadmap = useRoadmap(ready ? field : undefined);
  const steps = roadmap.data?.steps ?? [];
  const { read, total } = pathProgress(steps);
  const info = list.find((f) => f.slug === field) ?? roadmap.data?.field;
  const name = info ? fieldName(info, lang) : '';

  const reduced = useReducedMotion();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const headBottom = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  useImperativeHandle(ref, () => ({ scrollToTop: () => scrollRef.current?.scrollTo({ y: 0, animated: !reduced }) }), [scrollRef, reduced]);

  const change = (slug: string) => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    setPicked(slug);
  };

  return (
    <View style={styles.root}>
      {ready ? <FieldTabs fields={list} value={field} onChange={change} /> : <FieldTabsSkeleton />}
      <Animated.ScrollView ref={scrollRef} style={styles.root} stickyHeaderIndices={[0]} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={styles.content}>
        {/* Takes no room of its own, so the head starts at the top and the bar lies over the papers. */}
        <View style={styles.pin}>{total ? <CompactHead field={field} name={name} read={read} total={total} scrollY={scrollY} headBottom={headBottom} /> : null}</View>
        {ready ? (
          <FieldSwipe order={list.map((f) => f.slug)} value={field} onChange={change}>
            <View onLayout={(e) => headBottom.set(e.nativeEvent.layout.height)} style={styles.head}>
              <Head field={field} name={name} description={info?.description} read={read} total={total} />
            </View>
            {roadmap.isPending ? <RowsSkeleton rows={3} /> : null}
            {roadmap.isError ? <ErrorState onRetry={() => void roadmap.refetch()} /> : null}
            {roadmap.data && !total ? <EmptyState icon={MapTrifold} message={t('roadmap.empty')} /> : null}
            {total ? (
              <FadeInView style={styles.papers}>
                <Timeline field={field} steps={steps} />
              </FadeInView>
            ) : null}
          </FieldSwipe>
        ) : null}
      </Animated.ScrollView>
    </View>
  );
});

/** The field's head: a raised card in its colour, with the Library and how much of the path is read. */
function Head({ field, name, description, read, total }: { field: string; name: string; description?: string | null; read: number; total: number }) {
  const t = useT();
  const paint = useRoadmapPaint(field);
  return (
    <View style={styles.layered}>
      <View style={[styles.back, { backgroundColor: paint.back, borderColor: paint.rim }]} />
      <View style={[styles.front, { backgroundColor: paint.face, borderColor: paint.rim }]}>
        <View style={styles.headRow}>
          <AppText variant="headline" accessibilityRole="header" style={[styles.flex, { color: paint.text }]}>
            {name}
          </AppText>
          <LibraryButton />
        </View>
        {description ? (
          <AppText variant="label" weight="regular" numberOfLines={2} style={{ color: paint.soft }}>
            {description}
          </AppText>
        ) : null}
        {total ? (
          <View style={styles.progress} accessible accessibilityLabel={t('roadmap.progress', { read, total })}>
            <ProgressBar value={read / total} color={paint.fill} track={paint.track} height={8} style={styles.flex} />
            <AppText variant="label" weight="bold" style={{ color: paint.text }}>
              {t('roadmap.progress', { read, total })}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The head, collapsed: it fades and drops in over the last of the head's scroll and leaves the same
 * way. Screen readers skip it, since the head already says all of it.
 */
function CompactHead({ field, name, read, total, scrollY, headBottom }: { field: string | undefined; name: string; read: number; total: number; scrollY: { value: number }; headBottom: { value: number } }) {
  const t = useT();
  const colors = useColors();
  const paint = useRoadmapPaint(field);
  const [shown, setShown] = useState(false);

  useAnimatedReaction(
    () => headBottom.value > 0 && scrollY.value > headBottom.value - COMPACT_HEIGHT - HANDOVER / 2,
    (now, before) => {
      if (now !== before) runOnJS(setShown)(now);
    },
  );
  const motionStyle = useAnimatedStyle(() => {
    const end = headBottom.value - COMPACT_HEIGHT;
    const p = headBottom.value > 0 ? interpolate(scrollY.value, [end - HANDOVER, end], [0, 1], Extrapolation.CLAMP) : 0;
    return { opacity: p, transform: [{ translateY: (p - 1) * 12 }] };
  });

  return (
    <Animated.View
      pointerEvents={shown ? 'auto' : 'none'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[styles.compactWrap, { backgroundColor: colors.bg }, motionStyle]}
    >
      <View style={[styles.compact, { backgroundColor: paint.face, borderColor: paint.rim }]}>
        <View style={styles.headRow}>
          <AppText variant="bodyStrong" numberOfLines={1} style={[styles.flex, { color: paint.text }]}>
            {name}
          </AppText>
          <AppText variant="label" weight="bold" style={{ color: paint.text }}>
            {t('roadmap.progressShort', { read, total })}
          </AppText>
        </View>
        <ProgressBar value={read / total} color={paint.fill} track={paint.track} height={4} />
      </View>
    </Animated.View>
  );
}

/** The way into the Library: a small raised tile on an ink rim and ledge. */
function LibraryButton() {
  const t = useT();
  const colors = useColors();
  return (
    <RaisedTap onPress={go.library} hitSlop={6} face={colors.surface} edge={colors.text} style={styles.library} accessibilityLabel={t('research.library')}>
      <Books size={16} weight="bold" color={colors.text} />
      <AppText variant="label" weight="bold">
        {t('research.library')}
      </AppText>
    </RaisedTap>
  );
}

/** The collapsed bar with its margins; the head hands over when this much of it is left. */
const COMPACT_HEIGHT = 60;

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingBottom: space.x5 },
  pin: { height: 0, zIndex: 1 },
  head: { paddingHorizontal: layout.screenPadding, paddingTop: space.md },
  papers: { paddingHorizontal: layout.screenPadding, paddingTop: space.md },
  layered: { paddingRight: 4, paddingBottom: 4 },
  back: { position: 'absolute', top: 4, left: 4, right: 0, bottom: 0, borderRadius: LAYER_CARD.radius, borderWidth: 1.5 },
  front: { borderRadius: LAYER_CARD.radius, borderWidth: 1.5, paddingHorizontal: space.md, paddingVertical: space.md, gap: space.xs },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm },
  compactWrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: layout.screenPadding, paddingVertical: space.sm },
  compact: { borderRadius: radius.sm, borderWidth: 1.5, paddingHorizontal: space.md, paddingTop: 6, paddingBottom: space.sm, gap: 6 },
  library: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: space.sm + 2, borderRadius: radius.sm },
});
