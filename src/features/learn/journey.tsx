import { memo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CourseDetail, LearnItem, Ref } from '@/api/types';
import { useT } from '@/i18n';
import type { ColorBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowRight, CaretRight, Check, Play } from '@/ui/icons';
import { BLOCK } from '@/ui/Raised';
import { SmoothHeight } from '@/ui/Reveal';
import { useCardPaint } from '@/ui/LayerCard';
import { Tap } from '@/ui/Tap';
import { HeroAreaPill } from '../fields';
import { LessonTypeIndicator, minutesOf } from './kinds';

export type StepState = 'done' | 'current' | 'upcoming';

/**
 * A segment of the rail between two entries: `true` once the path has passed through it (teal),
 * `false` ahead of you (the soft outline), `null` where there is no neighbour.
 */
export type Segment = boolean | null;

const RAIL = 24;
const MARKER = 24;

/**
 * One step of a course on the journey rail, inside its chapter's card. The marker says where you
 * are: a filled teal square with a check once done (the title steps back to secondary), a teal
 * outline with a play mark on the step you're on, and an empty outline for the steps ahead. The
 * rail between markers fills teal as far as you've come. The kind of lesson shows as its glyph and
 * name under the title, and the step number sits on the right; the step you're on gets a small
 * raised teal arrow button there instead. No row is washed (owner, 14 Dec 2026: the tinted rows
 * read murky next to the paper page's solid blocks).
 */
export const JourneyStep = memo(function JourneyStep({
  item,
  state,
  above,
  below,
  onPress,
}: {
  item: Pick<LearnItem, 'title' | 'kind' | 'duration_seconds'> & { step: number };
  state: StepState;
  above: Segment;
  below: Segment;
  onPress: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const current = state === 'current';
  const label = [`${item.step}. ${item.title}`, state === 'done' ? t('learn.done') : current ? t('learn.upNext') : null].filter(Boolean).join(', ');
  return (
    <Tap
      feedback="fill"
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={{ checked: state === 'done' }}
      style={styles.step}
    >
      <Rail above={above} below={below}>
        <View
          style={[
            styles.marker,
            state === 'done'
              ? { backgroundColor: colors.accent, borderColor: colors.accent }
              : current
                ? { backgroundColor: colors.surface, borderColor: colors.accent }
                : { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {state === 'done' ? (
            <Check size={14} weight="bold" color={colors.onAccent} />
          ) : current ? (
            <Play size={11} weight="fill" color={colors.accent} style={styles.playNudge} />
          ) : null}
        </View>
      </Rail>
      <View style={styles.text}>
        <AppText variant="body" weight={current ? 'bold' : 'semibold'} tone={state === 'done' ? 'textSecondary' : 'text'} numberOfLines={2}>
          {item.title}
        </AppText>
        <LessonTypeIndicator kind={item.kind} extra={minutesOf(item, t)} />
      </View>
      <View style={styles.trailing}>
        {current ? (
          <View style={[styles.go, { backgroundColor: colors.accent, borderColor: colors.accentEdge }]}>
            <ArrowRight size={16} weight="bold" color={colors.onAccent} />
          </View>
        ) : (
          <AppText variant="mono" tone="textTertiary">
            {String(item.step).padStart(2, '0')}
          </AppText>
        )}
      </View>
    </Tap>
  );
});

/**
 * Where a course pays a bonus (halfway, the finish), on the same rail as the steps: a small gold
 * diamond, filled once reached, then its name and "+20 XP" in gold. Gold is XP's colour, so the
 * reward reads as a reward and not as another step.
 */
export function MilestoneIndicator({ label, xp, reached, above, below }: { label: string; xp: number; reached: boolean; above: Segment; below: Segment }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={styles.milestone} accessible accessibilityLabel={`${label}, ${t('xp.gained', { n: xp })}${reached ? `, ${t('learn.reached')}` : ''}`}>
      <Rail above={above} below={below}>
        <View style={[styles.diamond, { borderColor: colors.highlight, backgroundColor: reached ? colors.highlight : colors.surface }]} />
      </Rail>
      <View style={styles.milestoneText}>
        <AppText variant="label" weight="semibold" tone={reached ? 'text' : 'textSecondary'}>
          {label}
        </AppText>
        <AppText variant="mono" weight="semibold" style={{ color: colors.highlightText }}>
          {t('xp.gained', { n: xp })}
        </AppText>
        {reached ? <Check size={14} weight="bold" color={colors.accent} /> : null}
      </View>
    </View>
  );
}

/** A chapter of a course: a run of steps on one concept, from step `first` to `last`, and its quiz. */
export interface Chapter {
  n: number;
  first: number;
  last: number;
  name: string;
  field: string | null;
  quiz: NonNullable<CourseDetail['chapters']>[number]['quiz'];
}

/**
 * A course's chapters as the server reads them: runs of consecutive steps that share a concept
 * (courses are written as chapters: watch, work it through, try it), each with its quiz.
 * `headed` says whether the rail heads them: not when it wouldn't help (one chapter only, or every
 * step its own chapter), unless a chapter has a quiz: "Chapter 1 quiz" needs its Chapter 1 above it.
 */
export function chaptersOf(course: Pick<CourseDetail, 'chapters' | 'items'>): { chapters: Chapter[]; headed: boolean } {
  const chapters = (course.chapters ?? []).map((chapter) => ({
    n: chapter.n,
    first: chapter.first_step,
    last: chapter.last_step,
    name: chapter.topic?.name ?? '',
    field: chapter.topic?.field ?? null,
    quiz: chapter.quiz && chapter.quiz.question_count > 0 ? chapter.quiz : null,
  }));
  const helps = chapters.length > 1 && chapters.length < course.items.length;
  return { chapters, headed: helps || chapters.some((chapter) => chapter.quiz) };
}

/**
 * The head of a course or concept page, laid out like the paper page's (owner, 14 Dec 2026): one
 * solid block in the area's colour (`paint.face`), flush with the header tinted the same, standing
 * on a 4 dp ledge of its deep shade (`paint.edge`). The area tag (glyph and name, as on a paper), the title in the
 * sans headline, the description at two lines (tap for the rest), then `children` (the course's
 * progress tile). The block and its words take `paint` (areaColors.ts); the pill and any tile on it
 * are surfaces of the page, black in dark: wrap `children` in PageScope.
 */
type JourneyHeroProps = {
  field: Ref | null;
  title: string;
  description: string | null;
  paint: ColorBlock;
  children?: ReactNode;
};

export function JourneyHero({ field, title, description, paint, children }: JourneyHeroProps) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={[styles.hero, { backgroundColor: paint.face, borderBottomColor: paint.edge }]}>
      {field ? <HeroAreaPill field={field} style={styles.pillStart} /> : null}
      <AppText variant="headline" accessibilityRole="header" style={{ color: paint.text }}>
        {title}
      </AppText>
      {description ? (
        <Tap feedback="none" onPress={() => setExpanded((value) => !value)} accessibilityState={{ expanded }} accessibilityHint={t('common.more')}>
          <SmoothHeight>
            <AppText variant="body" numberOfLines={expanded ? undefined : 2} style={{ color: paint.soft }}>
              {description}
            </AppText>
          </SmoothHeight>
        </Tap>
      ) : null}
      {children}
    </View>
  );
}

/**
 * A concept's lesson on its card's rail, where there is no progress to show: the marker is the
 * lesson's number in the card's ink on its solid face (the order is the point: watch, work it through,
 * try it), the title, the kind and length, and a chevron. Opens the lesson on its own. Only inside a
 * LayerCard, whose colours it takes.
 */
export const LessonStop = memo(function LessonStop({
  item,
  n,
  above,
  below,
  onPress,
}: {
  item: Pick<LearnItem, 'title' | 'kind' | 'duration_seconds'>;
  n: number;
  above: Segment;
  below: Segment;
  onPress: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const paint = useCardPaint();
  return (
    <Tap feedback="fill" onPress={onPress} accessibilityLabel={`${n}. ${item.title}`} style={styles.step}>
      <Rail above={above} below={below}>
        <View style={[styles.marker, { backgroundColor: paint.face, borderColor: paint.edge }]}>
          <AppText variant="micro" weight="bold" style={{ color: paint.ink }}>
            {n}
          </AppText>
        </View>
      </Rail>
      <View style={styles.text}>
        <AppText variant="body" weight="semibold" numberOfLines={2}>
          {item.title}
        </AppText>
        <LessonTypeIndicator kind={item.kind} extra={minutesOf(item, t)} />
      </View>
      <View style={styles.trailing}>
        <CaretRight size={16} weight="bold" color={colors.textTertiary} />
      </View>
    </Tap>
  );
});

/** The rail through a row: the segment above, the row's marker, the segment below. */
export function Rail({ above, below, children }: { above: Segment; below: Segment; children: ReactNode }) {
  const colors = useColors();
  const tone = (segment: Segment) => (segment === null ? 'transparent' : segment ? colors.accent : colors.border);
  return (
    <View style={styles.rail}>
      <View style={[styles.line, { backgroundColor: tone(above) }]} />
      {children}
      <View style={[styles.line, { backgroundColor: tone(below) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: space.lg, minHeight: 68 },
  // The current step's arrow: a small teal button on its own deeper ledge, like the primary button.
  go: { width: 32, height: 32, borderRadius: radius.sm, borderWidth: 1.5, borderBottomWidth: 3, alignItems: 'center', justifyContent: 'center' },
  rail: { width: RAIL, alignItems: 'center' },
  line: { width: 2, flex: 1 },
  marker: { width: MARKER, height: MARKER, borderRadius: radius.xs, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  // A triangle's weight sits left of its box; nudged right it reads as centred.
  playNudge: { marginLeft: 1 },
  text: { flex: 1, justifyContent: 'center', gap: space.xs, paddingVertical: space.md },
  trailing: { minWidth: 24, alignItems: 'flex-end', justifyContent: 'center' },
  milestone: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: space.lg, minHeight: 44 },
  diamond: { width: 12, height: 12, borderWidth: 2, borderRadius: 2, transform: [{ rotate: '45deg' }], marginVertical: space.xxs },
  milestoneText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // Flush with the tinted header above, so only the ledge underneath: the block stands on it.
  hero: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.lg, gap: space.sm, borderBottomWidth: BLOCK.bottom },
  pillStart: { alignSelf: 'flex-start' },
});
