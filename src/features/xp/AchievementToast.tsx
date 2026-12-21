import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dismissAchievement, useAchievement, type Achievement, type XpReason } from '@/api/xp';
import { useT, type MessageKey } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ProgressBar } from '@/ui/ProgressBar';
import { Tap } from '@/ui/Tap';
import { useCountUp } from '@/ui/useCountUp';
import { Emblem } from './Emblem';
import { block } from '@/ui/Raised';

const SHOW_MS = 3600;
/** The bar waits for the toast to land before it fills. */
const FILL_DELAY = 260;

const REASON: Record<XpReason, MessageKey> = {
  lesson: 'xp.reason.lesson',
  halfway: 'xp.reason.halfway',
  course: 'xp.reason.course',
};

/**
 * XP paid by a lesson or a course, shown as an achievement rather than a system message: the level's
 * emblem, "+30 XP" counting up in gold, what paid it, and the bar to the next level filling from
 * where you were, on a slate card standing on its near-black ledge (the banner tile's look). It
 * drops in under the screen's header, so it never covers a lesson's controls at the bottom, and
 * leaves on its own (a tap sends it away sooner). A level-up gets the
 * celebration dialog instead, except mid-session, where this notice names the level and the
 * dialog waits for the results.
 */
export function AchievementToast() {
  const current = useAchievement((s) => s.current);
  if (!current) return null;
  // Keyed by award, so a second one in a row plays again.
  return <Card key={current.id} achievement={current} />;
}

function Card({ achievement }: { achievement: Achievement }) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const amount = useCountUp(achievement.awarded, { from: 0, duration: 500, delay: FILL_DELAY });
  const { band, reason, reachedLevel } = achievement;
  const title = t('xp.gained', { n: achievement.awarded });
  const remaining = band ? t('xp.toNext', { n: band.left, level: band.nextLevel }) : null;
  const why = reachedLevel ? t('xp.levelReached', { n: reachedLevel }) : reason ? t(REASON[reason]) : null;

  useEffect(() => {
    const timer = setTimeout(dismissAchievement, SHOW_MS);
    AccessibilityInfo.announceForAccessibility([title, why, remaining].filter(Boolean).join('. '));
    return () => clearTimeout(timer);
  }, [title, why, remaining]);

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + layout.headerHeight + space.sm }]}>
      <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(160)} style={styles.lane}>
        <Tap feedback="none" onPress={dismissAchievement} accessibilityLabel={title} style={[styles.card, block(colors.bannerFace, colors.bannerEdge)]}>
          <Emblem slug={achievement.levelSlug} level={achievement.level} size={40} />
          <View style={styles.body}>
            <View style={styles.line}>
              <AppText variant="title" style={{ color: colors.highlight }}>
                {t('xp.gained', { n: amount })}
              </AppText>
              {why ? (
                <AppText variant="label" weight="semibold" numberOfLines={1} style={[styles.reason, { color: colors.onBanner }]}>
                  {why}
                </AppText>
              ) : null}
            </View>
            {band ? (
              <>
                <ProgressBar value={band.to} from={band.from} delay={FILL_DELAY} color={colors.highlight} track={colors.bannerTrack} />
                <AppText variant="caption" style={{ color: colors.onBanner }}>
                  {remaining}
                </AppText>
              </>
            ) : null}
          </View>
        </Tap>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: layout.screenPadding, right: layout.screenPadding, alignItems: 'center' },
  lane: { alignSelf: 'stretch', alignItems: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    width: '100%',
    maxWidth: 480,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  body: { flex: 1, gap: space.xs + space.xxs },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  reason: { flex: 1, textAlign: 'right' },
});
