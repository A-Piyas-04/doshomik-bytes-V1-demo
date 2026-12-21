import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, FlatList, ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDeletePost, useFollow, useMe, useToggleLike, useToggleSavePost, useUser } from '@/api/social';
import type { Post, TopicRef, UserSummary } from '@/api/types';
import { compactNumber, useT } from '@/i18n';
import { shareLink } from '@/lib/share';
import { go } from '@/shell/nav';
import { areaColor } from '@/theme/areaColors';
import { layout, motion, palettes, radius, space } from '@/theme/tokens';
import { confirm } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { BookmarkSimple, CaretRight, ChatCircle, DotsThree, Heart, PaperPlaneTilt, Play, SpeakerHigh, SpeakerSlash } from '@/ui/icons';
import { MoreText } from '@/ui/MoreText';
import { usePop } from '@/ui/Pop';
import { Tap } from '@/ui/Tap';
import { AreaGlyph } from '../fields';
import { CommentsSheet } from '../social/CommentsSheet';
import { postMenu } from '../social/menus';

/** Reels always sit on video, so they take the dark palette whatever the app's theme is. */
const ON_VIDEO = palettes.dark;
const WHITE = '#FFFFFF';
const MUTED_WHITE = 'rgba(255, 255, 255, 0.72)';
const DOUBLE_TAP_MS = 260;
/** The action rail: 28 dp glyphs in a 44 dp column, 12 dp from the edge. */
const ICON = 28;
const RAIL_WIDTH = 44;
const RAIL_INSET = space.md;
/** The creator block stops this far from the right edge, so it never runs under the rail. */
const META_RIGHT = RAIL_INSET + RAIL_WIDTH + space.lg;
/** The double-tap heart. */
const BURST = 88;

/**
 * Legibility on any frame without boxes: eased scrims (many stops, so no visible band) at the top
 * and bottom only, and a soft shadow under white glyphs and words. The middle of the video is never
 * darkened.
 */
const BOTTOM_SCRIM =
  'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.55) 18%, rgba(0,0,0,0.34) 40%, rgba(0,0,0,0.15) 64%, rgba(0,0,0,0.04) 86%, rgba(0,0,0,0) 100%)';
const TOP_SCRIM = 'linear-gradient(to bottom, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.3) 38%, rgba(0,0,0,0.1) 72%, rgba(0,0,0,0) 100%)';
const GLYPH_SHADOW = 'drop-shadow(0px 1px 3px rgba(0, 0, 0, 0.45))';

const VIEWABILITY = { itemVisiblePercentThreshold: 60 };
const GROW = LinearTransition.duration(motion.state).easing(Easing.out(Easing.cubic));

type Viewable = { index?: number | null; isViewable: boolean };

/** What the pager hands its header to place: one sound switch for every reel. */
export interface ReelChrome {
  mute: ReactNode;
}

/**
 * Full-height vertical paging, one reel per screen, edge to edge. Only the current reel plays; its
 * neighbours keep a player ready at their first frame (so the next swipe starts at once), and the
 * next few posters are fetched ahead. At most three players exist at any time, and playback pauses
 * when the screen loses focus or the app goes to the background.
 */
export function ReelPager({ posts, onEndReached, header }: { posts: Post[]; onEndReached?: () => void; header?: (chrome: ReelChrome) => ReactNode }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const { width, height } = frame;
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(false);
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(true);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => sub.remove();
  }, []);

  // A fast swipe should land on a poster, never on black.
  useEffect(() => {
    const next = posts
      .slice(active + 1, active + 4)
      .map((post) => post.media?.thumbnail_url)
      .filter((url): url is string => !!url);
    if (next.length) Image.prefetch(next).catch(() => undefined);
  }, [posts, active]);

  const onViewable = useCallback(({ viewableItems }: { viewableItems: Viewable[] }) => {
    const first = viewableItems.find((v) => v.isViewable);
    if (first?.index != null) setActive(first.index);
  }, []);

  // Comments open in a sheet over the reel, which keeps playing above it.
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const onComments = useCallback((id: string) => setCommentsFor(id), []);

  const live = focused && foreground;
  const renderItem = useCallback(
    ({ item, index }: { item: Post; index: number }) => (
      <ReelItem
        post={item}
        width={width}
        height={height}
        nearby={Math.abs(index - active) <= 1}
        current={index === active}
        live={live}
        muted={muted}
        onComments={onComments}
      />
    ),
    [active, live, width, height, muted, onComments],
  );

  const mute = (
    <Tap onPress={() => setMuted((m) => !m)} accessibilityLabel={muted ? t('reels.unmute') : t('reels.mute')} style={styles.muteHit}>
      <View style={styles.muteFace}>{muted ? <SpeakerSlash size={18} color={WHITE} /> : <SpeakerHigh size={18} color={WHITE} />}</View>
    </Tap>
  );

  return (
    <View
      style={styles.root}
      onLayout={(e: LayoutChangeEvent) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setFrame((f) => (f.width === w && f.height === h ? f : { width: w, height: h }));
      }}
    >
      {height > 0 ? (
        <FlatList
          data={posts}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          pagingEnabled
          snapToInterval={height}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          windowSize={3}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={VIEWABILITY}
          onEndReached={onEndReached}
          onEndReachedThreshold={2}
        />
      ) : null}
      <View pointerEvents="none" style={[styles.topScrim, { height: insets.top + 112 }]} />
      {header?.({ mute })}
      <CommentsSheet thread={commentsFor ? { kind: 'posts', id: commentsFor } : null} count={posts.find((post) => post.id === commentsFor)?.comment_count ?? 0} onClose={() => setCommentsFor(null)} />
    </View>
  );
}

interface ReelItemProps {
  post: Post;
  width: number;
  height: number;
  /** The current reel or one beside it: it keeps a player and asks after its author. */
  nearby: boolean;
  current: boolean;
  /** The screen is focused and the app is in front. */
  live: boolean;
  muted: boolean;
  /** Opens this reel's comments in the sheet over the pager. */
  onComments: (id: string) => void;
}

interface Burst {
  id: number;
  x: number;
  y: number;
  tilt: number;
}

const ReelItem = memo(function ReelItem({ post, width, height, nearby, current, live, muted, onComments }: ReelItemProps) {
  const t = useT();
  const like = useToggleLike();
  const url = post.media?.url;
  const poster = post.media?.thumbnail_url;
  const stage = useStage(post.media?.width, post.media?.height, width, height);
  const progress = useSharedValue(0);
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const lastTap = useRef(0);
  const pendingTap = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Leaving a reel clears a manual pause and folds the caption, so it starts fresh on the way back.
  const [wasCurrent, setWasCurrent] = useState(current);
  if (current !== wasCurrent) {
    setWasCurrent(current);
    if (!current) {
      setPaused(false);
      setExpanded(false);
    }
  }
  useEffect(
    () => () => {
      if (pendingTap.current) clearTimeout(pendingTap.current);
    },
    [],
  );

  // One tap pauses or plays; two taps like, with a heart where the finger landed. The single tap
  // waits out the double-tap window so a like never also pauses the reel.
  const onSurfacePress = (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent;
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      if (pendingTap.current) clearTimeout(pendingTap.current);
      pendingTap.current = null;
      const burst = { id: now, x: locationX ?? width / 2, y: locationY ?? height / 2, tilt: Math.random() * 24 - 12 };
      setBursts((all) => [...all.slice(-3), burst]);
      setTimeout(() => setBursts((all) => all.filter((b) => b.id !== burst.id)), 900);
      if (!post.liked_by_me) like.mutate({ post, like: true });
      return;
    }
    lastTap.current = now;
    pendingTap.current = setTimeout(() => {
      pendingTap.current = null;
      if (url) setPaused((p) => !p);
    }, DOUBLE_TAP_MS);
  };

  return (
    <View style={[styles.item, { width, height }]}>
      {poster ? (
        <>
          {/* The reel's own frame, blurred, fills whatever the video does not cover, so a 4:5 clip
              in a taller screen continues into its own colours instead of black bars. */}
          <Image source={{ uri: poster }} style={styles.backdrop} contentFit="cover" blurRadius={30} />
          <View style={styles.backdropShade} pointerEvents="none" />
          <View style={styles.stage} pointerEvents="none">
            <Image source={{ uri: poster }} style={stage} contentFit="cover" />
          </View>
        </>
      ) : null}
      {url && nearby ? <ReelVideo uri={url} stage={stage} current={current} playing={current && live && !paused} muted={muted} progress={progress} /> : null}

      <Tap feedback="none" onPress={onSurfacePress} style={StyleSheet.absoluteFill} accessibilityLabel={paused ? t('reels.play') : t('reels.pause')} />
      <PausedGlyph visible={paused && current} />
      {bursts.map((burst) => (
        <HeartBurst key={burst.id} {...burst} />
      ))}

      <View pointerEvents="none" style={[styles.bottomScrim, { height: Math.min(440, height * 0.5) }]} />
      {expanded ? (
        <Animated.View entering={FadeIn.duration(motion.state)} exiting={FadeOut.duration(motion.state)} style={styles.dim}>
          <Tap feedback="none" onPress={() => setExpanded(false)} style={StyleSheet.absoluteFill} accessibilityLabel={t('common.showLess')} />
        </Animated.View>
      ) : null}

      <ReelMeta post={post} nearby={nearby} expanded={expanded} onToggle={() => setExpanded((e) => !e)} captionMax={height * 0.4} />
      <Rail post={post} onComments={onComments} />
      {url ? <ProgressBar progress={progress} /> : null}
    </View>
  );
});

// ---------- The action rail ----------

function Rail({ post, onComments }: { post: Post; onComments: (id: string) => void }) {
  const t = useT();
  const me = useMe();
  const like = useToggleLike();
  const save = useToggleSavePost();
  const remove = useDeletePost();
  return (
    <View style={styles.rail}>
      <RailButton
        label={post.liked_by_me ? t('post.unlike') : t('post.like')}
        count={post.like_count}
        on={post.liked_by_me}
        onPress={() => like.mutate({ post, like: !post.liked_by_me })}
      >
        <Heart size={ICON} weight={post.liked_by_me ? 'fill' : 'regular'} color={post.liked_by_me ? ON_VIDEO.like : WHITE} />
      </RailButton>
      <RailButton label={t('post.comment')} count={post.comment_count} onPress={() => onComments(post.id)}>
        <ChatCircle size={ICON} color={WHITE} />
      </RailButton>
      <RailButton label={t('common.share')} onPress={() => void shareLink(post.share_url)}>
        <PaperPlaneTilt size={ICON - 1} color={WHITE} />
      </RailButton>
      <RailButton label={post.saved_by_me ? t('post.unsave') : t('post.save')} on={post.saved_by_me} onPress={() => save.mutate({ id: post.id, save: !post.saved_by_me })}>
        <BookmarkSimple size={ICON} weight={post.saved_by_me ? 'fill' : 'regular'} color={post.saved_by_me ? ON_VIDEO.accent : WHITE} />
      </RailButton>
      <RailButton label={t('post.options')} onPress={() => postMenu(post, post.author.id === me.data?.id, (id) => remove.mutate(id))}>
        <DotsThree size={ICON} weight="bold" color={WHITE} />
      </RailButton>
    </View>
  );
}

/** A rail action: the glyph dips while pressed and bounces once on turning on. Counts are left out at zero. */
function RailButton({ label, count, on, onPress, children }: { label: string; count?: number; on?: boolean; onPress: () => void; children: ReactNode }) {
  const pop = usePop(on);
  return (
    <Tap
      feedback="none"
      onPress={onPress}
      {...pop.press}
      accessibilityLabel={label}
      accessibilityState={on === undefined ? undefined : { selected: on }}
      hitSlop={8}
      style={styles.railButton}
    >
      <Animated.View style={pop.style}>{children}</Animated.View>
      {count ? (
        <AppText variant="caption" weight="semibold" style={[styles.white, styles.textShadow]}>
          {compactNumber(count)}
        </AppText>
      ) : null}
    </Tap>
  );
}

// ---------- Creator, caption, topic ----------

function ReelMeta({ post, nearby, expanded, onToggle, captionMax }: { post: Post; nearby: boolean; expanded: boolean; onToggle: () => void; captionMax: number }) {
  const t = useT();
  const me = useMe();
  const name = post.author.display_name ?? post.author.username;
  const mine = post.author.id === me.data?.id;
  return (
    <View style={styles.meta} pointerEvents="box-none">
      <Animated.View layout={GROW} style={styles.identity}>
        <Tap onPress={() => go.user(post.author.id)} accessibilityLabel={t('a11y.openProfile', { name })} style={styles.who}>
          <Avatar url={post.author.avatar_url} name={name} size={32} />
          <AppText variant="bodyStrong" weight="semibold" numberOfLines={1} style={[styles.white, styles.textShadow, styles.shrink]}>
            {post.author.username}
          </AppText>
        </Tap>
        {nearby && !mine ? <FollowButton author={post.author} /> : null}
      </Animated.View>
      {post.caption ? (
        <Animated.View layout={GROW} style={styles.captionBox}>
          <Caption text={post.caption} expanded={expanded} onToggle={onToggle} maxHeight={captionMax} />
        </Animated.View>
      ) : null}
      {post.topic ? <TopicLink topic={post.topic} /> : null}
    </View>
  );
}

/**
 * Follow, beside the name. It shows once the author is known not to be followed, then stays for
 * this reel, so the tap visibly lands ("Following") instead of the button vanishing under the
 * finger. The state comes from the author's profile query, the same cache the profile screen and
 * `useFollow` update, so both always agree.
 */
function FollowButton({ author }: { author: UserSummary }) {
  const t = useT();
  const profile = useUser(author.id);
  const follow = useFollow();
  const data = profile.data;
  const [offered, setOffered] = useState(false);
  if (!offered && data && !data.is_me && data.follow_status !== 'accepted') setOffered(true);
  if (!offered || !data) return null;

  const status = data.follow_status;
  const label = status === 'none' ? t('profile.follow') : status === 'pending' ? t('profile.requested') : t('profile.followingButton');
  const onPress = async () => {
    if (status === 'none') follow.mutate({ user: data, follow: true, isPrivate: data.is_private });
    else if (status === 'pending') follow.mutate({ user: data, follow: false });
    else if (await confirm({ title: t('profile.unfollowConfirm', { name: data.username }), confirmLabel: t('profile.unfollow'), destructive: true }))
      follow.mutate({ user: data, follow: false });
  };
  return (
    <Animated.View entering={FadeIn.duration(motion.state)}>
      <Tap onPress={() => void onPress()} accessibilityLabel={label} hitSlop={8} style={[styles.follow, status === 'none' ? null : styles.followDone]}>
        <AppText variant="label" weight="semibold" style={styles.white}>
          {label}
        </AppText>
      </Tap>
    </Animated.View>
  );
}

/** The caption: two lines with an inline "… more"; expanded, it scrolls within 40% of the screen. */
function Caption({ text, expanded, onToggle, maxHeight }: { text: string; expanded: boolean; onToggle: () => void; maxHeight: number }) {
  return (
    <ScrollView style={{ maxHeight }} scrollEnabled={expanded} nestedScrollEnabled showsVerticalScrollIndicator={false}>
      <MoreText text={text} expanded={expanded} onToggle={onToggle} textStyle={[styles.white, styles.textShadow]} moreStyle={styles.moreLabel} />
    </ScrollView>
  );
}

/** The reel's topic: its area's glyph in the area colour, the name, and a caret to say it opens. */
function TopicLink({ topic }: { topic: TopicRef }) {
  const t = useT();
  return (
    <Tap onPress={() => go.topic(topic.slug)} accessibilityLabel={`${t('learn.topic')}: ${topic.name}`} hitSlop={6} style={styles.topic}>
      <AreaGlyph slug={topic.field} size={14} weight="fill" color={areaColor(topic.field, 'dark').ink} />
      <AppText variant="label" weight="semibold" numberOfLines={1} style={[styles.white, styles.shrink]}>
        {topic.name}
      </AppText>
      <CaretRight size={12} weight="bold" color={MUTED_WHITE} />
    </Tap>
  );
}

// ---------- Feedback on the video ----------

/** While paused, a play mark holds in the middle; it fades out when playback resumes. */
function PausedGlyph({ visible }: { visible: boolean }) {
  const shown = useSharedValue(visible ? 1 : 0);
  useEffect(() => {
    shown.set(withTiming(visible ? 1 : 0, { duration: motion.state }));
  }, [visible, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() * 0.9, transform: [{ scale: 1.2 - shown.get() * 0.2 }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.center, styles.glyphShadow, style]}>
      <Play size={64} weight="fill" color={WHITE} />
    </Animated.View>
  );
}

/** The double-tap heart: pops in where the finger landed, then lifts and fades. */
function HeartBurst({ x, y, tilt }: Burst) {
  const scale = useSharedValue(0.3);
  const opacity = useSharedValue(0);
  const rise = useSharedValue(0);
  useEffect(() => {
    scale.set(withSpring(1, { damping: 9, stiffness: 260 }));
    opacity.set(withSequence(withTiming(1, { duration: 90 }), withDelay(420, withTiming(0, { duration: 260 }))));
    rise.set(withDelay(420, withTiming(-56, { duration: 300, easing: Easing.in(Easing.quad) })));
  }, [scale, opacity, rise]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: rise.get() }, { scale: scale.get() }, { rotate: `${tilt}deg` }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.burst, styles.glyphShadow, { left: x - BURST / 2, top: y - BURST / 2 }, style]}>
      <Heart size={BURST} weight="fill" color={ON_VIDEO.like} />
    </Animated.View>
  );
}

/** A 2 dp line along the bottom edge; it glides between the player's quarter-second updates. */
function ProgressBar({ progress }: { progress: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));
  return (
    <View style={styles.progressTrack} pointerEvents="none">
      <Animated.View style={[styles.progressFill, fill]} />
    </View>
  );
}

// ---------- Video ----------

/**
 * Filling the screen may cost this much of a clip (its two edge strips together). A 9:16 clip on a
 * tall phone (about 0.49 above the tab bar) loses about 12% of its width, 6% a side, inside the
 * margin reels keep clear; letterboxing it instead left a dark band above and below. A 4:5 clip
 * would lose about 38%, slicing its title cards, so it keeps its whole frame.
 */
const MAX_FILL_CROP = 0.18;

/**
 * The box a clip plays in. When filling the screen costs at most a thin strip at the sides, the
 * whole screen, edge to edge; otherwise the largest rectangle of the clip's own shape that fits,
 * with the blurred backdrop around it, so nothing essential is cropped. Falls back to 9:16, the
 * shape reels are produced at, when a clip's dimensions have not been read yet.
 */
function useStage(mediaWidth: number | null | undefined, mediaHeight: number | null | undefined, width: number, height: number) {
  return useMemo(() => {
    const aspect = mediaWidth && mediaHeight ? mediaWidth / mediaHeight : 9 / 16;
    if (!(width > 0 && height > 0) || !Number.isFinite(aspect) || aspect <= 0) return { width, height };
    const screen = width / height;
    const crop = 1 - Math.min(aspect, screen) / Math.max(aspect, screen);
    if (crop <= MAX_FILL_CROP) return { width, height };
    return aspect > screen ? { width, height: width / aspect } : { width: height * aspect, height };
  }, [mediaWidth, mediaHeight, width, height]);
}

interface ReelVideoProps {
  uri: string;
  stage: { width: number; height: number };
  current: boolean;
  playing: boolean;
  muted: boolean;
  progress: SharedValue<number>;
}

function ReelVideo({ uri, stage, current, playing, muted, progress }: ReelVideoProps) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.25;
  });

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    const duration = player.duration;
    if (!(duration > 0)) return;
    const next = Math.min(1, currentTime / duration);
    // A loop back to the start jumps; everything else glides to the next update.
    progress.set(next + 0.02 < progress.get() ? next : withTiming(next, { duration: 250, easing: Easing.linear }));
  });

  // The player is a native object, not React state: setting its properties is how it is driven.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability
    player.muted = muted;
  }, [player, muted]);
  useEffect(() => {
    if (current) return;
    // A reel swiped away starts from the beginning next time, as in every short-video app.
    player.pause();
    // eslint-disable-next-line react-hooks/immutability
    player.currentTime = 0;
    progress.set(0);
  }, [player, current, progress]);
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);

  return (
    <View style={styles.stage} pointerEvents="none">
      <VideoView player={player} style={stage} contentFit="cover" nativeControls={false} surfaceType="textureView" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  item: { backgroundColor: '#000', overflow: 'hidden' },
  stage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  // The blur runs past the reel's edges: a CSS blur (web) fades an image's own border to transparent,
  // which showed as dark bands along the top and bottom. The item clips the overhang.
  backdrop: { position: 'absolute', top: -space.x5 - space.lg, left: -space.x5 - space.lg, right: -space.x5 - space.lg, bottom: -space.x5 - space.lg },
  backdropShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.3)' },
  topScrim: { position: 'absolute', top: 0, left: 0, right: 0, experimental_backgroundImage: TOP_SCRIM, backgroundImage: TOP_SCRIM },
  bottomScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, experimental_backgroundImage: BOTTOM_SCRIM, backgroundImage: BOTTOM_SCRIM },
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  glyphShadow: { filter: GLYPH_SHADOW },
  textShadow: { textShadowColor: 'rgba(0, 0, 0, 0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  white: { color: WHITE },
  shrink: { flexShrink: 1 },

  rail: { position: 'absolute', right: RAIL_INSET, bottom: space.lg, width: RAIL_WIDTH, alignItems: 'center', gap: space.xl, filter: GLYPH_SHADOW },
  railButton: { alignItems: 'center', gap: space.xxs },

  meta: { position: 'absolute', top: 0, left: layout.screenPadding, right: META_RIGHT, bottom: space.lg, justifyContent: 'flex-end', gap: space.sm },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  follow: { height: 28, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.85)', justifyContent: 'center' },
  followDone: { borderColor: 'rgba(255, 255, 255, 0.4)' },
  captionBox: { overflow: 'hidden' },
  moreLabel: { color: MUTED_WHITE },
  topic: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    maxWidth: '100%',
    height: 30,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },

  muteHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  muteFace: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: 'rgba(0, 0, 0, 0.35)', alignItems: 'center', justifyContent: 'center' },

  burst: { position: 'absolute', width: BURST, height: BURST },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: 'rgba(255, 255, 255, 0.2)' },
  progressFill: { width: '100%', height: 2, backgroundColor: WHITE, transformOrigin: 'left' },
});
