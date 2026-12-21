import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Segmented } from '@/ui/Segmented';
import { TrailCard } from '../components';
import { useRxCatalog, useRxTrails } from '../data';
import type { TrailKind } from '../model';
import { rxGo } from '../nav';
import { useRxT } from '../strings';

/**
 * Trails: two kinds, side by side on a segmented switch. Learning trails build one area step by
 * step (the team's roadmaps are among them); evolution trails tell how a technology grew through
 * milestones. Started trails come first.
 */
export function TrailsSection() {
  const t = useRxT();
  const catalog = useRxCatalog();
  const trails = useRxTrails(catalog);
  const [kind, setKind] = useState<TrailKind>('learning');
  const list = (kind === 'learning' ? trails.learning : trails.evolution).slice().sort((a, b) => Number(b.started && !b.completed) - Number(a.started && !a.completed) || b.done - a.done);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Segmented
        label={t('rx.sec.trails')}
        options={[
          { value: 'learning', label: t('rx.learningTrails') },
          { value: 'evolution', label: t('rx.evolutionTrails') },
        ]}
        value={kind}
        onChange={setKind}
        style={styles.switch}
      />
      <AppText variant="body" tone="textSecondary" style={styles.hint}>
        {t(kind === 'learning' ? 'rx.learningHint' : 'rx.evolutionHint')}
      </AppText>
      <View style={styles.list}>
        {list.map((trail) => (
          <TrailCard key={trail.id} trail={trail} onOpen={rxGo.trail} />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: space.x5 },
  switch: { marginHorizontal: layout.screenPadding, marginTop: space.md },
  hint: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.md },
  list: { gap: space.md, paddingHorizontal: layout.screenPadding },
});
