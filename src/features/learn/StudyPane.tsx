import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCourses, useLearnItems } from '@/api/learn';
import type { LearnItem } from '@/api/types';
import { useT } from '@/i18n';
import { layout, space } from '@/theme/tokens';
import { Article, Globe, GraduationCap } from '@/ui/icons';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { ConceptCard, CourseRow, type Concept } from './rows';

export type StudyView = 'courses' | 'external' | 'concepts';

/**
 * Learn's list, one sub-tab at a time, inside Learn's scroll (under the tiles and the sticky
 * tabs). Courses: our courses. External free: free courses on other sites. Concepts: the concepts
 * that have lessons, two to a row. Each course or concept is its own card, with a
 * gap between cards so they never run together (owner, 5 Dec 2026).
 */
export function StudyPane({ view, field }: { view: StudyView; field: string | undefined }) {
  const t = useT();
  const courses = useCourses(field);
  const items = useLearnItems({ field });

  const ours = courses.items.filter((course) => !course.external_url);
  const outside = courses.items.filter((course) => !!course.external_url);
  const concepts = useMemo(() => groupByConcept(items.items), [items.items]);
  const list = view === 'external' ? outside : ours;

  return (
    <View style={styles.body}>
      {view === 'concepts' ? (
        <>
          {items.isPending ? <RowsSkeleton rows={4} /> : null}
          {items.isError ? <ErrorState onRetry={() => void items.refetch()} /> : null}
          {!items.isPending && !items.isError && concepts.length === 0 ? <EmptyState icon={Article} message={t('learn.empty')} /> : null}
          {concepts.length ? (
            <View style={styles.grid}>
              {pairs(concepts).map(([left, right]) => (
                <View key={left.slug ?? 'none'} style={styles.pair}>
                  <View style={styles.half}>
                    <ConceptCard concept={left} />
                  </View>
                  <View style={styles.half}>{right ? <ConceptCard concept={right} /> : null}</View>
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : (
        <>
          {courses.isPending ? <RowsSkeleton rows={4} /> : null}
          {courses.isError ? <ErrorState onRetry={() => void courses.refetch()} /> : null}
          {!courses.isPending && !courses.isError && list.length === 0 ? (
            <EmptyState icon={view === 'external' ? Globe : GraduationCap} message={t(view === 'external' ? 'learn.noExternal' : 'learn.noCourses')} />
          ) : null}
          {list.length ? (
            <View style={styles.sheets}>
              {list.map((course) => (
                <CourseRow key={course.id} course={course} />
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

/** The grid's rows: two concepts each, the last one maybe alone. */
function pairs(concepts: Concept[]): [Concept, Concept | undefined][] {
  return concepts.flatMap((concept, index) => (index % 2 ? [] : [[concept, concepts[index + 1]] as [Concept, Concept | undefined]]));
}

function groupByConcept(items: LearnItem[]): Concept[] {
  const byTopic = new Map<string, Concept>();
  for (const item of items) {
    const key = item.topic?.slug ?? '';
    const concept = byTopic.get(key) ?? { slug: item.topic?.slug ?? null, name: item.topic?.name ?? '', field: item.topic?.field ?? null, counts: {} };
    concept.counts[item.kind] = (concept.counts[item.kind] ?? 0) + 1;
    byTopic.set(key, concept);
  }
  return [...byTopic.values()].filter((concept) => concept.slug).sort((a, b) => a.name.localeCompare(b.name));
}

const styles = StyleSheet.create({
  body: { paddingTop: space.md, paddingBottom: space.x5 },
  // The clear space between cards, past each card's shadow.
  sheets: { paddingHorizontal: layout.screenPadding, gap: space.md + space.xxs },
  grid: { paddingHorizontal: layout.screenPadding, gap: space.md },
  pair: { flexDirection: 'row', gap: space.md },
  // A plain half (no padding of its own), kept even when empty, so a lone last card keeps its size.
  half: { flex: 1, flexBasis: 0 },
});
