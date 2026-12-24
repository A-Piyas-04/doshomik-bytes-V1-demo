import { usePathname } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useMe } from '@/api/social';
import { UploadBanner } from '@/features/create/UploadBanner';
import { useT, type MessageKey } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { BookOpen, Flask, House, MagnifyingGlass, type IconComponent } from '@/ui/icons';
import { usePop } from '@/ui/Pop';
import { Tap } from '@/ui/Tap';
import { OfflineBanner } from './OfflineBanner';
import { setTabBarHidden, tabBarHidden } from './tabBarScroll';

const TABS: Record<string, { label: MessageKey; icon?: IconComponent }> = {
  '(home)': { label: 'tab.home', icon: House },
  '(learn)': { label: 'tab.learn', icon: BookOpen },
  '(explore)': { label: 'tab.explore', icon: MagnifyingGlass },
  '(research)': { label: 'tab.research', icon: Flask },
  '(profile)': { label: 'tab.profile' },
};

/** A practice session is a focused task with its own close button and a footer action: no tab bar under it. */
const FOCUSED = /\/practice\/session$/;

/**
 * Pages the bar floats over instead of taking space from, so it can slide away as you read
 * (shell/tabBarScroll). They keep its height clear at their own end. The section videos cover the
 * tabs, and count so the paper under them keeps its size.
 */
const FLOATING = /^\/(paper|breakdown)\/[^/]+$/;

/**
 * The bottom bar: five tabs with labels (icons alone make people guess). The active tab gets the
 * filled icon and a full-strength semibold label; the others are outlines in the tertiary tone.
 * Every glyph is 24 dp, 4 dp above its label; a press dips the glyph. The one rule on top is the
 * soft divider: posts share the bar's surface colour, and without it the two would run together.
 * The reels feed and the single-reel viewer are pages over the tabs, so they cover it; a practice
 * session hides it (the session's footer takes the bottom inset instead).
 */
export function BrandTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useColors();
  const t = useT();
  const me = useMe();
  const pathname = usePathname();
  const active = colors.text;
  const idle = colors.textTertiary;
  const floating = FLOATING.test(pathname);
  const height = layout.tabBarHeight + insets.bottom;
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: tabBarHidden.get() * height }] }));
  // Any other page has its bar.
  useEffect(() => {
    if (!floating) setTabBarHidden(false);
  }, [floating]);

  if (FOCUSED.test(pathname)) {
    return (
      <View>
        <UploadBanner />
        <OfflineBanner />
      </View>
    );
  }

  return (
    // Reaching a tab with the keyboard (web) brings the bar back.
    <Animated.View onFocus={() => setTabBarHidden(false)} style={[floating ? styles.floating : null, slide]}>
      <UploadBanner />
      <OfflineBanner />
      <View
        style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: insets.bottom }]}
      >
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const tint = focused ? active : idle;
          const Icon = tab.icon;
          return (
            <TabButton
              key={route.key}
              label={t(tab.label)}
              focused={focused}
              tint={tint}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            >
              {Icon ? (
                <Icon size={24} color={tint} weight={focused ? 'fill' : 'regular'} />
              ) : (
                <View style={[styles.avatarRing, { borderColor: focused ? active : 'transparent' }]}>
                  <Avatar url={me.data?.avatar_url} name={me.data?.display_name ?? me.data?.username ?? '?'} size={24} />
                </View>
              )}
            </TabButton>
          );
        })}
      </View>
    </Animated.View>
  );
}

interface TabButtonProps {
  label: string;
  focused: boolean;
  tint: string;
  onPress: () => void;
  onLongPress: () => void;
  children: ReactNode;
}

function TabButton({ label, focused, tint, onPress, onLongPress, children }: TabButtonProps) {
  const pop = usePop();
  return (
    <Tap
      onPress={onPress}
      onLongPress={onLongPress}
      {...pop.press}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      feedback="none"
      style={styles.tab}
    >
      <Animated.View style={pop.style}>{children}</Animated.View>
      <AppText variant="micro" weight={focused ? 'semibold' : 'medium'} style={{ color: tint }} numberOfLines={1}>
        {label}
      </AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, height: layout.tabBarHeight, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  // The ring sits outside the 24 dp picture without growing its box, so every label lines up.
  avatarRing: { borderWidth: 1.5, borderRadius: 14, padding: 1, margin: -2.5 },
});
