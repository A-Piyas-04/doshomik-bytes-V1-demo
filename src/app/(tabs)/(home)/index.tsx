import { useScrollToTop } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CreateMenu } from '@/features/home/CreateMenu';
import { HomeHeader } from '@/features/home/HomeHeader';
import type { ScrollableHandle } from '@/features/research/ResearchHome';
import { FeedPane } from '@/features/social/FeedPane';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';

/**
 * Home: the header (Create, the wordmark, Reels and Notifications), then the feed. Research has
 * its own tab and Reels its own page (owner, 5 Dec 2026), so Home holds one thing. Tapping the
 * Home tab again scrolls the feed to the top.
 */
export default function HomeScreen() {
  const colors = useColors();
  const [creating, setCreating] = useState(false);
  const feedRef = useRef<ScrollableHandle>(null);
  const proxy = useRef({ scrollToTop: () => feedRef.current?.scrollToTop() });
  useScrollToTop(proxy);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <HomeHeader onCreate={() => setCreating(true)} />
      <FeedPane ref={feedRef} onOpenResearch={go.research} />
      <CreateMenu visible={creating} onClose={() => setCreating(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
