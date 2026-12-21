import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFields, useInterests, useRoadmap } from '@/api/research';
import { useT } from '@/i18n';
import { useColors, usePageColors } from '@/theme/theme';
import { useArea, type ColorBlock } from '@/theme/area';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { LayerCard } from '@/ui/LayerCard';
import { ProgressBar } from '@/ui/ProgressBar';
import { MapTrifold } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { FieldSwipe } from './FieldSwipe';
import { FieldTabs } from './FieldTabs';
import { pathProgress, Timeline } from './Timeline';

/**
 * Roadmaps: one screen. Pick a field with the field tabs, or swipe sideways (it opens on the field
 * asked for, else the user's first interest, else the first field), then read its papers in order
 * on the field's layered card, on a rail. The same switcher as the Research tab's Roadmaps pane.
 */
export function RoadmapsScreen({ initialField }: { initialField?: string }) {
  const t = useT();
  const colors = useColors();
  const fields = useFields();
  const interests = useInterests();
  const [picked, setPicked] = useState<string | undefined>(initialField);
  const field = picked ?? interests.data?.[0]?.slug ?? fields.data?.[0]?.slug;

  const list = fields.data ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('roadmap.title')} />
      {field && list.length ? <FieldTabs fields={list} value={field} onChange={setPicked} /> : null}
      <ScrollView contentContainerStyle={styles.scroll}>
        {field && list.length ? (
          <FieldSwipe order={list.map((f) => f.slug)} value={field} onChange={setPicked}>
            <RoadmapBody field={field} />
          </FieldSwipe>
        ) : (
          <RoadmapBody field={field} />
        )}
      </ScrollView>
    </View>
  );
}

/**
 * One field's roadmap, on one layered card in the field's colour (owner, 14 Dec 2026: "only the
 * progress bar, then 1 of 5 read"; the field's name is in the tabs and the head above). The card's band holds
 * the progress, and its papers follow in reading order on a rail. Shared by the Roadmaps screen and
 * the Research tab's Roadmaps pane.
 */
export function RoadmapBody({ field }: { field: string | undefined }) {
  const t = useT();
  const roadmap = useRoadmap(field);
  const paint = useArea(field).block;
  const steps = roadmap.data?.steps ?? [];
  const progress = pathProgress(steps);

  return (
    <View>
      {roadmap.isPending ? <RowsSkeleton rows={3} /> : null}
      {roadmap.isError ? <ErrorState onRetry={() => void roadmap.refetch()} /> : null}
      {roadmap.data && !steps.length ? <EmptyState icon={MapTrifold} message={t('roadmap.empty')} /> : null}
      {steps.length ? (
        <View style={styles.card}>
          <LayerCard paint={paint} band={<RoadmapProgress read={progress.read} total={progress.total} paint={paint} />}>
            <Timeline steps={steps} />
          </LayerCard>
        </View>
      ) : null}
    </View>
  );
}

/**
 * The band's progress: its words in the band's text colour; its empty track is the page's surface,
 * white in light and black in dark, never a white bar on the dark page.
 */
function RoadmapProgress({ read, total, paint }: { read: number; total: number; paint: ColorBlock }) {
  const t = useT();
  const page = usePageColors();
  return (
    <View style={styles.progress} accessible accessibilityLabel={t('roadmap.progress', { read, total })}>
      <ProgressBar value={read / Math.max(1, total)} color={paint.edge} track={page.surface} height={8} style={styles.bar} />
      <AppText variant="label" weight="bold" style={{ color: paint.text }}>
        {t('roadmap.progress', { read, total })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  card: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bar: { flex: 1 },
});
