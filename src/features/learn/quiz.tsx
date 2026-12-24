import { useEffect, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { AnswerResult, Question, TopicRef } from '@/api/types';
import { useT } from '@/i18n';
import { hasBengali } from '@/lib/script';
import { go } from '@/shell/nav';
import { fontFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowRight, Check, CheckCircle, Lightbulb, X } from '@/ui/icons';
import { noOutline } from '@/ui/noOutline';
import { usePop } from '@/ui/Pop';
import { EDGE, Raised, RaisedTap } from '@/ui/Raised';
import { Bone, Pulse } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';

/**
 * The questions with each multiple-choice question's options in an order of its own, fixed for
 * `seed` (one per session, so the order holds while you answer and changes next time). Questions
 * are written with the right answer anywhere, often first; without this, "always pick A" would pass.
 * The server checks the answer's text, so the order is the app's alone.
 */
export function shuffleOptions(questions: Question[], seed: string): Question[] {
  return questions.map((question) => {
    if (!question.options || question.options.length < 2) return question;
    const options = [...question.options];
    let state = hash(`${seed}:${question.id}`);
    for (let i = options.length - 1; i > 0; i--) {
      // xorshift32: small, fast and plenty for an order.
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      const j = (state >>> 0) % (i + 1);
      [options[i], options[j]] = [options[j]!, options[i]!];
    }
    return { ...question, options };
  });
}

/** FNV-1a over the string's UTF-16 code units; never 0 (xorshift's fixed point). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0 || 1;
}

/**
 * Where an option stands: `idle` and `picked` before the answer is checked; after it, `correct` (the
 * right answer, whether you picked it or not), `wrong` (your pick, when it wasn't right) and
 * `dimmed` (the rest).
 */
export type OptionState = 'idle' | 'picked' | 'correct' | 'wrong' | 'dimmed';

/**
 * One answer to choose, on a raised surface that dips when pressed. Picking it outlines it in teal
 * and tints its letter, nothing more, so a choice never looks like a verdict. Once checked, the
 * right answer fills teal with a check and says "Correct answer", a wrong pick turns red with a
 * cross and says "Your answer", and the rest step back without fading out of reading. Long answers
 * wrap with the letter on their first line.
 */
export function QuizOption({ letter, label, state, onPress }: { letter: string; label: string; state: OptionState; onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  const pick = usePop(state === 'picked');
  const reveal = usePop(state === 'correct' || state === 'wrong');
  const locked = state === 'correct' || state === 'wrong' || state === 'dimmed';

  const look = {
    idle: { edge: colors.border, face: colors.surface, box: colors.elevated, mark: colors.textSecondary },
    picked: { edge: colors.accent, face: colors.surface, box: colors.accentWash, mark: colors.accent },
    // A solid white face on the solid teal rim, never a see-through wash (owner, 14 Dec 2026).
    correct: { edge: colors.accent, face: colors.surface, box: colors.accent, mark: colors.onAccent },
    wrong: { edge: colors.danger, face: colors.surface, box: colors.danger, mark: colors.onAccent },
    dimmed: { edge: colors.divider, face: colors.surface, box: colors.elevated, mark: colors.textTertiary },
  }[state];
  const note = state === 'correct' ? t('practice.correctAnswer') : state === 'wrong' ? t('practice.yourAnswer') : null;

  return (
    <RaisedTap
      disabled={locked}
      accessibilityRole="radio"
      accessibilityLabel={[`${letter}. ${label}`, note].filter(Boolean).join(', ')}
      accessibilityState={{ checked: state === 'picked', disabled: locked }}
      onPress={onPress}
      edge={look.edge}
      face={look.face}
      style={styles.option}
    >
      <Animated.View style={pick.style}>
        <Animated.View style={[styles.box, { backgroundColor: look.box }, reveal.style]}>
          {state === 'correct' ? (
            <Check size={16} weight="bold" color={look.mark} />
          ) : state === 'wrong' ? (
            <X size={16} weight="bold" color={look.mark} />
          ) : (
            <AppText variant="mono" weight="bold" style={{ color: look.mark }}>
              {letter}
            </AppText>
          )}
        </Animated.View>
      </Animated.View>
      <View style={styles.optionText}>
        <AppText variant="reading" weight={state === 'idle' || state === 'dimmed' ? 'medium' : 'semibold'} tone={state === 'dimmed' ? 'textSecondary' : 'text'}>
          {label}
        </AppText>
        {note ? (
          <AppText variant="caption" weight="semibold" style={{ color: state === 'correct' ? colors.accent : colors.danger }}>
            {note}
          </AppText>
        ) : null}
      </View>
    </RaisedTap>
  );
}

/** iOS's decimal pad has no minus key, so a negative answer needs the numbers-and-punctuation keyboard there. */
const NUMBER_KEYBOARD = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'decimal-pad';

/**
 * The short answer box: labelled, raised, one roomy line in a larger size than body text. A number
 * answer opens the number keyboard; Return submits. Locked once checked, with its edge in the
 * answer's colour.
 */
export function ShortAnswer({
  value,
  onChange,
  onSubmit,
  numeric,
  result,
  ref,
}: {
  value: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  numeric?: boolean;
  result: AnswerResult | null;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const t = useT();
  const colors = useColors();
  const bengali = hasBengali(value);
  const edge = result ? (result.correct ? colors.accent : colors.danger) : colors.border;
  return (
    <View style={styles.short}>
      <AppText variant="label" weight="semibold" tone="textSecondary">
        {t('practice.yourAnswer')}
      </AppText>
      <Raised edge={edge} face={colors.surface}>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChange}
          editable={!result}
          placeholder={numeric ? t('practice.typeNumber') : t('practice.typeAnswer')}
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          accessibilityLabel={t('practice.yourAnswer')}
          keyboardType={numeric ? NUMBER_KEYBOARD : 'default'}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          submitBehavior="blurAndSubmit"
          onSubmitEditing={onSubmit}
          style={[
            noOutline,
            styles.input,
            { color: colors.text, fontFamily: fontFamily('sans', 'medium', bengali ? 'bengali' : 'latin'), lineHeight: bengali ? 28 : 24 },
          ]}
        />
      </Raised>
    </View>
  );
}

/**
 * The verdict, right under the question it answers: a white surface on a solid teal rim and ledge
 * when right, on the grey edge when not (no red block; the wrong option already says so), raised
 * like the options above it. No see-through wash (owner, 14 Dec 2026). Then the correct answer on its own line,
 * "Why this is correct" in reading size, and a way back to the concept. It rises into place; the
 * screen scrolls to it.
 */
export function AnswerFeedback({ result, topic }: { result: AnswerResult; topic: TopicRef | null }) {
  const t = useT();
  const colors = useColors();
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      accessibilityLiveRegion="polite"
      style={[
        styles.feedback,
        { backgroundColor: colors.surface, borderColor: result.correct ? colors.accent : colors.edge },
      ]}
    >
      <View style={styles.verdict}>
        {result.correct ? <CheckCircle size={24} weight="fill" color={colors.accent} /> : <Lightbulb size={24} weight="duotone" color={colors.text} />}
        <AppText variant="title" style={[styles.flex, { color: result.correct ? colors.accent : colors.text }]}>
          {result.correct ? t('practice.right') : t('practice.incorrect')}
        </AppText>
        {result.xp?.awarded ? (
          <AppText variant="mono" weight="semibold" style={{ color: colors.highlightText }}>
            {t('xp.gained', { n: result.xp.awarded })}
          </AppText>
        ) : null}
      </View>
      {!result.correct ? (
        <View style={styles.block}>
          <AppText variant="label" weight="semibold" tone="textSecondary">
            {t('practice.correctAnswer')}
          </AppText>
          <AppText variant="lead">{result.correct_answer}</AppText>
        </View>
      ) : null}
      {result.explanation ? (
        <View style={styles.block}>
          <AppText variant="label" weight="semibold" tone="textSecondary">
            {t('practice.whyCorrect')}
          </AppText>
          <AppText variant="reading">{result.explanation}</AppText>
        </View>
      ) : null}
      {topic ? (
        <Tap onPress={() => go.topic(topic.slug)} hitSlop={8} style={styles.revisit} accessibilityRole="link">
          <AppText variant="label" weight="semibold" tone="accent">
            {t('practice.revisit', { concept: topic.name })}
          </AppText>
          <ArrowRight size={14} weight="bold" color={colors.accent} />
        </Tap>
      ) : null}
    </Animated.View>
  );
}

/**
 * Where you are in a session. One segment per question: answered ones fill teal (right or wrong:
 * finishing is the progress), the current one is ink, the rest pale grey. Under it, the question number
 * and, once you've answered one, a quiet tally ("✓ 2 right · 1 to review") with no red in it.
 */
export function QuestionProgress({
  total,
  current,
  answered,
  blind,
}: {
  total: number;
  current: number;
  answered: (boolean | null)[];
  /** An exam: the segments fill as you answer, but the right and wrong tally waits for the results. */
  blind?: boolean;
}) {
  const t = useT();
  const colors = useColors();
  const right = blind ? 0 : answered.filter((a) => a === true).length;
  const review = blind ? 0 : answered.filter((a) => a === false).length;
  return (
    <View style={styles.progress}>
      <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: total }, (_, i) => (
          <Segment key={i} done={answered[i] != null} current={i === current} />
        ))}
      </View>
      <View style={styles.tally}>
        <AppText variant="label" weight="semibold" tone="textSecondary" style={styles.flex}>
          {t('practice.progress', { n: current + 1, total })}
        </AppText>
        {right + review > 0 ? (
          <View style={styles.count} accessible accessibilityLabel={t('practice.tally', { right, review })}>
            {right > 0 ? <Check size={14} weight="bold" color={colors.accent} /> : null}
            <AppText variant="label" weight="semibold" tone="textSecondary">
              {t('practice.tally', { right, review })}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Segment({ done, current }: { done: boolean; current: boolean }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const fill = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    fill.set(reduced ? (done ? 1 : 0) : withTiming(done ? 1 : 0, { duration: 260, easing: Easing.out(Easing.cubic) }));
  }, [done, reduced, fill]);
  const style = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  return (
    <View style={[styles.segment, { backgroundColor: current ? colors.inverse : colors.elevated }]}>
      <Animated.View style={[styles.segmentFill, { backgroundColor: colors.accent }, style]} />
    </View>
  );
}

/** A question loading: the progress row, the concept, two lines of question and four options. */
export function QuestionSkeleton() {
  const colors = useColors();
  return (
    <Pulse style={styles.skeleton}>
      <View style={styles.segments}>
        {Array.from({ length: 10 }, (_, i) => (
          <Bone key={i} height={6} style={styles.flex} />
        ))}
      </View>
      <Bone width={120} height={12} />
      <View style={styles.skeletonQuestion}>
        <Bone width="92%" height={22} />
        <Bone width="64%" height={22} />
      </View>
      <Bone width={140} height={12} />
      {Array.from({ length: 4 }, (_, i) => (
        <View key={i} style={[styles.skeletonOption, { borderColor: colors.elevated }]}>
          <Bone width={28} height={28} />
          <Bone width={`${70 - i * 8}%`} height={14} />
        </View>
      ))}
    </Pulse>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  option: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: 58, paddingHorizontal: space.md, paddingVertical: space.md },
  box: { width: 28, height: 28, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  // The first line (23 dp) centred on the 28 dp letter box.
  optionText: { flex: 1, gap: space.xxs, paddingTop: 2 },
  short: { gap: space.sm },
  input: { minHeight: 60, paddingHorizontal: space.lg, paddingVertical: space.md, fontSize: 18 },
  feedback: { gap: space.md, padding: space.lg, borderRadius: radius.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  block: { gap: space.xs },
  revisit: { flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', minHeight: 32 },
  progress: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.sm, gap: space.sm },
  segments: { flexDirection: 'row', gap: space.xs },
  segment: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  segmentFill: { height: '100%' },
  tally: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 20 },
  count: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  skeleton: { padding: layout.screenPadding, gap: space.lg },
  skeletonQuestion: { gap: space.sm, marginVertical: space.xs },
  skeletonOption: { flexDirection: 'row', alignItems: 'center', gap: space.md, height: 58, paddingHorizontal: space.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom, borderRadius: radius.md },
});
