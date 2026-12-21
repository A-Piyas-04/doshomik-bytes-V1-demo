import { useRecyclingState } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { memo, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { MediaView, Post } from '@/api/types';
import { compactNumber, countKey, relativeTime, useLang, useT } from '@/i18n';
import { shareLink } from '@/lib/share';
import { go } from '@/shell/nav';
import { useArea, useTextPostPaint } from '@/theme/area';
import { useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { BookmarkSimple, ChatCircle, DotsThree, Heart, PaperPlaneTilt, Play } from '@/ui/icons';
import { MoreText } from '@/ui/MoreText';
import { usePop } from '@/ui/Pop';
import { block } from '@/ui/Raised';
import { Pulse } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { AreaGlyph } from '../fields';

interface PostCardProps {
  post: Post;
  onLike: (post: Post, like: boolean) => void;
  onSave: (id: string, save: boolean) => void;
  onMore: (post: Post) => void;
  /** Width the media fills (the screen width in the feed). */
  width?: number;
}

const DOUBLE_TAP_MS = 260;
/** Text posts up to this length are set large on their area's colour, like a coloured status. */
const SHORT_TEXT = 180;
/** Action glyphs, and the 44 dp target each sits in. */
const ACTION = 26;
const TARGET = 44;
/** Pulls a 44 dp target out so the glyph inside lines up with the 16 dp text edge. */
const TARGET_INSET = layout.screenPadding - (TARGET - ACTION) / 2;
/** The media box: no taller than 4:5, no wider than 1.91:1. */
const TALLEST = 4 / 5;
const WIDEST = 1.91;
/** Filling the box may cost at most this much of a picture; past it, the whole picture shows. */
const MAX_CROP = 0.08;
/** Fixed rather than themed: it sits on the picture, which is the same in both themes. */
const ON_MEDIA = 'rgba(0, 0, 0, 0.5)';

/**
 * A post in the feed, in the familiar order: author row, media full-bleed, actions, the like
 * count, caption, "view comments". Double-tap the media to like (with a heart pop). Short text
 * posts sit on a solid tile of their area's colour, raised on a ledge of its deep shade (the
 * app's one depth language, owner 5 Dec 2026); long ones read as text. Reels show a poster that
 * opens the full-screen viewer. Each post is a white sheet: the feed lays `SheetGap` between them.
 */
export const PostCard = memo(function PostCard({ post, onLike, onSave, onMore, width: widthProp }: PostCardProps) {
  const { scheme, colors } = useTheme();
  const t = useT();
  const lang = useLang();
  const area = useArea(post.topic?.field);
  const paint = useTextPostPaint(post.topic?.field);
  // A post with no topic sits on the neutral grey, which has no deep shade of its own: the grey edge
  // takes the ledge in light, the page in dark.
  const ledge = post.topic?.field ? area.block.edge : scheme === 'dark' ? colors.bg : colors.edge;
  const { width: screen } = useWindowDimensions();
  const width = Math.min(widthProp ?? screen, 640);
  // Recycling state: a recycled card starts folded for its new post.
  const [expanded, setExpanded] = useRecyclingState(false, [post.id]);
  const lastTap = useRef(0);
  const heart = useSharedValue(0);
  const heartStyle = useAnimatedStyle(() => ({ opacity: heart.get(), transform: [{ scale: 0.6 + heart.get() * 0.5 }] }));
  const likePop = usePop(post.liked_by_me);
  const savePop = usePop(post.saved_by_me);
  const name = post.author.display_name ?? post.author.username;

  const like = () => {
    heart.set(withSequence(withSpring(1, { damping: 12, stiffness: 260 }), withTiming(0, { duration: 380 })));
    if (!post.liked_by_me) onLike(post, true);
  };
  const onMediaPress = () => {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      like();
    } else {
      lastTap.current = now;
      if (post.type === 'reel') setTimeout(() => lastTap.current !== 0 && go.reel(post.id), DOUBLE_TAP_MS);
    }
  };

  const caption = post.caption ?? '';
  const colourBlock = post.type === 'text' && caption.length <= SHORT_TEXT;
  const heartOverlay = (size: number, color: string) => (
    <Animated.View pointerEvents="none" style={[styles.heartOverlay, heartStyle]}>
      <Heart size={size} weight="fill" color={color} />
    </Animated.View>
  );

  return (
    <View style={{ backgroundColor: colors.surface }}>
      <View style={styles.header}>
        <Tap onPress={() => go.user(post.author.id)} accessibilityLabel={t('a11y.openProfile', { name })}>
          <Avatar url={post.author.avatar_url} name={name} size={40} />
        </Tap>
        <View style={styles.authorText}>
          <Tap feedback="none" onPress={() => go.user(post.author.id)} style={styles.nameTap} importantForAccessibility="no" accessibilityElementsHidden>
            <AppText variant="bodyStrong" weight="semibold" numberOfLines={1}>
              {post.author.username}
            </AppText>
          </Tap>
          <View style={styles.subline}>
            {post.topic ? (
              <Tap
                feedback="opacity"
                onPress={() => go.topic(post.topic!.slug)}
                hitSlop={6}
                accessibilityLabel={`${t('learn.topic')}: ${post.topic.name}`}
                style={styles.topicLink}
              >
                <AreaGlyph slug={post.topic.field} size={14} weight="fill" color={area.ink} />
                <AppText variant="caption" weight="semibold" numberOfLines={1} style={[styles.shrink, { color: area.ink }]}>
                  {post.topic.name}
                </AppText>
              </Tap>
            ) : null}
            {post.topic ? (
              <AppText variant="caption" tone="textTertiary" style={styles.dot}>
                ·
              </AppText>
            ) : null}
            <AppText variant="caption" tone="textTertiary" numberOfLines={1}>
              {relativeTime(post.created_at, lang)}
            </AppText>
          </View>
        </View>
        <Tap onPress={() => onMore(post)} accessibilityLabel={t('post.options')} style={styles.more}>
          <DotsThree size={24} weight="bold" color={colors.textSecondary} />
        </Tap>
      </View>

      {post.type === 'text' ? (
        colourBlock ? (
          <Tap feedback="none" onPress={onMediaPress} accessibilityLabel={caption} style={[styles.block, block(paint.bg, ledge)]}>
            <AreaGlyph slug={post.topic?.field} size={22} weight="fill" color={paint.fg} style={styles.blockGlyph} />
            <AppText variant="lead" weight="regular" style={[styles.blockText, { color: paint.text }]}>
              {caption}
            </AppText>
            {heartOverlay(72, colors.like)}
          </Tap>
        ) : (
          <Tap feedback="none" onPress={onMediaPress} accessibilityLabel={caption} style={styles.textBody}>
            <AppText variant="reading" numberOfLines={expanded ? undefined : 7}>
              {caption}
            </AppText>
            {!expanded ? (
              <Tap feedback="opacity" onPress={() => setExpanded(true)} hitSlop={8} style={styles.nameTap}>
                <AppText variant="label" weight="semibold" tone="textSecondary">
                  {t('common.more')}
                </AppText>
              </Tap>
            ) : null}
            {heartOverlay(72, colors.like)}
          </Tap>
        )
      ) : (
        <Tap
          feedback="none"
          onPress={onMediaPress}
          accessibilityLabel={post.type === 'reel' ? t('post.playReel') : caption || t('post.title')}
          style={[styles.media, { width, height: width / boxAspect(post) }]}
        >
          {post.status === 'processing' || !post.media?.url ? (
            <View style={[styles.processing, { backgroundColor: colors.elevated }]}>
              <AppText variant="caption" tone="textSecondary">
                {t('post.processing')}
              </AppText>
            </View>
          ) : (
            <PostMedia post={post} media={post.media} />
          )}
          {post.type === 'reel' ? <PlayMark seconds={post.media?.duration_seconds} /> : null}
          {heartOverlay(88, '#FFFFFF')}
        </Tap>
      )}

      <View style={styles.actions}>
        <Tap
          feedback="none"
          onPress={() => onLike(post, !post.liked_by_me)}
          {...likePop.press}
          accessibilityLabel={post.liked_by_me ? t('post.unlike') : t('post.like')}
          accessibilityState={{ selected: post.liked_by_me }}
          style={styles.action}
        >
          <Animated.View style={likePop.style}>
            <Heart size={ACTION} weight={post.liked_by_me ? 'fill' : 'regular'} color={post.liked_by_me ? colors.like : colors.text} />
          </Animated.View>
        </Tap>
        <Tap onPress={() => go.comments('posts', post.id)} accessibilityLabel={t('post.comment')} style={styles.action}>
          <ChatCircle size={ACTION} color={colors.text} />
        </Tap>
        <Tap onPress={() => void shareLink(post.share_url)} accessibilityLabel={t('common.share')} style={styles.action}>
          <PaperPlaneTilt size={ACTION - 1} color={colors.text} />
        </Tap>
        <View style={styles.flex} />
        <Tap
          feedback="none"
          onPress={() => onSave(post.id, !post.saved_by_me)}
          {...savePop.press}
          accessibilityLabel={post.saved_by_me ? t('post.unsave') : t('post.save')}
          accessibilityState={{ selected: post.saved_by_me }}
          style={styles.action}
        >
          <Animated.View style={savePop.style}>
            <BookmarkSimple size={ACTION} weight={post.saved_by_me ? 'fill' : 'regular'} color={post.saved_by_me ? colors.accent : colors.text} />
          </Animated.View>
        </Tap>
      </View>

      <View style={styles.below}>
        {post.like_count > 0 ? (
          <AppText variant="bodyStrong" weight="semibold">
            {t(countKey(post.like_count, 'post.likesOne', 'post.likes'), { n: compactNumber(post.like_count) })}
          </AppText>
        ) : null}
        {post.type !== 'text' && caption ? (
          <MoreText
            key={post.id}
            text={caption}
            lead={post.author.username}
            expanded={expanded}
            onToggle={() => setExpanded((e) => !e)}
            moreStyle={{ color: colors.textSecondary }}
          />
        ) : null}
        {post.comment_count > 0 ? (
          <Tap feedback="opacity" onPress={() => go.comments('posts', post.id)} hitSlop={6} style={styles.nameTap}>
            <AppText variant="body" tone="textSecondary">
              {t(countKey(post.comment_count, 'post.viewComment', 'post.viewComments'), { n: compactNumber(post.comment_count) })}
            </AppText>
          </Tap>
        ) : null}
      </View>
    </View>
  );
});

/**
 * The media box's shape: the picture's own shape between 4:5 and 1.91:1, so a portrait post never
 * takes over the screen. Reels are 9:16, so they always get the 4:5 box.
 */
function boxAspect(post: Post): number {
  const media = post.media;
  const own = media?.width && media?.height ? media.width / media.height : post.type === 'reel' ? 9 / 16 : 1;
  return Math.min(Math.max(own, TALLEST), WIDEST);
}

/**
 * The picture in its box. When filling the box would cut more than a thin strip, it shows whole
 * over a blurred copy of itself: posts here are often diagrams, slides and title cards, and a crop
 * can cut the words that matter. A pulsing block holds the box until the picture arrives; the box
 * has its final size from the start, so nothing moves when it does.
 */
function PostMedia({ post, media }: { post: Post; media: MediaView }) {
  const { colors } = useTheme();
  const [loaded, setLoaded] = useRecyclingState(false, [post.id]);
  const own = media.width && media.height ? media.width / media.height : post.type === 'reel' ? 9 / 16 : 1;
  const box = boxAspect(post);
  const crop = 1 - Math.min(own, box) / Math.max(own, box);
  const whole = crop > MAX_CROP;
  const source = post.type === 'reel' ? (media.thumbnail_url ?? undefined) : (media.url ?? undefined);
  const thumb = media.thumbnail_url ?? source;
  return (
    <>
      {loaded ? null : (
        <Pulse style={[StyleSheet.absoluteFill, { backgroundColor: colors.elevated }]}>{null}</Pulse>
      )}
      {whole && thumb ? (
        <>
          <Image source={{ uri: thumb }} style={styles.backdrop} contentFit="cover" blurRadius={24} recyclingKey={`${post.id}-backdrop`} />
          <View style={styles.backdropShade} />
        </>
      ) : null}
      <Image
        source={{ uri: source }}
        placeholder={media.thumbnail_url && post.type !== 'reel' ? { uri: media.thumbnail_url } : undefined}
        style={StyleSheet.absoluteFill}
        contentFit={whole ? 'contain' : 'cover'}
        transition={150}
        recyclingKey={post.id}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
      />
    </>
  );
}

/** A reel's poster: a play mark in the middle, the running time in the corner. */
function PlayMark({ seconds }: { seconds: number | null | undefined }) {
  return (
    <>
      <View pointerEvents="none" style={styles.playCenter}>
        <View style={styles.play}>
          <Play size={24} weight="fill" color="#FFFFFF" style={styles.playGlyph} />
        </View>
      </View>
      {seconds ? (
        <View pointerEvents="none" style={styles.duration}>
          <AppText variant="caption" weight="semibold" style={styles.onMedia}>
            {clock(seconds)}
          </AppText>
        </View>
      ) : null}
    </>
  );
}

/** 42 → "0:42", 754 → "12:34". Always Western digits, like every other number in the app. */
function clock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: layout.screenPadding, paddingRight: TARGET_INSET, paddingVertical: space.md, gap: space.md },
  authorText: { flex: 1, gap: space.xxs },
  nameTap: { alignSelf: 'flex-start' },
  subline: { flexDirection: 'row', alignItems: 'center' },
  topicLink: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  dot: { marginHorizontal: space.xs + space.xxs },
  more: { width: TARGET, height: TARGET, alignItems: 'center', justifyContent: 'center' },
  // Inset like a raised tile, so its ledge reads as depth and never as a stripe across the post.
  block: { minHeight: 168, marginHorizontal: layout.screenPadding, borderRadius: radius.lg, paddingHorizontal: space.xl, paddingVertical: space.xl, justifyContent: 'center', overflow: 'hidden' },
  blockGlyph: { position: 'absolute', top: space.lg, left: space.lg },
  blockText: { marginTop: space.lg },
  textBody: { paddingHorizontal: layout.screenPadding, paddingBottom: space.xs, gap: space.xs },
  media: { overflow: 'hidden' },
  processing: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // The blur runs past the box: a CSS blur (web) fades the image's own border to transparent.
  backdrop: { position: 'absolute', top: -space.x4, left: -space.x4, right: -space.x4, bottom: -space.x4 },
  backdropShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.25)' },
  playCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  play: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: ON_MEDIA, alignItems: 'center', justifyContent: 'center' },
  // A triangle's weight sits left of its box; nudged right it reads as centred.
  playGlyph: { marginLeft: space.xxs },
  duration: { position: 'absolute', right: space.sm, bottom: space.sm, height: 20, paddingHorizontal: space.sm, borderRadius: radius.xs, backgroundColor: ON_MEDIA, justifyContent: 'center' },
  onMedia: { color: '#FFFFFF' },
  heartOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: TARGET_INSET, paddingTop: space.xs, gap: space.xs },
  action: { width: TARGET, height: TARGET, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  below: { paddingHorizontal: layout.screenPadding, paddingTop: space.xxs, paddingBottom: space.lg, gap: space.xs },
});
