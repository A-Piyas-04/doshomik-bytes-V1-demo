import { BRIEF_SECTION_ORDER, type BriefSectionKey } from '@doshomik/shared/papers';
import { Image } from 'expo-image';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MediaView } from '@/api/types';
import { LessonVideo } from '@/features/learn/LessonVideo';
import { useLang, useT } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { layout, minTouch, palettes, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { CaretDown, CaretLeft, CaretUp, FilmSlate } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { usePaperDetail } from '../library';
import { SECTION_TITLE, sectionVideosOf } from './section-videos';

const WHITE = '#FFFFFF';
const MUTED = 'rgba(255, 255, 255, 0.72)';
/** The player's yellow, the brief's own, with ink on it. */
const TINT = { fill: palettes.light.briefDeep, on: palettes.light.onPractice };
const COUNT = BRIEF_SECTION_ORDER.length;
const LAST = COUNT - 1;
const HINT_MS = 3600;

/**
 * A paper's five section videos, one at a time, in the Summary's order: swipe up for the next, down
 * for the previous, and it stops at both ends. A page over the tabs, like the reels feed, opened from
 * the play button on a section's card at that section. The paper stays mounted underneath, so Back
 * lands on the same tab and the same line.
 *
 * Only the section on screen has a player (the lesson player, on a `stage`); the others are posters.
 * Moving on or leaving unmounts it, which stops it. Nothing advances by itself: a section ends and
 * waits. The bar below does everything a swipe does, and on a keyboard so do the arrow keys.
 */
export function BreakdownViewer({ id, section }: { id: string; section?: string }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const paper = usePaperDetail(id);
  const videos = paper.data ? sectionVideosOf(paper.data, lang) : {};

  const [active, setActive] = useState(() => Math.max(0, BRIEF_SECTION_ORDER.indexOf(section as BriefSectionKey)));
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  // Open at the section that was tapped, and stay on the same one if the screen changes size.
  useLayoutEffect(() => {
    if (frame.height > 0) scrollRef.current?.scrollTo({ y: activeRef.current * frame.height, animated: false });
  }, [frame.height]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    // An event from before a resize carries the old page height: skip it.
    if (Math.abs(event.nativeEvent.layoutMeasurement.height - frame.height) > 1) return;
    const index = Math.max(0, Math.min(LAST, Math.round(event.nativeEvent.contentOffset.y / frame.height)));
    if (index !== activeRef.current) {
      activeRef.current = index;
      setActive(index);
    }
  };

  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index > LAST) return;
      scrollRef.current?.scrollTo({ y: index * frame.height, animated: !reduced });
    },
    [frame.height, reduced],
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      // The player's seek and volume bars use the arrows themselves.
      if ((event.target as HTMLElement | null)?.getAttribute?.('role') === 'slider') return;
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      goTo(activeRef.current + (event.key === 'ArrowDown' ? 1 : -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/paper/[id]', params: { id } }));
  const titleOf = (index: number) => t(SECTION_TITLE[BRIEF_SECTION_ORDER[index]!]);

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <IconButton icon={CaretLeft} color={WHITE} label={t('a11y.back')} onPress={leave} />
        <AppText variant="lead" numberOfLines={1} accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.white, styles.flex]}>
          {titleOf(active)}
        </AppText>
        <AppText variant="label" weight="semibold" accessibilityLabel={t('brief.videoOf', { n: active + 1, total: COUNT })} style={styles.position}>
          {`${active + 1}/${COUNT}`}
        </AppText>
      </View>

      <View
        style={styles.flex}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setFrame((f) => (f.width === width && f.height === height ? f : { width, height }));
        }}
      >
        {frame.height > 0 ? (
          <ScrollView
            ref={scrollRef}
            pagingEnabled
            bounces={false}
            overScrollMode="never"
            showsVerticalScrollIndicator={false}
            contentOffset={{ x: 0, y: active * frame.height }}
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            {BRIEF_SECTION_ORDER.map((key, index) => (
              <Page key={key} video={videos[key] ?? null} loading={paper.videosPending} playing={focused && index === active} width={frame.width} height={frame.height} />
            ))}
          </ScrollView>
        ) : null}
        <SwipeHint active={active} />
      </View>

      <View style={styles.footer}>
        <Tap onPress={active < LAST ? () => goTo(active + 1) : leave} style={styles.next}>
          <AppText variant="label" weight="semibold" numberOfLines={1} style={{ color: MUTED }}>
            {active < LAST ? t('brief.next', { title: titleOf(active + 1) }) : t('brief.backToSummary')}
          </AppText>
        </Tap>
        <IconButton icon={CaretUp} color={WHITE} label={t('brief.previousVideo')} disabled={active === 0} onPress={() => goTo(active - 1)} />
        <IconButton icon={CaretDown} color={WHITE} label={t('brief.nextVideo')} disabled={active === LAST} onPress={() => goTo(active + 1)} />
      </View>
    </View>
  );
}

/** One section, filling the pager: its player while it is on screen, else its poster in the same box. */
function Page({ video, loading, playing, width, height }: { video: MediaView | null; loading: boolean; playing: boolean; width: number; height: number }) {
  const t = useT();
  const aspect = video?.width && video.height ? video.width / video.height : 9 / 16;
  const w = Math.min(width, height * aspect);
  return (
    <View style={[styles.page, { width, height }]}>
      {!video?.url ? (
        loading ? (
          <ActivityIndicator color={WHITE} />
        ) : (
          <View style={styles.missing}>
            <FilmSlate size={28} color={MUTED} />
            <AppText variant="body" align="center" style={{ color: MUTED }}>
              {t('brief.videoNotReady')}
            </AppText>
          </View>
        )
      ) : playing ? (
        <LessonVideo uri={video.url} poster={video.thumbnail_url} aspect={aspect} tint={TINT} stage={{ width, height }} autoPlay />
      ) : (
        <Image source={video.thumbnail_url ? { uri: video.thumbnail_url } : null} style={{ width: w, height: w / aspect }} contentFit="contain" />
      )}
    </View>
  );
}

/** How to move on, the first time only: gone after a few seconds or with the first swipe. */
function SwipeHint({ active }: { active: number }) {
  const t = useT();
  const [first] = useState(() => !usePrefs.getState().seenSwipeHint);
  const [opened] = useState(active);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (!first) return;
    usePrefs.getState().set({ seenSwipeHint: true });
    const timer = setTimeout(() => setTimedOut(true), HINT_MS);
    return () => clearTimeout(timer);
  }, [first]);
  if (!first || timedOut || active !== opened) return null;
  const down = opened === LAST;
  const Arrow = down ? CaretDown : CaretUp;
  return (
    <Animated.View entering={FadeIn.duration(240).delay(400)} exiting={FadeOut.duration(200)} pointerEvents="none" style={styles.hintWrap}>
      <View style={styles.hint}>
        <Arrow size={16} weight="bold" color={WHITE} />
        <AppText variant="label" weight="semibold" style={styles.white}>
          {t(down ? 'brief.swipeDown' : 'brief.swipeUp')}
        </AppText>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  flex: { flex: 1 },
  white: { color: WHITE },
  header: { height: minTouch, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingLeft: layout.screenPadding - 10, paddingRight: layout.screenPadding },
  position: { color: MUTED, fontVariant: ['tabular-nums'] },
  page: { alignItems: 'center', justifyContent: 'center' },
  missing: { alignItems: 'center', gap: space.md, maxWidth: 260 },
  footer: { height: minTouch, flexDirection: 'row', alignItems: 'center', paddingLeft: layout.screenPadding, paddingRight: layout.screenPadding - 10 },
  next: { flex: 1, height: minTouch, justifyContent: 'center' },
  hintWrap: { position: 'absolute', left: 0, right: 0, bottom: space.x4, alignItems: 'center' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, height: 36, borderRadius: radius.sm, backgroundColor: 'rgba(8, 9, 12, 0.82)' },
});
