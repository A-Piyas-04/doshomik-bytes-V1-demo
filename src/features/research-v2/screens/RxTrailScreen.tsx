import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLang } from '@/i18n';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { SectionTitle, Tag } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { Check, CheckCircle, Path, Spiral, Target } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { Sheet } from '@/ui/Raised';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { toast } from '@/ui/Toast';
import { ColorCap } from '@/ui/ColorCap';
import { DifficultyTag, DomainTag, headlineOf, StatusTag, trailTitle } from '../components';
import { useRxCatalog, useRxTrails } from '../data';
import type { RxTrail, RxTrailStep } from '../model';
import { rxGo } from '../nav';
import { useRx } from '../store';
import { useRxT } from '../strings';

/**
 * A trail: an overview (what it is, what you'll learn, how long, how far you are) and one action
 * (Start, Continue, Review), then its papers. Learning trails are numbered steps; evolution trails
 * are a timeline of years. Completed papers are checked; progress counts completed papers.
 */
export function RxTrailScreen({ id }: { id: string }) {
  const t = useRxT();
  const colors = useColors();
  const catalog = useRxCatalog();
  const trails = useRxTrails(catalog);
  const trail = trails.byId.get(id);

  if (!trail) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScreenHeader />
        {catalog.isLoading || id.startsWith('roadmap-') ? <RowsSkeleton rows={4} /> : <EmptyState icon={Path} message={t('rx.trailMissing')} />}
      </View>
    );
  }
  return <TrailBody trail={trail} />;
}

function TrailBody({ trail }: { trail: RxTrail }) {
  const t = useRxT();
  const lang = useLang();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const area = useArea(String(trail.domain));
  const startTrail = useRx((s) => s.startTrail);
  const evolution = trail.kind === 'evolution';

  const primary = () => {
    if (!trail.started) {
      startTrail(trail.id);
      toast(t('rx.trailStarted'));
    }
    const target = trail.next ?? trail.steps[0];
    if (target) rxGo.paper(target.paper);
  };
  const primaryLabel = trail.completed ? t('rx.reviewTrail') : trail.started ? t('rx.continueTrail') : t('rx.start');

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t(evolution ? 'rx.kind.evolution' : 'rx.kind.learning')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.head}>
          <ColorCap color={evolution ? colors.highlight : area.solid} />
          <View style={styles.tags}>
            <Tag label={t(evolution ? 'rx.kind.evolution' : 'rx.kind.learning')} tone={evolution ? 'highlight' : 'accent'} icon={evolution ? Spiral : Path} />
            <DomainTag slug={String(trail.domain)} name={null} />
            {trail.source === 'roadmap' ? <Tag label={t('rx.fromTeam')} /> : <DifficultyTag difficulty={trail.difficulty} />}
          </View>
          <AppText variant="display" accessibilityRole="header">
            {trailTitle(trail, lang, t)}
          </AppText>
          {trail.summary ? (
            <AppText variant="reading" tone="textSecondary">
              {trail.summary}
            </AppText>
          ) : null}
          <AppText variant="label" tone="textSecondary">
            {t('rx.trailMeta', { n: trail.total })}
          </AppText>
          <View style={styles.progress}>
            <ProgressBar value={trail.total ? trail.done / trail.total : 0} color={colors.accent} height={8} />
            <AppText variant="label" weight="semibold" tone="accent">
              {trail.completed ? t('rx.trailDone') : t('rx.trailProgress', { done: trail.done, total: trail.total })}
            </AppText>
          </View>
        </View>

        {trail.outcomes.length ? (
          <>
            <SectionTitle icon={Target} color={colors.accent} title={t('rx.outcomes')} />
            <Sheet style={styles.outcomes}>
              {trail.outcomes.map((o) => (
                <View key={o} style={styles.outcome}>
                  <Check size={16} weight="bold" color={colors.accent} style={styles.outcomeIcon} />
                  <AppText variant="body" style={styles.flex}>
                    {o}
                  </AppText>
                </View>
              ))}
            </Sheet>
          </>
        ) : null}

        <SectionTitle icon={evolution ? Spiral : Path} color={evolution ? colors.highlightText : colors.accent} title={t(evolution ? 'rx.milestones' : 'rx.steps')} />
        {evolution ? (
          <AppText variant="caption" tone="textSecondary" style={styles.evoNote}>
            {t('rx.evolutionNote')}
          </AppText>
        ) : null}
        <Sheet style={styles.steps}>
          {trail.steps.map((step, index) => (
            <StepRow key={`${step.paper}-${index}`} step={step} index={index} last={index === trail.steps.length - 1} evolution={evolution} isNext={(trail.started || trail.done > 0) && trail.next?.paper === step.paper} />
          ))}
        </Sheet>
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(space.sm, insets.bottom) }]}>
        <Button label={primaryLabel} icon={trail.completed ? CheckCircle : undefined} onPress={primary} block />
      </View>
    </View>
  );
}

/** One step on the rail: a number (learning) or a year (evolution), checked when completed. */
function StepRow({ step, index, last, evolution, isNext }: { step: RxTrailStep; index: number; last: boolean; evolution: boolean; isNext: boolean }) {
  const t = useRxT();
  const lang = useLang();
  const colors = useColors();
  const paper = step.item!;
  const done = paper.status === 'completed';
  const marker = evolution ? String(step.year ?? paper.year ?? '') : String(index + 1).padStart(2, '0');
  const ring = done || isNext ? (evolution ? colors.highlight : colors.accent) : colors.border;
  const fill = done ? (evolution ? colors.highlight : colors.accent) : colors.surface;
  const ink = done ? (evolution ? colors.onPractice : colors.onAccent) : isNext ? colors.accent : colors.textSecondary;

  return (
    <Tap feedback="fill" onPress={() => rxGo.paper(paper.key)} style={styles.stepRow} accessibilityLabel={headlineOf(paper, lang)}>
      <View style={styles.rail}>
        <View style={[styles.segment, { backgroundColor: index === 0 ? 'transparent' : colors.border }]} />
        <View style={[evolution ? styles.year : styles.number, { borderColor: ring, backgroundColor: fill }]}>
          {done && !evolution ? (
            <Check size={16} weight="bold" color={ink} />
          ) : (
            <AppText variant="mono" weight="medium" style={{ color: ink, fontSize: 12 }}>
              {marker}
            </AppText>
          )}
        </View>
        <View style={[styles.segment, styles.grow, { backgroundColor: last ? 'transparent' : colors.border }]} />
      </View>
      <View style={styles.stepBody}>
        {step.note ? (
          <AppText variant="label" weight="semibold" tone={evolution ? 'highlightText' : 'accent'}>
            {step.note}
          </AppText>
        ) : null}
        <AppText variant="bodyStrong" numberOfLines={3}>
          {headlineOf(paper, lang)}
        </AppText>
        <AppText variant="caption" tone="textTertiary" numberOfLines={1}>
          {paper.title}
        </AppText>
        <View style={styles.stepTags}>
          <StatusTag status={paper.status} />
          {isNext && !done ? <Tag label={t('rx.next')} tone="highlight" /> : null}
        </View>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  head: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, paddingBottom: space.xl, gap: space.md, overflow: 'hidden' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  progress: { gap: space.xs },
  outcomes: { paddingHorizontal: layout.screenPadding, paddingVertical: space.md, gap: space.sm },
  outcome: { flexDirection: 'row', gap: space.sm },
  outcomeIcon: { marginTop: 3 },
  evoNote: { paddingHorizontal: layout.screenPadding, marginTop: -space.sm, marginBottom: space.md },
  steps: { paddingTop: space.sm },
  stepRow: { flexDirection: 'row', paddingLeft: layout.screenPadding, paddingRight: layout.screenPadding },
  rail: { width: 48, alignItems: 'center' },
  segment: { width: 2, height: 16 },
  grow: { flex: 1 },
  number: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  year: { minWidth: 48, height: 26, paddingHorizontal: space.xs, borderRadius: radius.sm, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stepBody: { flex: 1, paddingLeft: space.md, paddingTop: space.md, paddingBottom: space.lg, gap: 2 },
  stepTags: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs, flexWrap: 'wrap' },
  bar: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
