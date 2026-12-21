import { StyleSheet, View } from 'react-native';
import { useToggleSave } from '@/api/research';
import type { Step } from '@/api/types';
import { go } from '@/shell/nav';
import { openExternal } from '@/lib/share';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { PaperRow } from './PaperRow';
import { useColors } from '@/theme/theme';

/** "3 of 8 read", from the reading step of each paper in a path. */
export function pathProgress(steps: Step[]) {
  const read = steps.filter((s) => s.paper.my_step > 0).length;
  const next = steps.find((s) => s.paper.my_step === 0)?.step ?? null;
  return { read, total: steps.length, next };
}

/**
 * A roadmap's papers as a vertical timeline, the rows of its card (RoadmapBody), like a course's
 * journey: a mono step number in a square on a rail (filled teal once read, outlined teal on the
 * next one) and the paper. No "Next" badge and no line on why a paper comes at that point (owner,
 * 14 Dec 2026: "don't need these"); the outlined marker alone shows where you are. A paper in the
 * library opens its paper page; one that is not (a step with `external_url`, the demo's sample
 * roadmaps) opens its official page or PDF outside the app, and shows an arrow out instead of save.
 */
export function Timeline({ steps }: { steps: Step[] }) {
  const colors = useColors();
  const toggleSave = useToggleSave();
  const { next } = pathProgress(steps);
  return (
    <View style={styles.list}>
      {steps.map((item, index) => {
        const done = item.paper.my_step > 0;
        const isNext = item.step === next;
        return (
          <View key={item.paper.id} style={styles.step}>
            <View style={styles.rail}>
              <View style={[styles.segment, { backgroundColor: index === 0 ? 'transparent' : colors.border }]} />
              <View
                style={[
                  styles.number,
                  { borderColor: done || isNext ? colors.accent : colors.border, backgroundColor: done ? colors.accent : colors.surface },
                ]}
              >
                <AppText variant="mono" weight="medium" style={{ color: done ? colors.onAccent : isNext ? colors.accent : colors.textSecondary, fontSize: 12 }}>
                  {String(item.step).padStart(2, '0')}
                </AppText>
              </View>
              <View style={[styles.segment, styles.grow, { backgroundColor: index === steps.length - 1 ? 'transparent' : colors.border }]} />
            </View>
            <View style={styles.body}>
              {item.external_url ? (
                <PaperRow paper={item.paper} variant="row" compact inset={0} opensOutside onOpen={() => void openExternal(item.external_url!)} />
              ) : (
                <PaperRow paper={item.paper} variant="row" compact inset={0} onOpen={go.paper} onToggleSave={(id, save) => toggleSave.mutate({ id, save })} />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: space.xs },
  step: { flexDirection: 'row', paddingLeft: space.lg },
  rail: { width: 30, alignItems: 'center' },
  segment: { width: 2, height: 18 },
  grow: { flex: 1 },
  // A square like a course step's marker.
  number: { width: 30, height: 30, borderRadius: radius.xs, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  // The row's own padding spaces the steps; the note under it used to need more.
  body: { flex: 1, paddingLeft: space.md },
});
