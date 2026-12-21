import { Tabs } from 'expo-router/js-tabs';
import { BrandTabBar } from '@/shell/BrandTabBar';
import { useColors } from '@/theme/theme';

/**
 * Home · Learn · Explore · Research · Profile. Each tab has its own stack with shared screens.
 * Research took Reels' place on 5 Dec 2026 (owner); Reels is a page of its own (`app/reels.tsx`),
 * opened from Home's header.
 */
export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      tabBar={(props) => <BrandTabBar {...props} />}
      backBehavior="history"
      // Switching tabs shifts the new tab in from the side it sits on and fades the old one out
      // (owner, 14 Dec 2026: smooth transitions everywhere). Explore was left out at the owner's word.
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg }, animation: 'shift' }}
    >
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="(learn)" />
      <Tabs.Screen name="(explore)" options={{ animation: 'none' }} />
      <Tabs.Screen name="(research)" />
      <Tabs.Screen name="(profile)" />
    </Tabs>
  );
}
