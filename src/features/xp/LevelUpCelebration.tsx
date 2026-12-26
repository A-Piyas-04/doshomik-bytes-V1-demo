import { useEffect, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Polygon } from 'react-native-svg';
import type { TitleRef } from '@/api/types';
import { dismissLevelUp, useLevelUp, useMyXp, useSetTitle } from '@/api/xp';
import { useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { useToneBlock } from '@/theme/area';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Confetti } from './Confetti';
import { Emblem } from './Emblem';
import { localName } from './xp-text';
import { EDGE } from '@/ui/Raised';
import { useDialogMotion } from '@/ui/usePresence';

const EMBLEM_SIZE = 108;
/** The square the amber rays behind the emblem fill; the panel keeps it clear of the text. */
const RAYS = 164;

/**
 * The level-up moment: a centred dialog with the new alias's emblem, standing in depth, which rises
 * from below and springs to full size while a ring of solid amber rays opens behind it and one small
 * burst of confetti rises from it. Then the level, the alias, and that the alias is now yours. It is
 * short and never waits on you: a tap anywhere closes it. With reduced motion on, it simply appears.
 * Mounted once at the root; onXpGain opens it, and a practice session holds it until its results.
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
  const amber = useToneBlock('highlight');
  const reduced = useReducedMotion();
  const mine = useMyXp();
  const setTitle = useSetTitle();
  const automatic = mine.data?.title_is_automatic ?? true;
  const alias = localName(title, lang);
  // The emblem's centre in the panel, measured, so the burst starts there in either language.
  const [origin, setOrigin] = useState<number | null>(null);

  // The badge's entrance: up from below and from small, a little turned, a spring to rest. The rays
  // open behind it a beat later and turn a few degrees as they settle.
  const pop = useSharedValue(reduced ? 1 : 0.4);
  const rays = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    pop.set(withDelay(80, withSpring(1, { damping: 10, stiffness: 170 })));
    rays.set(withDelay(220, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })));
  }, [reduced, pop, rays]);
  const popStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.get() * 1.6),
    transform: [{ translateY: (1 - pop.get()) * 40 }, { scale: pop.get() }, { rotate: `${(1 - pop.get()) * -14}deg` }],
  }));
  const rayStyle = useAnimatedStyle(() => ({ opacity: rays.get(), transform: [{ scale: 0.6 + 0.4 * rays.get() }, { rotate: `${rays.get() * 12}deg` }] }));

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
            <View style={styles.emblem} onLayout={(e) => setOrigin(e.nativeEvent.layout.y + e.nativeEvent.layout.height / 2)}>
              <Animated.View style={[styles.rays, rayStyle]} pointerEvents="none">
                <Rays color={amber.face} edge={amber.back} />
              </Animated.View>
              <Animated.View style={popStyle}>
                <Emblem slug={title.slug} level={level} size={EMBLEM_SIZE} depth cast={colors.edge} />
              </Animated.View>
            </View>
            <AppText variant="meta" align="center" style={{ color: colors.highlightText }}>
              {t('xp.levelN', { n: level })}
            </AppText>
            <AppText variant="display" align="center" style={styles.alias}>
              {alias}
            </AppText>
            <View style={[styles.newAlias, { backgroundColor: amber.face, borderColor: amber.edge }]}>
              <AppText variant="micro" style={{ color: amber.text }}>
                {t('xp.newAlias')}
              </AppText>
            </View>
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
  emblem: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', width: RAYS, height: RAYS, marginTop: space.xs, marginBottom: space.xs },
  rays: { position: 'absolute', width: RAYS, height: RAYS, top: 0, left: 0 },
  alias: { marginTop: space.xxs },
  newAlias: { alignSelf: 'center', borderRadius: radius.xs, borderWidth: 1, borderBottomWidth: 2, paddingHorizontal: space.sm, paddingVertical: 2, marginTop: space.xs, marginBottom: space.sm },
  actions: { gap: space.xs, marginTop: space.xl },
  burst: { position: 'absolute', left: '50%', width: 0, height: 0 },
});

/**
 * Twelve solid amber rays round the emblem, alternating the block's face and its full amber, with
 * no glow and no fade: the reward colour, drawn as a printed sunburst.
 */
function Rays({ color, edge }: { color: string; edge: string }) {
  const c = RAYS / 2;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    const w = (7 * Math.PI) / 180;
    const inner = c * 0.42;
    const outer = c * (i % 2 ? 0.82 : 0.97);
    const p = (r: number, ang: number) => `${(c + r * Math.cos(ang)).toFixed(1)},${(c + r * Math.sin(ang)).toFixed(1)}`;
    return { points: `${p(inner, a - w)} ${p(outer, a)} ${p(inner, a + w)}`, fill: i % 2 ? color : edge };
  });
  return (
    <Svg width={RAYS} height={RAYS}>
      {rays.map((ray, i) => (
        <Polygon key={i} points={ray.points} fill={ray.fill} />
      ))}
    </Svg>
  );
}
