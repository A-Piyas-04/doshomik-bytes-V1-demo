import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { MyXp } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { PROGRESS_PAINT } from '@/theme/areaColors';
import { useToneBlock } from '@/theme/area';
import { useColors, useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Trophy } from '@/ui/icons';
import { block } from '@/ui/Raised';
import { Emblem } from './Emblem';
import { localName } from './xp-text';

/** The layered frame: how far the amber back layer sits down and right, the rim, the ledge. */
export const HERO = { back: 6, rim: 2, ledge: 5 } as const;

/**
 * The level card, the screen's one dark block: the level's emblem standing in depth on the banner's
 * face, the level, its alias in amber and the XP total; then the way to the next level (its alias,
 * the XP it needs, a sunken track with an embossed amber fill, and what is left). At the top level
 * the bar gives way to a solid amber "every level collected" plate. The card is framed like the
 * Learn cards: a rim and 5 dp ledge in the banner's near-black edge, with XP's amber offset behind.
 */
export function LevelCard({ data }: { data: MyXp }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const { scheme } = useTheme();
  const paint = PROGRESS_PAINT[scheme];
  const next = data.next_level;
  const alias = localName(data.level.title, lang);

  return (
    <Animated.View entering={FadeInDown.duration(280)} style={styles.frame}>
      <View style={[styles.back, { backgroundColor: paint.heroBack, borderColor: colors.bannerEdge }]} />
      <View style={[styles.face, { backgroundColor: colors.bannerFace, borderColor: colors.bannerEdge }]}>
        <View style={styles.identity} accessible accessibilityRole="header" accessibilityLabel={`${t('xp.levelN', { n: data.level.level })}, ${alias}, ${t('xp.totalXp', { n: data.total })}`}>
          <Emblem slug={data.level.title.slug} level={data.level.level} size={96} depth cast={colors.bannerEdge} />
          <View style={styles.flex}>
            <AppText variant="meta" style={{ color: colors.bannerAccent }}>
              {t('xp.levelN', { n: data.level.level })}
            </AppText>
            <AppText variant="display" style={{ color: colors.highlight }}>
              {alias}
            </AppText>
            <View style={styles.totalLine}>
              <AppText variant="headline" style={{ color: colors.onBanner }}>
                {String(data.total)}
              </AppText>
              <AppText variant="label" style={{ color: colors.onBanner }}>
                XP
              </AppText>
              {data.today > 0 ? (
                <AppText variant="caption" weight="semibold" style={[styles.today, { color: colors.bannerAccent }]}>
                  {t('xp.today', { n: data.today })}
                </AppText>
              ) : null}
            </View>
          </View>
        </View>
        <View style={[styles.groove, { backgroundColor: colors.bannerEdge }]} />
        {next ? <NextLevel data={data} next={next} /> : <TopLevel />}
      </View>
    </Animated.View>
  );
}

/** The way to the next level: who it is and what it needs above the bar, what is left under it. */
function NextLevel({ data, next }: { data: MyXp; next: NonNullable<MyXp['next_level']> }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const amber = useToneBlock('highlight');
  const reduced = useReducedMotion();
  const fill = useSharedValue(reduced ? data.progress : 0);
  useEffect(() => {
    const to = Math.max(0, Math.min(1, data.progress));
    fill.set(reduced ? to : withDelay(220, withTiming(to, { duration: 700, easing: Easing.out(Easing.cubic) })));
  }, [data.progress, reduced, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  const nextAlias = localName(next.title, lang);

  return (
    <View
      style={styles.next}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${t('xp.nextLevel', { alias: nextAlias })}. ${t('xp.atXp', { n: next.level, xp: next.min_xp })}. ${t('xp.toGo', { n: next.xp_to_go })}`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(data.progress * 100) }}
    >
      <View style={styles.nextHead}>
        <Emblem slug={next.title.slug} level={next.level} size={24} />
        <AppText variant="label" weight="semibold" numberOfLines={1} style={[styles.flex, { color: colors.onBanner }]}>
          {t('xp.nextLevel', { alias: nextAlias })}
        </AppText>
        <AppText variant="mono" style={{ color: colors.onBanner }}>
          {t('xp.atXp', { n: next.level, xp: next.min_xp })}
        </AppText>
      </View>
      <View style={[styles.track, { backgroundColor: colors.bannerEdge }]}>
        <Animated.View style={[styles.fill, { backgroundColor: amber.back, borderBottomColor: amber.edge }, fillStyle]} />
      </View>
      <View style={styles.nextFoot}>
        <AppText variant="label" weight="bold" style={{ color: colors.highlight }}>
          {t('xp.toGo', { n: next.xp_to_go })}
        </AppText>
        <AppText variant="mono" style={{ color: colors.onBanner }}>
          {`${data.total} / ${next.min_xp}`}
        </AppText>
      </View>
    </View>
  );
}

/** The top of the ladder: a solid amber plate in place of the bar, the XP total kept above it. */
function TopLevel() {
  const t = useT();
  const amber = useToneBlock('highlight');
  return (
    <View style={[styles.top, block(amber.face, amber.edge)]} accessible accessibilityLabel={`${t('xp.maxTitle')}. ${t('xp.maxBody')}`}>
      <Trophy size={28} weight="duotone" color={amber.text} duotoneColor={amber.back} duotoneOpacity={1} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong" style={{ color: amber.text }}>
          {t('xp.maxTitle')}
        </AppText>
        <AppText variant="caption" style={{ color: amber.soft }}>
          {t('xp.maxBody')}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // The wrapper reserves the back layer's offset, so nothing overflows the column.
  frame: { marginHorizontal: layout.screenPadding, marginTop: space.lg, paddingRight: HERO.back, paddingBottom: HERO.back },
  back: { position: 'absolute', top: HERO.back, left: HERO.back, right: 0, bottom: 0, borderRadius: radius.md, borderWidth: HERO.rim },
  face: { borderRadius: radius.md, borderWidth: HERO.rim, borderBottomWidth: HERO.ledge, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.lg },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  totalLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs, flexWrap: 'wrap', marginTop: space.xxs },
  today: { marginLeft: space.xs },
  // A cut into the face between who you are and where you're going.
  groove: { height: 2, marginTop: space.md, marginBottom: space.md, borderRadius: 1 },
  next: { gap: space.sm },
  nextHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // Sunken: the near-black edge colour; the fill stands up out of it on its own amber ledge.
  track: { height: 14, borderRadius: radius.xs, padding: 2, overflow: 'hidden' },
  fill: { height: '100%', minWidth: 6, borderRadius: 2, borderBottomWidth: 3 },
  nextFoot: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.md },
});
