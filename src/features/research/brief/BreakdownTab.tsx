import { BRIEF_SECTION_ORDER, type BriefSectionKey } from '@doshomik/shared/papers';
import { Image } from 'expo-image';
import { Fragment, useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { MediaView } from '@/api/types';
import { LessonVideo } from '@/features/learn/LessonVideo';
import { useT } from '@/i18n';
import { hasBengali } from '@/lib/script';
import { displayFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { FilmSlate, Play } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { SECTION_TITLE } from './BriefSummary';

export type SectionVideos = Partial<Record<BriefSectionKey, MediaView>>;

/** A portrait video fills the column's width, capped at this share of the screen's height (as LessonVideo). */
const MAX_HEIGHT = 0.7;
/** The frame's line. */
const FRAME = 1;

/**
 * The Breakdown tab of a brief paper (owner, 20 Dec 2026): the paper again, as five short portrait
 * videos, 30–40 s each, one per section of the Summary, where the Video tab is one overview of the
 * whole paper. Frontend notes §44.
 *
 * One page, read top to bottom (owner, same day: not five sub-tabs): Problem, Method, Data,
 * Results, Limits, each its section title and its video, with a line drawn between them. Each video
 * sits in a thin plain frame that hugs it, not a 3D card (owner: "it just hurts the eye").
 *
 * Five players on one page would load five videos, so a part shows its poster with a play button
 * until it is tapped; only then does the player mount, already playing. One plays at a time: tapping
 * another part puts the one before back to its poster. A part whose video isn't in yet says "coming
 * soon". The videos are served by the API (paper_section_videos, Prototype 2 notes §2.24).
 */
export function BreakdownTab({ videos, onReadSummary }: { videos: SectionVideos; onReadSummary: () => void }) {
  const t = useT();
  const [playing, setPlaying] = useState<BriefSectionKey | null>(null);
  return (
    <View style={styles.wrap}>
      {BRIEF_SECTION_ORDER.map((section, index) => (
        <Fragment key={section}>
          {index > 0 ? <Rule order={index} /> : null}
          <Part section={section} video={videos[section] ?? null} playing={playing === section} onPlay={() => setPlaying(section)} order={index} />
        </Fragment>
      ))}
      <Rule order={BRIEF_SECTION_ORDER.length} />
      <Button label={t('brief.readSummary')} kind="secondary" block onPress={onReadSummary} />
    </View>
  );
}

/** One part: its title, centred in the brief's display face, then its video or "coming soon". */
function Part({
  section,
  video,
  playing,
  onPlay,
  order,
}: {
  section: BriefSectionKey;
  video: MediaView | null;
  playing: boolean;
  onPlay: () => void;
  order: number;
}) {
  const t = useT();
  const colors = useColors();
  const { height: screenHeight } = useWindowDimensions();
  const [available, setAvailable] = useState(0);
  const title = t(SECTION_TITLE[section]);
  const bengali = hasBengali(title);
  const url = video?.url ?? null;
  const aspect = video?.width && video.height ? video.width / video.height : 9 / 16;
  // The box the player will take, measured from the column, so the poster and the player match.
  const inner = Math.min(available - FRAME * 2, screenHeight * MAX_HEIGHT * aspect);

  return (
    <Animated.View entering={FadeInDown.duration(280).delay(Math.min(order, 4) * 60)} style={styles.part}>
      <AppText
        variant="title"
        align="center"
        accessibilityRole="header"
        style={[bengali ? styles.titleBn : styles.title, { fontFamily: displayFamily(bengali ? 'bengali' : 'latin') }]}
      >
        {title}
      </AppText>
      {url && video ? (
        <View onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}>
          {inner > 0 ? (
            <View style={[styles.frame, { borderColor: colors.edge, width: inner + FRAME * 2 }]}>
              {playing ? (
                <LessonVideo uri={url} poster={video.thumbnail_url} aspect={aspect} tint={{ fill: colors.briefDeep, on: colors.onPractice }} autoPlay />
              ) : (
                <Poster uri={video.thumbnail_url} width={inner} height={inner / aspect} label={title} onPress={onPlay} />
              )}
            </View>
          ) : null}
        </View>
      ) : (
        <View style={[styles.soon, { borderColor: colors.edge }]} accessible accessibilityLabel={t('brief.partComingSoon')}>
          <FilmSlate size={22} color={colors.textSecondary} weight="bold" />
          <AppText variant="body" tone="textSecondary">
            {t('brief.partComingSoon')}
          </AppText>
        </View>
      )}
    </Animated.View>
  );
}

/** The video before it is played: its poster in exactly the player's box, with the player's play button on it. */
function Poster({ uri, width, height, label, onPress }: { uri: string | null; width: number; height: number; label: string; onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  return (
    <Tap feedback="none" onPress={onPress} accessibilityRole="button" accessibilityLabel={`${t('learn.playVideo')}: ${label}`} style={[styles.poster, { width, height }]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}
      <View style={[styles.playButton, { backgroundColor: colors.briefDeep }]}>
        <Play size={28} weight="fill" color={colors.onPractice} style={styles.playNudge} />
      </View>
    </Tap>
  );
}

/**
 * The line between two parts: a hairline that draws out from the centre as it comes in, with a
 * small brief-yellow diamond at its middle.
 */
function Rule({ order }: { order: number }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const grow = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    grow.set(withDelay(Math.min(order, 4) * 60 + 120, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
  }, [grow, order, reduced]);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: grow.get() }] }));
  const mark = useAnimatedStyle(() => ({ opacity: grow.get(), transform: [{ rotate: '45deg' }, { scale: 0.4 + 0.6 * grow.get() }] }));
  return (
    <View style={styles.rule} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.ruleLine, { backgroundColor: colors.edge }, line]} />
      <Animated.View style={[styles.ruleMark, { backgroundColor: colors.briefDeep, borderColor: colors.briefRim }, mark]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xl, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
  part: { gap: space.md },
  title: { fontSize: 18, lineHeight: 24 },
  titleBn: { fontSize: 20, lineHeight: 30 },
  // A thin plain frame that hugs the video: one line in the edge grey, no ledge, no shadow, no back layer.
  frame: { alignSelf: 'center', borderWidth: FRAME, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: '#000' },
  soon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingVertical: space.lg,
    paddingHorizontal: space.md,
    borderWidth: FRAME,
    borderRadius: radius.sm,
  },
  poster: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#000', overflow: 'hidden' },
  playButton: { width: 64, height: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  playNudge: { marginLeft: 2 },
  rule: { height: 12, justifyContent: 'center', alignItems: 'center' },
  ruleLine: { position: 'absolute', left: 0, right: 0, height: 1 },
  ruleMark: { width: 9, height: 9, borderWidth: 1 },
});
