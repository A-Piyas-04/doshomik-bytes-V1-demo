import { ScrollView, StyleSheet, View } from 'react-native';
import { usePracticeTopics, useQuizzes, useTopic } from '@/api/learn';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useArea, useToneBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { ArrowRight, Target } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { LayerCard } from '@/ui/LayerCard';
import { ErrorState } from '@/ui/States';
import { JourneyHero, LessonStop } from './journey';
import { ExamRow, ROW_TEXT_INSET } from './rows';

/**
 * A concept, laid out like the course page and the paper page (owner, 14 Dec 2026). What it is,
 * on one solid block in its area's wash that carries on from the header (JourneyHero). Then its
 * lessons on one raised card in the area's colour, numbered on a rail in their order (watch, work
 * it through, try it), and its exams on a card rimmed in Practice's yellow. The bar at the bottom
 * starts the first lesson, with practice beside it when the concept has questions.
 */
export function TopicScreen({ slug }: { slug: string }) {
  const t = useT();
  const colors = useColors();
  const topic = useTopic(slug);
  const quizzes = useQuizzes({ kind: 'concept', topic: slug });
  // Offer practice only when the concept has questions (from the cached list of practisable concepts).
  const practisable = !!usePracticeTopics().data?.some((topic) => topic.slug === slug);
  const area = useArea(topic.data?.field?.slug);
  const paint = area.block;
  const examPaint = useToneBlock('practice');
  const data = topic.data;
  const lessons = data?.learn_items ?? [];
  const first = lessons[0];
  const practise = () => go.practiceSession({ topic: slug });

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader tint={data ? { bg: paint.face, fg: paint.text } : undefined} />
      {topic.isPending ? <RowsSkeleton rows={3} /> : null}
      {topic.isError ? <ErrorState onRetry={() => void topic.refetch()} /> : null}
      {data ? (
        <>
          <ScrollView contentContainerStyle={styles.scroll}>
            <JourneyHero field={data.field} title={data.name} description={data.summary} paint={paint} />
            <View style={styles.cards}>
              {lessons.length ? (
                <LayerCard paint={paint} title={t('learn.lessons')}>
                  {lessons.map((item, index) => (
                    <LessonStop
                      key={item.id}
                      item={item}
                      n={index + 1}
                      above={index === 0 ? null : false}
                      below={index === lessons.length - 1 ? null : false}
                      onPress={() => go.lesson(item.id)}
                    />
                  ))}
                </LayerCard>
              ) : null}
              {quizzes.items.length ? (
                <LayerCard paint={examPaint} order={1} title={t('exam.conceptExams')}>
                  {quizzes.items.map((quiz, index) => (
                    <View key={quiz.id}>
                      {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
                      <ExamRow quiz={quiz} />
                    </View>
                  ))}
                </LayerCard>
              ) : null}
            </View>
          </ScrollView>
          {first || practisable ? (
            // The page's actions in one bar, like the paper's "Open paper".
            <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
              {first ? (
                <>
                  <Button
                    label={t('learn.startLesson', { n: 1 })}
                    trailingIcon={ArrowRight}
                    accessibilityHint={first.title}
                    style={styles.flex}
                    onPress={() => go.lesson(first.id)}
                  />
                  {practisable ? <Button kind="practice" icon={Target} label={t('learn.practiseShort')} onPress={practise} /> : null}
                </>
              ) : (
                <Button kind="practice" icon={Target} label={t('learn.practiseConcept')} style={styles.flex} onPress={practise} />
              )}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  // The cards on the page, apart; each wrapper reserves its own back layer's offset.
  cards: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, gap: space.lg },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
