import { FlashList } from '@shopify/flash-list';
import { useScrollToTop , router } from 'expo-router';
import { useCallback, useRef } from 'react';
import { RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { useBlock, useFollow, useUser, useUserPosts } from '@/api/social';
import type { Post, Profile, XpSummary } from '@/api/types';
import { compactNumber, useLang, useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { confirm, showActions } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { ListFooter } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { CaretLeft, CaretRight, DotsThree, Flag, Gear, ImageGlyph, Lock, Prohibit } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { GridSkeleton, RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { PostTile } from '../explore/PostTile';
import { reportFlow } from '../social/menus';
import { Emblem } from '../xp/Emblem';
import { localName } from '../xp/xp-text';
import { Sheet } from '@/ui/Raised';
import { FadeInView } from '@/ui/TabSwap';
import { headerBand } from '@/ui/ScreenHeader';

const GAP = 2;

/** A profile, yours (tab) or someone else's (pushed). */
export function ProfileView({ userId, isTab }: { userId: string | undefined; isTab?: boolean }) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const user = useUser(userId);
  const profile = user.data;
  const locked = !!profile && profile.is_private && !profile.is_me && profile.follow_status !== 'accepted';
  const posts = useUserPosts(locked ? undefined : userId);
  const list = useRef(null);
  useScrollToTop(list);
  const size = Math.min(width, 720) / 3 - GAP;
  const renderItem = useCallback(
    ({ item }: { item: Post }) => (
      <FadeInView style={styles.cell}>
        <PostTile post={item} size={size} />
      </FadeInView>
    ),
    [size],
  );

  const top = (
    <View style={[styles.topBar, headerBand(colors, insets.top), { minHeight: insets.top + layout.headerHeight }]}>
      {isTab ? <View style={styles.spacer} /> : <IconButton icon={CaretLeft} label={t('a11y.back')} onPress={() => router.back()} />}
      <AppText variant="title" numberOfLines={1} style={styles.flex} accessibilityRole="header">
        {profile?.username ?? ''}
      </AppText>
      {profile?.is_me ? <IconButton icon={Gear} label={t('profile.settings')} onPress={go.settings} /> : profile ? <OtherMenu profile={profile} /> : null}
    </View>
  );

  if (user.isPending || !userId) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        {top}
        <RowsSkeleton rows={2} avatar />
      </View>
    );
  }
  if (user.isError || !profile) {
    const missing = user.error instanceof ApiError && user.error.status === 404;
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        {top}
        {missing ? <EmptyState icon={Prohibit} message={t('profile.unavailable')} /> : <ErrorState onRetry={() => void user.refetch()} />}
      </View>
    );
  }

  // Posts only: the Research tab showed published trails, which went with trails (14 Dec 2026).
  const header = (
    <View style={styles.headerWrap}>
      <ProfileHeader profile={profile} />
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {top}
      <FlashList
        ref={list}
        data={locked ? [] : posts.items}
        numColumns={3}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ItemSeparatorComponent={GridGap}
        ListEmptyComponent={
          locked ? (
            <EmptyState icon={Lock} title={t('profile.private')} message={t('profile.privateBody')} />
          ) : posts.isPending ? (
            <GridSkeleton rows={2} />
          ) : profile.is_me ? (
            <EmptyState icon={ImageGlyph} title={t('profile.noPostsTitle')} message={t('profile.noPostsMine')} />
          ) : (
            <EmptyState icon={ImageGlyph} message={t('profile.noPosts')} />
          )
        }
        onEndReached={posts.loadMore}
        ListFooterComponent={<ListFooter loading={posts.isFetchingNextPage} />}
        refreshControl={<RefreshControl refreshing={user.isRefetching} onRefresh={() => {
              tick();
              void Promise.all([user.refetch(), posts.refetch()]);
            }} tintColor={colors.accent} />}
      />
    </View>
  );
}

function GridGap() {
  return <View style={{ height: GAP }} />;
}

/**
 * Who they are, on one white sheet under the top bar (a hairline above it, the ledge under it): the
 * picture and counts, the name, level and bio, and the one action (edit, follow, following).
 */
function ProfileHeader({ profile }: { profile: Profile }) {
  const t = useT();
  const follow = useFollow();
  const name = profile.display_name ?? profile.username;
  const count = (value: number, label: string) => (
    <View style={styles.count}>
      <AppText variant="title">{compactNumber(value)}</AppText>
      <AppText variant="caption" tone="textSecondary">
        {label}
      </AppText>
    </View>
  );

  let action: React.ReactElement;
  if (profile.is_me) action = <Button label={t('profile.edit')} kind="secondary" block onPress={go.editProfile} />;
  else if (profile.follow_status === 'accepted')
    action = (
      <Button
        label={t('profile.followingButton')}
        kind="secondary"
        block
        onPress={async () => {
          if (await confirm({ title: t('profile.unfollowConfirm', { name: profile.username }), confirmLabel: t('profile.unfollow'), destructive: true }))
            follow.mutate({ user: profile, follow: false });
        }}
      />
    );
  else if (profile.follow_status === 'pending') action = <Button label={t('profile.requested')} kind="secondary" block onPress={() => follow.mutate({ user: profile, follow: false })} />;
  else action = <Button label={t('profile.follow')} block onPress={() => follow.mutate({ user: profile, follow: true, isPrivate: profile.is_private })} />;

  return (
    <Sheet style={styles.header}>
      <View style={styles.identity}>
        <Avatar url={profile.avatar_url} name={name} size={88} />
        <View style={styles.counts}>
          {count(profile.posts_count, t('profile.posts'))}
          {count(profile.followers_count, t('profile.followers'))}
          {count(profile.following_count, t('profile.following'))}
        </View>
      </View>
      <View style={styles.bio}>
        <AppText variant="bodyStrong">{name}</AppText>
        {profile.xp ? <LevelLine xp={profile.xp} mine={profile.is_me} /> : null}
        {profile.bio ? <AppText variant="body">{profile.bio}</AppText> : null}
      </View>
      {action}
    </Sheet>
  );
}

/** The emblem of the alias the person shows, then "Level 3 · Explorer". Yours opens Progress. */
function LevelLine({ xp, mine }: { xp: XpSummary; mine: boolean }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const text = (
    <AppText variant="label" weight="semibold" style={{ color: colors.highlightText }}>
      {t('xp.levelLine', { n: xp.level, alias: localName(xp.title, lang) })}
    </AppText>
  );
  const emblem = <Emblem slug={xp.title.slug} size={28} />;
  if (!mine)
    return (
      <View style={styles.levelLine}>
        {emblem}
        {text}
      </View>
    );
  return (
    <Tap onPress={go.progress} hitSlop={8} style={styles.levelLine} accessibilityLabel={t('xp.openProgress', { n: xp.level, xp: xp.total })}>
      {emblem}
      {text}
      <CaretRight size={12} weight="bold" color={colors.highlightText} />
    </Tap>
  );
}

function OtherMenu({ profile }: { profile: Profile }) {
  const t = useT();
  const block = useBlock();
  return (
    <IconButton
      icon={DotsThree}
      weight="bold"
      label={t('profile.options')}
      onPress={() =>
        showActions({
          actions: [
            { label: t('profile.reportAccount'), icon: Flag, destructive: true, onPress: () => reportFlow('user', profile.id) },
            {
              label: t('common.block'),
              icon: Prohibit,
              destructive: true,
              onPress: async () => {
                if (await confirm({ title: t('profile.blockConfirm', { name: profile.username }), confirmLabel: t('common.block'), destructive: true })) {
                  block.mutate({ userId: profile.id, block: true }, { onSuccess: () => router.back() });
                }
              },
            },
          ],
        })
      }
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  // The name, or the back glyph, starts on the 16 dp edge, and the gear ends on it.
  spacer: { width: layout.screenPadding - 6 - space.xs },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: space.xs },
  header: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, paddingBottom: space.lg, gap: space.md },
  // The page shows between the head's ledge and the grid.
  headerWrap: { paddingBottom: space.sm },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  counts: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
  count: { alignItems: 'center' },
  bio: { gap: 2 },
  levelLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', marginVertical: space.xxs },
  cell: { paddingHorizontal: GAP / 2 },
});
