import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { readableOn } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, minTouch, space, type Palette } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { CaretLeft, X } from './icons';

/**
 * THE header band, for every header in the app: the tabs' own headers and ScreenHeader. A solid
 * colour from the top of the screen (it holds the status bar's inset), with no border: the colour
 * alone sets the header apart from the page.
 */
export function headerBand(colors: Palette, insetTop: number): ViewStyle {
  // RD draws a fine rule under the header, as an editorial page does; light and dark have none.
  if (colors.headerRule) return { paddingTop: insetTop, backgroundColor: colors.header, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.headerRule };
  return { paddingTop: insetTop, backgroundColor: colors.header };
}

interface ScreenHeaderProps {
  title?: string;
  /** Show a back button (pushed screens) or a close button (modals). */
  leading?: 'back' | 'close' | 'none';
  onLeading?: () => void;
  right?: ReactNode;
  /** Skip the top safe-area inset (inside sheets). */
  noInset?: boolean;
  /** A coloured header (the paper's area): background and the colour of everything on it. */
  tint?: { bg: string; fg: string };
  /** A 44 dp bar instead of 52, for a page where reading space matters most (the paper). */
  compact?: boolean;
}

/**
 * The header of every pushed screen: back, a left-aligned title (17 semibold), up to two actions.
 * Glyphs sit on the 16 dp content edge. It draws the header band, or the page's own colour (`tint`).
 */
export function ScreenHeader({ title, leading = 'back', onLeading, right, noInset, tint, compact }: ScreenHeaderProps) {
  const colors = useColors();
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const goBack = onLeading ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  // A title that comes and goes with the scroll (the paper's) fades instead of popping; the last
  // one stays drawn while it fades out.
  const reduced = useReducedMotion();
  const [shownTitle, setShownTitle] = useState(title ?? '');
  if (title && title !== shownTitle) setShownTitle(title);
  const titleOpacity = useSharedValue(title ? 1 : 0);
  useEffect(() => {
    titleOpacity.set(reduced ? (title ? 1 : 0) : withTiming(title ? 1 : 0, { duration: 180 }));
  }, [title, reduced, titleOpacity]);
  const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.get() }));

  return (
    <View
      style={tint ? [styles.tinted, { paddingTop: noInset ? 0 : insets.top, backgroundColor: tint.bg }] : headerBand(colors, noInset ? 0 : insets.top)}
    >
      {/* A coloured header is the same light block in both themes: the clock and icons above it follow its colour. */}
      {tint ? <StatusBar style={readableOn(tint.bg) === '#000000' ? 'dark' : 'light'} /> : null}
      <View style={[styles.row, compact ? styles.rowCompact : null]}>
        {leading === 'none' ? (
          <View style={styles.spacer} />
        ) : (
          <IconButton icon={leading === 'back' ? CaretLeft : X} color={tint?.fg} label={t(leading === 'back' ? 'a11y.back' : 'common.close')} onPress={goBack} />
        )}
        <Animated.View style={[styles.title, titleStyle]} accessibilityElementsHidden={!title} importantForAccessibility={title ? 'auto' : 'no-hide-descendants'}>
          <AppText variant="lead" numberOfLines={1} style={tint ? { color: tint.fg } : null} accessibilityRole="header">
            {title ? title : shownTitle}
          </AppText>
        </Animated.View>
        <View style={styles.right}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tinted: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'transparent' },
  // A 44 dp target around a 24 dp glyph: 6 dp of padding puts the glyph on the 16 dp edge.
  row: { height: layout.headerHeight, flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.screenPadding - 10 },
  rowCompact: { height: minTouch },
  // With no back button the title starts on the 16 dp edge too.
  spacer: { width: 6 },
  title: { flex: 1, marginLeft: space.xs },
  right: { flexDirection: 'row', alignItems: 'center' },
});
