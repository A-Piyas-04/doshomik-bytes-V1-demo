import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keys } from '@/api/query';
import { useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/theme';
import { layout } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { headerBand } from '@/ui/ScreenHeader';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { LevelIndicator } from '../xp/LevelIndicator';
import { ALL } from '../fields';
import { AreaFilter, FilterNote } from './AreaFilter';
import { LearnHero } from './LearnHero';
import { StudyPane, type StudyView } from './StudyPane';
import { TabSwap } from '@/ui/TabSwap';

const STUDY_VIEWS: readonly StudyView[] = ['courses', 'external', 'concepts'];

/** What a pull on Learn refreshes: the lists, your courses (the Continue tile), and the tiles' courses. */
const REFRESHED = [['courses'], keys.myCourses, ['learn-items']] as const;

/**
 * The Learn tab: the title with your level (opens Progress), then two tiles: Continue (the course
 * you're in) and Practice (the Practice page, with its exams; it used to be a tab of Learn). Under
 * them, Courses, External free and Concepts, with the area filter on the right of their bar. The
 * bar sticks under the header as the list scrolls, so the tiles scroll away and the tabs stay.
 */
export function LearnScreen() {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [view, setView] = useState<StudyView>('courses');
  const [area, setArea] = useState(ALL);
  const [refreshing, setRefreshing] = useState(false);
  const field = area === ALL ? undefined : area;

  const refresh = () => {
    tick();
    setRefreshing(true);
    void Promise.all(REFRESHED.map((queryKey) => queryClient.refetchQueries({ queryKey, type: 'active' }))).finally(() => setRefreshing(false));
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View style={headerBand(colors, insets.top)}>
        <View style={styles.header}>
          <AppText variant="display" accessibilityRole="header">
            {t('learn.title')}
          </AppText>
          <LevelIndicator />
        </View>
      </View>
      <ScrollView
        stickyHeaderIndices={[1]}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
      >
        <LearnHero />
        <View style={{ backgroundColor: colors.bg }}>
          <View style={[styles.bar, { borderBottomColor: colors.divider }]}>
            <SegmentedTabs
              stretch={false}
              style={styles.subTabs}
              options={[
                { value: 'courses', label: t('learn.courses') },
                { value: 'external', label: t('learn.externalFree') },
                { value: 'concepts', label: t('learn.concepts') },
              ]}
              value={view}
              onChange={setView}
            />
            <AreaFilter value={area} onChange={setArea} />
          </View>
          <FilterNote value={area} onClear={() => setArea(ALL)} />
        </View>
        {/* The pane slides in from the side of the tab you picked. */}
        <TabSwap value={view} order={STUDY_VIEWS}>
          <StudyPane view={view} field={field} />
        </TabSwap>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // The same height as every other tab's header (Home, Research), so switching tabs never shifts the content.
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, height: layout.headerHeight },
  scroll: { flexGrow: 1 },
  // The filter's 44 dp target ends 6 dp from the edge, so its 22 dp glyph lines up with the 16 dp edge.
  bar: { flexDirection: 'row', alignItems: 'center', paddingRight: layout.screenPadding - 11, borderBottomWidth: StyleSheet.hairlineWidth },
  subTabs: { flex: 1, borderBottomWidth: 0 },
});
