import { useEffect, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import type { TitleRef } from '@/api/types';
import { dismissLevelUp, useLevelUp, useMyXp, useSetTitle } from '@/api/xp';
import { useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Confetti } from './Confetti';
import { Emblem } from './Emblem';
import { localName } from './xp-text';
import { EDGE } from '@/ui/Raised';
import { useDialogMotion } from '@/ui/usePresence';

const EMBLEM_SIZE = 112;

/**
 * The level-up moment: a centred dialog with the new alias's emblem, which springs in from small
 * while one burst of confetti rises from it. With reduced motion on, it simply appears. Mounted
 * once at the root; onXpGain opens it, and a practice session holds it until its results.
 *
 * Most people show their level's alias automatically, so the new one is already on their profile;
 * someone who picked another alias is offered the new one instead.
 */
export function LevelUpCelebration() {
  const pending = useLevelUp((s) => s.pending);
  const held = useLevelUp((s) => s.held);
  // The last level-up stays drawn while the dialog fades away, so closing animates like opening.
  const [shown, setShown] = useState(pending);
  if (pending && pending !== shown) setShown(pending);
  const motion = useDialogMotion(!!pending && !held);
  const current = pending ?? shown;
  if (!motion.mounted || !current) return null;
  // Keyed by level, so a second level-up in a row plays again.
  return <Celebration key={current.level} level={current.level} title={current.title} motion={motion} />;
}

function Celebration({ level, title, motion }: { level: number; title: TitleRef; motion: ReturnType<typeof useDialogMotion> }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const reduced = useReducedMotion();
  const mine = useMyXp();
  const setTitle = useSetTitle();
  const automatic = mine.data?.title_is_automatic ?? true;
  const alias = localName(title, lang);
  // The emblem's centre in the panel, measured, so the burst starts there in either language.
  const [origin, setOrigin] = useState<number | null>(null);

  // The badge's entrance: from small and a little turned, a spring to rest.
  const pop = useSharedValue(reduced ? 1 : 0.4);
  useEffect(() => {
    if (!reduced) pop.set(withDelay(80, withSpring(1, { damping: 9, stiffness: 170 })));
  }, [reduced, pop]);
  const popStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get() * 1.6), transform: [{ scale: pop.get() }, { rotate: `${(1 - pop.get()) * -18}deg` }] }));

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(t('xp.levelUpA11y', { n: level, alias }));
  }, [t, level, alias]);

  const seeProgress = () => {
    dismissLevelUp();
    go.progress();
  };

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={dismissLevelUp}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, motion.scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismissLevelUp} accessibilityLabel={t('common.close')} />
      </Animated.View>
      <View style={styles.center} pointerEvents="box-none">
        {/* No radius on this wrapper, so nothing clips the burst. */}
        <View style={styles.stage} pointerEvents="box-none">
          <Animated.View
            accessibilityViewIsModal
            style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.edge }, motion.card]}
          >
            <AppText variant="title" align="center" accessibilityRole="header">
              {t('xp.congrats')}
            </AppText>
            <Animated.View style={[styles.emblem, popStyle]} onLayout={(e) => setOrigin(e.nativeEvent.layout.y + e.nativeEvent.layout.height / 2)}>
              <Emblem slug={title.slug} level={level} size={EMBLEM_SIZE} />
            </Animated.View>
            <AppText variant="meta" align="center" style={{ color: colors.highlightText }}>
              {t('xp.levelN', { n: level })}
            </AppText>
            <AppText variant="display" align="center" style={styles.alias}>
              {alias}
            </AppText>
            <AppText variant="body" tone="textSecondary" align="center">
              {automatic ? t('xp.levelUpShown') : t('xp.levelUpBody')}
            </AppText>
            <View style={styles.actions}>
              {automatic ? (
                <>
                  <Button label={t('learn.continueLearning')} block onPress={dismissLevelUp} />
                  <Button label={t('xp.seeProgress')} kind="ghost" block onPress={seeProgress} />
                </>
              ) : (
                <>
                  <Button label={t('xp.showIt')} block loading={setTitle.isPending} onPress={() => setTitle.mutate(null, { onSettled: dismissLevelUp })} />
                  <Button label={t('xp.notNow')} kind="ghost" block onPress={dismissLevelUp} />
                </>
              )}
            </View>
          </Animated.View>
          {!reduced && origin !== null ? (
            <View style={[styles.burst, { top: origin }]} pointerEvents="none">
              <Confetti seed={level} />
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: layout.screenPadding },
  stage: { width: '100%', maxWidth: 340 },
  // Raised like every white panel: a 1.5 dp edge and the 3 dp ledge under it.
  panel: {
    borderRadius: radius.md,
    borderWidth: EDGE.side,
    borderBottomWidth: EDGE.bottom,
    paddingHorizontal: space.xl,
    paddingTop: space.xxl,
    paddingBottom: space.lg,
  },
  emblem: { alignSelf: 'center', marginTop: space.lg, marginBottom: space.md },
  alias: { marginTop: space.xxs, marginBottom: space.xs },
  actions: { gap: space.xs, marginTop: space.xl },
  burst: { position: 'absolute', left: '50%', width: 0, height: 0 },
});
