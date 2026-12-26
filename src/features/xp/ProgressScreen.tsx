import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useLevels, useMyXp, useXpEvents, useXpRules } from '@/api/xp';
import { useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { PROGRESS_PAINT } from '@/theme/areaColors';
import { useColors, useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Bone, Pulse, RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { AliasSheet } from './AliasSheet';
import { HERO, LevelCard } from './LevelCard';
import { LevelCollection } from './LevelCollection';
import { EarnRules, EventPanel, FirstXp, ProfileAliasCard, SectionHead, XpEventRow } from './ProgressParts';

/** The Progress preview shows this many awards; the rest are a tap away in the history. */
const RECENT = 3;

/**
 * Progress, as an achievement page in one continuous scroll, in this order: the level card (the
 * level, its alias, the XP total and the way to the next level), the alias on the profile, the level
 * collection, the ways to earn XP and the latest three awards. Sections sit 20 dp apart under tight
 * heads; the level card is the screen's one dark block and the only full 3D frame, the panels below
 * stand on the app's ordinary 3 dp ledge.
 */
export function ProgressScreen() {
  const t = useT();
  const colors = useColors();
  const xp = useMyXp();
  const levels = useLevels();
  const recent = useXpEvents(RECENT);
  const rules = useXpRules();
  const [choosing, setChoosing] = useState(false);
  const data = xp.data;
  const reached = data && levels.data ? levels.data.filter((level) => level.level <= data.level.level).length : 0;
  const latest = recent.items.slice(0, RECENT);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('xp.title')} />
      {xp.isError ? <ErrorState onRetry={() => void xp.refetch()} /> : null}
      {xp.isPending ? <HeadSkeleton /> : null}
      {data ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={xp.isRefetching}
              onRefresh={() => {
                tick();
                void xp.refetch();
                void recent.refetch();
              }}
              tintColor={colors.accent}
            />
          }
        >
          <LevelCard data={data} />

          <SectionHead label={t('xp.profileAlias')} />
          <ProfileAliasCard data={data} onPress={() => setChoosing(true)} />

          {levels.data ? (
            <>
              <SectionHead label={t('xp.collection')} meta={t('xp.collectionCount', { n: reached, total: levels.data.length })} />
              <LevelCollection
                levels={levels.data}
                current={data.level.level}
                next={data.next_level?.level ?? null}
                toGo={data.next_level?.xp_to_go ?? null}
              />
            </>
          ) : null}

          {rules.data?.length ? (
            <>
              <SectionHead label={t('xp.waysToEarn')} />
              <EarnRules rules={rules.data} />
            </>
          ) : null}

          <SectionHead label={t('xp.recent')} action={latest.length ? t('common.seeAll') : undefined} onAction={go.xpHistory} />
          <View style={styles.inset}>
            {recent.isPending ? <RowsSkeleton rows={RECENT} /> : null}
            {!recent.isPending && latest.length === 0 ? <FirstXp /> : null}
            {latest.length ? <EventPanel>{latest.map((event) => <XpEventRow key={event.id} event={event} when />)}</EventPanel> : null}
          </View>
        </ScrollView>
      ) : null}
      <AliasSheet visible={choosing} onClose={() => setChoosing(false)} />
    </View>
  );
}

/** The level card's shape while Progress loads, so nothing jumps when it arrives. */
function HeadSkeleton() {
  const colors = useColors();
  const { scheme } = useTheme();
  const bone = { backgroundColor: colors.bannerTrack };
  return (
    <View style={styles.skeletonFrame}>
      <View style={[styles.skeletonBack, { backgroundColor: PROGRESS_PAINT[scheme].heroBack, borderColor: colors.bannerEdge }]} />
      <View style={[styles.skeletonFace, { backgroundColor: colors.bannerFace, borderColor: colors.bannerEdge }]}>
        <Pulse style={styles.skeletonInner}>
          <View style={styles.identity}>
            <Bone width={88} height={88} style={bone} />
            <View style={[styles.flex, styles.skeletonLines]}>
              <Bone width={60} height={10} style={bone} />
              <Bone width="70%" height={26} style={bone} />
              <Bone width="40%" height={18} style={bone} />
            </View>
          </View>
          <Bone width="100%" height={14} style={bone} />
        </Pulse>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  inset: { paddingHorizontal: layout.screenPadding },
  skeletonFrame: { marginHorizontal: layout.screenPadding, marginTop: space.lg, paddingRight: HERO.back, paddingBottom: HERO.back },
  skeletonBack: { position: 'absolute', top: HERO.back, left: HERO.back, right: 0, bottom: 0, borderRadius: radius.md, borderWidth: HERO.rim },
  skeletonFace: { borderRadius: radius.md, borderWidth: HERO.rim, borderBottomWidth: HERO.ledge },
  skeletonInner: { padding: space.lg, gap: space.lg },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  skeletonLines: { gap: space.sm },
});
