import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';
import { RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useDeletePost, useFeed, useMe, useSuggestions, useToggleLike, useToggleSavePost } from '@/api/social';
import type { Post } from '@/api/types';
import { useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { ListFooter } from '@/ui/Bits';
import { Users } from '@/ui/icons';
import { SheetGap } from '@/ui/Raised';
import { Bone, Pulse } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import type { ScrollableHandle } from '../research/ResearchHome';
import { postMenu } from './menus';
import { PostCard } from './PostCard';
import { SuggestedPeople } from './SuggestedPeople';
import { AreaRail } from '../home/AreaRail';

/**
 * Home's feed: posts from people you follow, newest first (no algorithmic feed in v1). Each post is
 * a white sheet with `SheetGap` between them. Above the first: the area rail (a sheet on its
 * ledge), then the page, with suggested people on it while the feed is short.
 */
export const FeedPane = forwardRef<ScrollableHandle, { onOpenResearch: () => void }>(function FeedPane({ onOpenResearch }, ref) {
  const t = useT();
  const colors = useColors();
  const feed = useFeed();
  const suggestions = useSuggestions();
  const me = useMe();
  const like = useToggleLike();
  const save = useToggleSavePost();
  const remove = useDeletePost();
  const listRef = useRef<FlashListRef<Post>>(null);

  useImperativeHandle(ref, () => ({ scrollToTop: () => listRef.current?.scrollToOffset({ offset: 0, animated: true }) }), []);

  const onLike = useCallback((post: Post, value: boolean) => like.mutate({ post, like: value }), [like]);
  const onSave = useCallback((id: string, value: boolean) => save.mutate({ id, save: value }), [save]);
  const onMore = useCallback((post: Post) => postMenu(post, post.author.id === me.data?.id, (id) => remove.mutate(id)), [me.data?.id, remove]);
  const renderItem = useCallback(({ item }: { item: Post }) => <PostCard post={item} onLike={onLike} onSave={onSave} onMore={onMore} />, [onLike, onSave, onMore]);
  const suggest = feed.items.length < 5 && !feed.isPending && !!suggestions.data?.length;

  let empty: React.ReactElement;
  if (feed.isPending) empty = <FeedSkeleton />;
  else if (feed.isError) empty = <ErrorState onRetry={() => void feed.refetch()} />;
  else
    empty = (
      <EmptyState
        icon={Users}
        title={t('feed.emptyTitle')}
        message={t('feed.emptyBody')}
        actionLabel={t('feed.openResearch')}
        onAction={onOpenResearch}
        secondaryLabel={t('feed.explore')}
        onSecondary={go.explore}
      />
    );

  return (
    <FlashList
      ref={listRef}
      data={feed.items}
      renderItem={renderItem}
      keyExtractor={(item) => item.id}
      getItemType={(item) => item.type}
      ItemSeparatorComponent={SheetGap}
      ListHeaderComponent={
        <View>
          <AreaRail />
          {suggest ? <SuggestedPeople /> : null}
          {/* The page under the rail (the suggestions band is page already), then the hairline that starts the first post. */}
          {feed.items.length ? <View style={[suggest ? styles.startLine : styles.start, { borderBottomColor: colors.border }]} /> : null}
        </View>
      }
      ListEmptyComponent={empty}
      onEndReached={feed.loadMore}
      onEndReachedThreshold={1.5}
      ListFooterComponent={<ListFooter loading={feed.isFetchingNextPage} done={!feed.hasNextPage && feed.items.length > 3} doneLabel={t('feed.caughtUp')} />}
      refreshControl={<RefreshControl refreshing={feed.isRefetching && !feed.isFetchingNextPage} onRefresh={() => {
            tick();
            void feed.refetch();
          }} tintColor={colors.accent} colors={[colors.accent]} />}
    />
  );
});

/** The post card's own shape: author row, a 4:5 media box, the action row, two lines of text. */
function FeedSkeleton() {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const media = Math.min(width, 640) * 1.25;
  return (
    <Pulse style={styles.skeleton}>
      {[0, 1].map((i) => (
        <View key={i} style={{ backgroundColor: colors.surface }}>
          <View style={styles.skeletonHeader}>
            <Bone width={40} height={40} round />
            <View style={styles.skeletonLines}>
              <Bone width="36%" height={12} />
              <Bone width="52%" height={10} />
            </View>
          </View>
          <Bone width="100%" height={media} style={styles.square} />
          <View style={styles.skeletonActions}>
            <Bone width={26} height={26} />
            <Bone width={26} height={26} />
            <Bone width={26} height={26} />
          </View>
          <View style={styles.skeletonText}>
            <Bone width="24%" height={12} />
            <Bone width="80%" height={12} />
          </View>
        </View>
      ))}
    </Pulse>
  );
}

const styles = StyleSheet.create({
  start: { height: space.md + 1, borderBottomWidth: 1 },
  startLine: { height: 1, borderBottomWidth: 1 },
  skeleton: { gap: space.sm },
  skeletonHeader: { flexDirection: 'row', gap: space.md, alignItems: 'center', paddingHorizontal: layout.screenPadding, paddingVertical: space.md + 2 },
  skeletonLines: { flex: 1, gap: space.sm },
  square: { borderRadius: 0 },
  // The card's 26 dp glyphs in 44 dp targets, 4 dp apart.
  skeletonActions: { flexDirection: 'row', gap: 44 + space.xs - 26, paddingHorizontal: layout.screenPadding, paddingTop: space.xs + 9, paddingBottom: 9 + space.xxs },
  skeletonText: { gap: space.sm, paddingHorizontal: layout.screenPadding, paddingBottom: space.lg },
});
