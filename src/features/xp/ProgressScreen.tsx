import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { Level, XpEvent, XpRule } from '@/api/types';
import { useLevels, useMyXp, useXpEvents, useXpRules } from '@/api/xp';
import { relativeTime, useLang, useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Check } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Bone, Pulse, RowsSkeleton } from '@/ui/Skeleton';
import { ProgressBar } from '@/ui/ProgressBar';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { Heading } from '../learn/Section';
import { AliasSheet } from './AliasSheet';
import { Emblem } from './Emblem';
import { localName } from './xp-text';
import { BLOCK, Sheet } from '@/ui/Raised';

/**
 * Progress: the level and its alias on the screen's one banner block, how far to the next one, the
 * alias shown on the profile, recent XP, ways to earn more, and the ladder of emblems. The banner
 * runs under the header and stands on a 4 dp near-black ledge (its face lifted to slate so the
 * ledge shows, as on Learn's Continue tile); each list below is a white sheet on its ledge.
 */
export function ProgressScreen() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const xp = useMyXp();
  const levels = useLevels();
  const recent = useXpEvents(5);
  const rules = useXpRules();
  const [choosing, setChoosing] = useState(false);
  const data = xp.data;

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
          <View style={[styles.head, { backgroundColor: colors.bannerFace, borderBottomColor: colors.bannerEdge }]}>
            <View style={styles.identity}>
              <Emblem slug={data.level.title.slug} level={data.level.level} size={72} />
              <View style={styles.flex}>
                <AppText variant="meta" style={{ color: colors.onBanner }}>
                  {t('xp.levelN', { n: data.level.level })}
                </AppText>
                <AppText variant="display" style={{ color: colors.highlight }} accessibilityRole="header">
                  {localName(data.level.title, lang)}
                </AppText>
                <AppText variant="label" style={{ color: colors.onBanner }}>
                  {data.today > 0 ? `${t('xp.amount', { n: data.total })} · ${t('xp.today', { n: data.today })}` : t('xp.amount', { n: data.total })}
                </AppText>
              </View>
            </View>
            <ProgressBar value={data.progress} height={6} color={colors.highlight} track={colors.bannerTrack} style={styles.bar} />
            {data.next_level ? (
              <>
                <View style={styles.ends}>
                  <AppText variant="mono" style={{ color: colors.onBanner }}>
                    {data.level.min_xp}
                  </AppText>
                  <AppText variant="mono" style={{ color: colors.onBanner }}>
                    {data.next_level.min_xp}
                  </AppText>
                </View>
                <AppText variant="body" style={{ color: colors.onBanner }}>
                  {`${t('xp.toNext', { n: data.next_level.xp_to_go, level: data.next_level.level })} · ${localName(data.next_level.title, lang)}`}
                </AppText>
              </>
            ) : (
              <AppText variant="body" style={{ color: colors.onBanner }}>
                {t('xp.topLevel')}
              </AppText>
            )}
          </View>

          <Sheet style={styles.aliasSheet}>
            <Tap feedback="fill" onPress={() => setChoosing(true)} style={styles.alias}>
              <Emblem slug={data.title.slug} size={40} />
              <View style={styles.flex}>
                <AppText variant="caption" tone="textSecondary">
                  {t('xp.shownAs')}
                </AppText>
                <AppText variant="bodyStrong" style={{ color: colors.highlightText }}>
                  {localName(data.title, lang)}
                </AppText>
              </View>
              <AppText variant="label" tone="accent" weight="semibold">
                {t('xp.change')}
              </AppText>
            </Tap>
          </Sheet>

          <Heading label={t('xp.recent')} action={recent.items.length ? t('common.seeAll') : undefined} onAction={go.xpHistory} />
          <Sheet>
            {recent.isPending ? <RowsSkeleton rows={2} /> : null}
            {!recent.isPending && recent.items.length === 0 ? (
              <AppText variant="body" tone="textSecondary" style={styles.pad}>
                {t('xp.historyEmpty')}
              </AppText>
            ) : null}
            {recent.items.map((event, index) => (
              <View key={event.id}>
                {index > 0 ? <Divider inset={layout.screenPadding + AMOUNT_WIDTH} /> : null}
                <XpEventRow event={event} />
              </View>
            ))}
          </Sheet>

          {rules.data?.length ? (
            <>
              <Heading label={t('xp.waysToEarn')} />
              <Sheet>
                {rules.data.map((rule, index) => (
                  <View key={rule.code}>
                    {index > 0 ? <Divider /> : null}
                    <RuleRow rule={rule} />
                  </View>
                ))}
              </Sheet>
            </>
          ) : null}

          {levels.data ? (
            <>
              <Heading label={t('xp.levels')} />
              <Sheet>
                {levels.data.map((level, index) => (
                  <View key={level.level}>
                    {index > 0 ? <Divider inset={layout.screenPadding + LADDER_EMBLEM + space.md} /> : null}
                    <LevelRow level={level} current={data.level.level} />
                  </View>
                ))}
              </Sheet>
            </>
          ) : null}
        </ScrollView>
      ) : null}
      <AliasSheet visible={choosing} onClose={() => setChoosing(false)} />
    </View>
  );
}

/** The amount column of an XP row; history milestones put their emblem in it. */
export const AMOUNT_WIDTH = 52;
const LADDER_EMBLEM = 36;

/** One award: the amount, what earned it, when. Deductions by staff show in the danger colour. */
export function XpEventRow({ event }: { event: XpEvent }) {
  const lang = useLang();
  const colors = useColors();
  const gain = event.amount > 0;
  const detail = event.target?.title ?? event.note;
  return (
    <View style={styles.eventRow}>
      <AppText variant="mono" weight="bold" style={[styles.amount, { color: gain ? colors.highlightText : colors.danger }]}>
        {gain ? `+${event.amount}` : String(event.amount)}
      </AppText>
      <View style={styles.flex}>
        <AppText variant="body" weight="medium" numberOfLines={1}>
          {localName(event, lang)}
        </AppText>
        {detail ? (
          <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
            {detail}
          </AppText>
        ) : null}
      </View>
      <AppText variant="caption" tone="textTertiary" style={styles.when}>
        {relativeTime(event.created_at, lang)}
      </AppText>
    </View>
  );
}

function RuleRow({ rule }: { rule: XpRule }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  return (
    <View style={styles.ruleRow}>
      <View style={styles.flex}>
        <AppText variant="body">{localName(rule, lang)}</AppText>
        {rule.daily_cap ? (
          <AppText variant="caption" tone="textSecondary">
            {t('xp.capPerDay', { n: rule.daily_cap })}
          </AppText>
        ) : null}
      </View>
      <AppText variant="mono" weight="bold" style={{ color: colors.highlightText }}>
        {`+${rule.xp}`}
      </AppText>
    </View>
  );
}

/** A rung of the ladder: the emblem (an outline until reached), the alias, its level and XP. */
function LevelRow({ level, current }: { level: Level; current: number }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const reached = level.level <= current;
  const isCurrent = level.level === current;
  return (
    <View style={styles.levelRow} accessibilityState={{ selected: isCurrent }}>
      <Emblem slug={level.title.slug} level={level.level} size={LADDER_EMBLEM} locked={!reached} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong" style={{ color: isCurrent ? colors.highlightText : reached ? colors.text : colors.textTertiary }}>
          {localName(level.title, lang)}
        </AppText>
        <AppText variant="caption" tone={reached ? 'textSecondary' : 'textTertiary'}>
          {t('xp.levelCaption', { n: level.level, xp: level.min_xp })}
        </AppText>
      </View>
      <View style={styles.levelState}>
        {isCurrent ? (
          <AppText variant="micro" style={{ color: colors.highlightText }}>
            {t('xp.you')}
          </AppText>
        ) : reached ? (
          <Check size={16} weight="bold" color={colors.accent} />
        ) : null}
      </View>
    </View>
  );
}

/** The banner's shape while Progress loads, so the head doesn't jump from the page colour to ink. */
function HeadSkeleton() {
  const colors = useColors();
  const bone = { backgroundColor: colors.bannerTrack };
  return (
    <View style={[styles.ledge, { backgroundColor: colors.bannerFace, borderBottomColor: colors.bannerEdge }]}>
      <Pulse style={styles.headInner}>
        <View style={styles.identity}>
          <Bone width={72} height={72} style={bone} />
          <View style={[styles.flex, styles.skeletonLines]}>
            <Bone width={60} height={10} style={bone} />
            <Bone width="70%" height={26} style={bone} />
            <Bone width="40%" height={14} style={bone} />
          </View>
        </View>
        <Bone width="100%" height={6} style={[bone, styles.bar]} />
      </Pulse>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  // Flush under the header, so only the ledge under it: 4 dp, like every coloured block's.
  head: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.xl, gap: space.xs, borderBottomWidth: BLOCK.bottom },
  headInner: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.xl, gap: space.xs },
  ledge: { borderBottomWidth: BLOCK.bottom },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  skeletonLines: { gap: space.sm },
  bar: { marginTop: space.lg },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  aliasSheet: { marginTop: space.lg },
  alias: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  pad: { padding: layout.screenPadding },
  eventRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  amount: { width: AMOUNT_WIDTH, paddingTop: 2 },
  when: { paddingTop: 2, marginLeft: space.sm },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.sm, minHeight: 56 },
  levelState: { width: 28, alignItems: 'flex-end' },
});
