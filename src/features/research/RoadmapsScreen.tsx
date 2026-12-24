import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RoadmapView } from './RoadmapView';

/** Roadmaps as a screen of its own (links from Explore and outside): the Research tab's pane under a header. */
export function RoadmapsScreen({ initialField }: { initialField?: string }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('roadmap.title')} />
      <RoadmapView initialField={initialField} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
