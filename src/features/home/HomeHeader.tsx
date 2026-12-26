import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnreadCount } from '@/api/social';
import { useT } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { go } from '@/shell/nav';
import { useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Bell, FilmSlate, PlusSquare, type IconComponent } from '@/ui/icons';
import { usePop } from '@/ui/Pop';
import { headerBand } from '@/ui/ScreenHeader';
import { Tap } from '@/ui/Tap';

const LOCKUPS = {
  dark: { en: require('../../../assets/brand/lockup-en-light.png'), bn: require('../../../assets/brand/lockup-bn-light.png') },
  light: { en: require('../../../assets/brand/lockup-en.png'), bn: require('../../../assets/brand/lockup-bn.png') },
  // RD: the brand's own artwork, unchanged: the light lockup on parchment.
  rd: { en: require('../../../assets/brand/lockup-en.png'), bn: require('../../../assets/brand/lockup-bn.png') },
};
/** The EN lockup is wide and short, the BN one taller; size both to the same visual weight. */
const SIZE = { en: { width: 104, height: 28 }, bn: { width: 71, height: 33 } };

/** Every control is a 44 dp target; the glyphs share one size and one weight. */
const TARGET = 44;
const GLYPH = 24;
/** Both sides take the width of the wider (Reels and Notifications), so the wordmark sits in the true middle. */
const SIDE = TARGET * 2 + space.xs;

/**
 * Home's header: Create on the left, the wordmark in the middle (in the app's language), Reels and
 * Notifications on the right. Reels is a page of its own, opened from here (owner, 5 Dec 2026:
 * Research took its place in the tab bar). The language is chosen in Settings only (owner, the
 * same day: the switch left the header). Glyphs line up with the 16 dp content edge; the
 * shared header band sets it apart from the feed.
 */
export function HomeHeader({ onCreate }: { onCreate: () => void }) {
  const { scheme, colors } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const lang = usePrefs((s) => s.lang);
  const unread = useUnreadCount();
  const count = unread.data ?? 0;

  return (
    <View style={headerBand(colors, insets.top)}>
      <View style={styles.row}>
        <View style={styles.side}>
          <HeaderIcon icon={PlusSquare} label={t('header.create')} onPress={onCreate} />
        </View>
        <Image source={LOCKUPS[scheme][lang]} style={SIZE[lang]} contentFit="contain" accessibilityLabel="Doshomik Bytes" accessibilityRole="header" />
        <View style={[styles.side, styles.right]}>
          <HeaderIcon icon={FilmSlate} label={t('header.reels')} onPress={go.reels} />
          <HeaderIcon icon={Bell} label={count > 0 ? t('header.notificationsUnread', { n: count }) : t('header.notifications')} onPress={go.notifications} badge={count} />
        </View>
      </View>
    </View>
  );
}

/** A header glyph that dips while pressed, with an unread count on its top-right corner. */
function HeaderIcon({ icon: Icon, label, onPress, badge = 0 }: { icon: IconComponent; label: string; onPress: () => void; badge?: number }) {
  const { colors } = useTheme();
  const pop = usePop();
  return (
    <Tap feedback="none" onPress={onPress} {...pop.press} accessibilityLabel={label} hitSlop={4} style={styles.target}>
      <Animated.View style={pop.style}>
        <Icon size={GLYPH} color={colors.text} />
      </Animated.View>
      {badge > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.alert, borderColor: colors.header }]} pointerEvents="none">
          <AppText variant="micro" weight="bold" style={styles.badgeText}>
            {badge > 9 ? '9+' : String(badge)}
          </AppText>
        </View>
      ) : null}
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    height: layout.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding - (TARGET - GLYPH) / 2,
  },
  side: { width: SIDE, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  right: { justifyContent: 'flex-end' },
  target: { width: TARGET, height: TARGET, alignItems: 'center', justifyContent: 'center' },
  // Anchored at its left edge over the bell's upper right, so "9+" grows outwards, not over it.
  badge: {
    position: 'absolute',
    top: 5,
    left: TARGET / 2 + 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 3,
    borderRadius: radius.xs,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, lineHeight: 12 },
});
