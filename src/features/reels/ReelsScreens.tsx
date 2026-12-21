import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePost, useReels } from '@/api/social';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { Camera, CaretLeft, FilmSlate } from '@/ui/icons';
import { ReelPager } from './ReelPager';

const WHITE = '#FFFFFF';

/**
 * The reels feed: every visible reel, newest first, full screen. A page of its own over the tabs,
 * opened from Home's header (owner, 5 Dec 2026: it was a tab; Research took its place), with Back
 * at the top left.
 */
export function ReelsFeed() {
  const t = useT();
  const reels = useReels();
  // Video is dark whatever the theme: light status-bar icons while the feed is on screen.
  const statusBar = <StatusBar style="light" />;

  if (reels.isPending) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={WHITE} />
        <ReelsHeader />
        {statusBar}
      </View>
    );
  }
  if (!reels.items.length) {
    return (
      <View style={[styles.root, styles.center]}>
        <FilmSlate size={36} color="rgba(255,255,255,0.6)" />
        <AppText variant="body" style={[styles.white, styles.emptyText]} align="center">
          {reels.isError ? t('common.errorTitle') : t('reels.empty')}
        </AppText>
        {reels.isError ? <Button label={t('common.retry')} kind="secondary" size="sm" onPress={() => void reels.refetch()} /> : <Button label={t('reels.create')} size="sm" onPress={() => go.create('reel')} />}
        <ReelsHeader />
        {statusBar}
      </View>
    );
  }
  return (
    <>
      <ReelPager posts={reels.items} onEndReached={reels.loadMore} header={({ mute }) => <ReelsHeader mute={mute} />} />
      {statusBar}
    </>
  );
}

/**
 * Back, then the title at the size of the tabs' titles, with the sound switch and "post a reel" on
 * the right. No bar behind it: the pager's top scrim keeps it readable on any frame.
 */
function ReelsHeader({ mute }: { mute?: ReactNode }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, styles.viewerHeader, { paddingTop: insets.top, height: insets.top + layout.headerHeight }]} pointerEvents="box-none">
      <View style={styles.titleRow} pointerEvents="box-none">
        <IconButton icon={CaretLeft} size={26} color={WHITE} label={t('a11y.back')} onPress={leave} style={styles.glyphShadow} />
        <AppText variant="display" accessibilityRole="header" style={[styles.white, styles.textShadow]}>
          {t('tab.reels')}
        </AppText>
      </View>
      <View style={styles.actions}>
        {mute}
        <IconButton icon={Camera} size={26} color={WHITE} label={t('reels.create')} onPress={() => go.create('reel')} style={styles.glyphShadow} />
      </View>
    </View>
  );
}

/** Back to where the feed was opened from, or Home when it was opened by a link. */
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** One reel, full screen, opened from a post, Explore or Learn first. */
export function ReelViewer({ id }: { id: string }) {
  const t = useT();
  const post = usePost(id);
  const back = (mute?: ReactNode) => <ViewerHeader mute={mute} onBack={leave} label={t('a11y.back')} />;
  if (!post.data) {
    return (
      <View style={[styles.root, styles.center]}>
        {post.isError ? (
          <AppText variant="body" style={styles.white}>
            {t('post.unavailable')}
          </AppText>
        ) : (
          <ActivityIndicator color={WHITE} />
        )}
        {back()}
        <StatusBar style="light" />
      </View>
    );
  }
  return (
    <>
      <ReelPager posts={[post.data]} header={({ mute }) => back(mute)} />
      <StatusBar style="light" />
    </>
  );
}

function ViewerHeader({ mute, onBack, label }: { mute?: ReactNode; onBack: () => void; label: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, styles.viewerHeader, { paddingTop: insets.top, height: insets.top + layout.headerHeight }]} pointerEvents="box-none">
      <IconButton icon={CaretLeft} size={26} color={WHITE} label={label} onPress={onBack} style={styles.glyphShadow} />
      <View style={styles.actions}>{mute}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', gap: space.md },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: layout.screenPadding,
    paddingRight: space.md,
  },
  viewerHeader: { paddingLeft: space.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  white: { color: WHITE },
  textShadow: { textShadowColor: 'rgba(0, 0, 0, 0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  glyphShadow: { filter: 'drop-shadow(0px 1px 3px rgba(0, 0, 0, 0.45))' },
  emptyText: { maxWidth: 260 },
});
