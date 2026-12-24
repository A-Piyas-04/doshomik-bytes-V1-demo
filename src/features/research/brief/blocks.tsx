import type {
  BriefBarsBlock,
  BriefBlock,
  BriefCompareBlock,
  BriefFactsBlock,
  BriefFindingsBlock,
  BriefFlowBlock,
  BriefPointsBlock,
  BriefQuestionsBlock,
  BriefTextBlock,
} from '@doshomik/shared/papers';
import { Fragment, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { displayFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowDown, ArrowRight } from '@/ui/icons';
import { PartLabel, RichText, SourceChip, Well } from './parts';

/** Numbers line up in columns. */
const TABULAR = { fontVariant: ['tabular-nums' as const] };
const DISPLAY = { fontFamily: displayFamily('latin') };

/** One block of a section, drawn the way its kind of content reads best. */
export function BlockView({ block, pdfUrl }: { block: BriefBlock; pdfUrl: string | null }) {
  switch (block.kind) {
    case 'text':
      return <TextPart block={block} />;
    case 'questions':
      return <Questions block={block} />;
    case 'flow':
      return <Flow block={block} pdfUrl={pdfUrl} />;
    case 'facts':
      return <Facts block={block} />;
    case 'bars':
      return <Bars block={block} pdfUrl={pdfUrl} />;
    case 'compare':
      return <Compare block={block} pdfUrl={pdfUrl} />;
    case 'findings':
      return <Findings block={block} />;
    case 'points':
      return <Points block={block} pdfUrl={pdfUrl} />;
  }
}

/** A label, then two or three short sentences: the Problem, the Contribution. */
function TextPart({ block }: { block: BriefTextBlock }) {
  return (
    <View style={styles.part}>
      <PartLabel>{block.label}</PartLabel>
      <RichText text={block.text} />
    </View>
  );
}

/**
 * The research questions, set apart from the Problem by design, not by a new colour: a deeper
 * yellow panel with a firm rim, each question behind a large "Q1" in the heading face.
 */
function Questions({ block }: { block: BriefQuestionsBlock }) {
  const colors = useColors();
  return (
    <View style={[styles.questions, { backgroundColor: colors.briefDeep, borderColor: colors.briefRim }]}>
      <PartLabel>{block.label}</PartLabel>
      <View accessibilityRole="list" style={styles.questionList}>
        {block.items.map((question, index) => (
          <View key={question} style={styles.question}>
            <AppText variant="title" style={[styles.qMark, DISPLAY]} importantForAccessibility="no">
              {`Q${index + 1}`}
            </AppText>
            <AppText variant="lead" style={[styles.flex, styles.questionText]}>
              {question}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * A process as a flowchart: each step on a numbered node, joined by arrows, with one line and its
 * data size. The nodes are outlined squares on the band yellow, so they read as a diagram.
 */
function Flow({ block, pdfUrl }: { block: BriefFlowBlock; pdfUrl: string | null }) {
  const colors = useColors();
  const arrow = (
    <View style={styles.arrowRail}>
      <View style={[styles.arrowLine, { backgroundColor: colors.briefRim }]} />
      <ArrowDown size={14} weight="bold" color={colors.briefRim} />
    </View>
  );
  return (
    <View style={styles.flow}>
      <View accessibilityRole="list">
        {block.steps.map((step, index) => (
          <Fragment key={step.title}>
            {index > 0 ? arrow : null}
            <View style={styles.step}>
              <View style={[styles.stepNode, { borderColor: colors.briefRim, backgroundColor: colors.briefBand }]}>
                <AppText variant="bodyStrong" tone="onPractice" style={[DISPLAY, styles.stepNumber]}>
                  {index + 1}
                </AppText>
              </View>
              <View style={styles.stepBody}>
                <AppText variant="bodyStrong" style={styles.stepTitle}>
                  {step.title}
                </AppText>
                <RichText text={step.text} variant="body" />
                {step.data ? (
                  <AppText variant="mono" tone="text" style={styles.stepData}>
                    {step.data}
                  </AppText>
                ) : null}
              </View>
            </View>
          </Fragment>
        ))}
      </View>
      {block.source ? (
        <View style={styles.flowSource}>
          <SourceChip source={block.source} pdfUrl={pdfUrl} />
        </View>
      ) : null}
    </View>
  );
}

/** A spec list: the term on the left in small caps, one line on the right, rows on a yellow rule. */
function Facts({ block }: { block: BriefFactsBlock }) {
  const colors = useColors();
  return (
    <View>
      {block.items.map((item, index) => (
        <View
          key={item.label}
          style={[styles.fact, index > 0 ? { borderTopColor: colors.briefDeep, borderTopWidth: 1.5 } : styles.factFirst]}
          accessible
          accessibilityLabel={`${item.label}: ${item.text.replace(/\*\*/g, '')}`}
        >
          <View style={styles.factLabel}>
            <PartLabel>{item.label}</PartLabel>
          </View>
          <View style={styles.flex}>
            <RichText text={item.text} variant="body" />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Labels longer than this go above their bar, so a long label never squeezes the bar. */
const INLINE_LABEL_MAX = 15;

/**
 * A bar chart of percentages in a sunken well. Emphasis bars are ink, the rest the deepest yellow.
 * Bars grow from the left when the chart appears. A reference value (50%, a tie) is a mark through
 * every track at the same place, named once above the first track.
 */
function Bars({ block, pdfUrl }: { block: BriefBarsBlock; pdfUrl: string | null }) {
  const colors = useColors();
  const max = block.max ?? Math.max(...block.items.map((item) => item.value));
  const stacked = !!block.reference || block.items.some((item) => item.label.length > INLINE_LABEL_MAX);
  const percent = (value: number) => `${Math.min(100, (value / max) * 100)}%` as const;
  const valueText = (item: BriefBarsBlock['items'][number]) => `${item.value}%${item.plusMinus ? ` ±${item.plusMinus}` : ''}`;

  const track = (item: BriefBarsBlock['items'][number], index: number) => (
    <View style={[styles.track, { backgroundColor: colors.briefFace, borderColor: colors.briefDeep }]}>
      <GrowBar
        index={index}
        style={{ width: percent(item.value), backgroundColor: item.emphasis ? colors.text : colors.briefBack }}
      />
      {block.reference ? <View style={[styles.reference, { left: percent(block.reference.value), backgroundColor: colors.briefBand, borderColor: colors.briefRim }]} /> : null}
    </View>
  );

  return (
    <Well>
      <View style={styles.barsHead}>
        <AppText variant="bodyStrong" style={styles.flex}>
          {block.title}
        </AppText>
        <SourceChip source={block.source} pdfUrl={pdfUrl} />
      </View>
      {block.meaning ? <RichText text={block.meaning} variant="body" /> : null}
      <View style={stacked ? styles.barsStacked : styles.barsInline} accessibilityRole="list">
        {block.reference ? (
          <View style={styles.referenceRow} importantForAccessibility="no-hide-descendants">
            <AppText variant="meta" tone="text" style={[styles.referenceLabel, { left: percent(block.reference.value) }]}>
              {`${block.reference.label} ${block.reference.value}%`}
            </AppText>
          </View>
        ) : null}
        {block.items.map((item, index) =>
          stacked ? (
            <View key={item.label} style={styles.barStacked} accessible accessibilityLabel={`${item.label}: ${valueText(item)}`}>
              <View style={styles.barHead}>
                <AppText variant="label" weight={item.emphasis ? 'semibold' : 'medium'} style={styles.flex}>
                  {item.label}
                </AppText>
                <AppText variant="bodyStrong" style={TABULAR}>
                  {valueText(item)}
                </AppText>
              </View>
              {track(item, index)}
            </View>
          ) : (
            <View key={item.label} style={styles.barInline} accessible accessibilityLabel={`${item.label}: ${valueText(item)}`}>
              <AppText variant="label" weight={item.emphasis ? 'bold' : 'medium'} numberOfLines={1} style={styles.barLabel}>
                {item.label}
              </AppText>
              <View style={styles.flex}>{track(item, index)}</View>
              <AppText variant="label" weight="bold" style={[styles.barValue, TABULAR]}>
                {valueText(item)}
              </AppText>
            </View>
          ),
        )}
      </View>
      {block.note ? (
        <AppText variant="caption" tone="textSecondary">
          {block.note}
        </AppText>
      ) : null}
    </Well>
  );
}

/** A side too small to see at its true scale (1.3 beside 175) still shows as a sliver. */
const SLIVER = 1.5;

/**
 * Two numbers side by side, big, each over a bar to the same scale: a before and an after joined by
 * an arrow, or two groups with a rule between them. The paper's own side is ink, the other the deep yellow, as in
 * the bar charts.
 */
function Compare({ block, pdfUrl }: { block: BriefCompareBlock; pdfUrl: string | null }) {
  const colors = useColors();
  const max = Math.max(...block.items.map((item) => item.value));
  const side = (item: BriefCompareBlock['items'][number], index: number) => (
    <View style={styles.compareSide} accessible accessibilityLabel={`${item.label}: ${item.display}`}>
      <AppText variant="label" weight={item.emphasis ? 'bold' : 'medium'} numberOfLines={1}>
        {item.label}
      </AppText>
      <AppText variant="headline" style={[DISPLAY, TABULAR]} numberOfLines={1}>
        {item.display}
      </AppText>
      <View style={[styles.track, { backgroundColor: colors.briefFace, borderColor: colors.briefDeep }]}>
        <GrowBar index={index} style={{ width: `${Math.max(SLIVER, (item.value / max) * 100)}%`, backgroundColor: item.emphasis ? colors.text : colors.briefBack }} />
      </View>
    </View>
  );
  return (
    <Well>
      <View style={styles.barsHead}>
        <AppText variant="bodyStrong" style={styles.flex}>
          {block.title}
        </AppText>
        <SourceChip source={block.source} pdfUrl={pdfUrl} />
      </View>
      <View style={styles.compare}>
        {side(block.items[0], 0)}
        {block.relation === 'change' ? <ArrowRight size={18} weight="bold" color={colors.text} /> : <View style={[styles.compareRule, { backgroundColor: colors.briefDeep }]} />}
        {side(block.items[1], 1)}
      </View>
      <RichText text={block.text} variant="body" />
    </Well>
  );
}

/** A bar that grows from the left edge when it first appears, one after another. */
function GrowBar({ index, style }: { index: number; style: { width: `${number}%`; backgroundColor: string } }) {
  const reduced = useReducedMotion();
  const grow = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    grow.set(withDelay(240 + index * 70, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })));
  }, [grow, index, reduced]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scaleX: grow.get() }] }));
  return <Animated.View style={[styles.fill, style, animated]} />;
}

/** Results as a big figure in the heading face and one line on what it means. */
function Findings({ block }: { block: BriefFindingsBlock }) {
  const colors = useColors();
  return (
    <View>
      {block.items.map((item, index) => (
        <View key={item.value} style={[styles.finding, index > 0 ? { borderTopColor: colors.briefDeep, borderTopWidth: 1.5 } : styles.factFirst]}>
          <AppText variant="title" style={[styles.findingValue, DISPLAY, TABULAR]} numberOfLines={1}>
            {item.value}
          </AppText>
          <View style={styles.flex}>
            <RichText text={item.text} variant="body" />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Limitations or future work, one line each. A limitation is marked with a square, a direction with an arrow. */
function Points({ block, pdfUrl }: { block: BriefPointsBlock; pdfUrl: string | null }) {
  const colors = useColors();
  const ahead = block.role === 'future';
  return (
    <View style={styles.points}>
      <View style={styles.pointsHead}>
        <PartLabel>{block.label}</PartLabel>
        {block.source ? <SourceChip source={block.source} pdfUrl={pdfUrl} /> : null}
      </View>
      {block.items.map((item) => (
        <View key={item} style={styles.point}>
          <View style={styles.pointMark}>
            {ahead ? <ArrowRight size={14} weight="bold" color={colors.text} /> : <View style={[styles.square, { backgroundColor: colors.text }]} />}
          </View>
          <View style={styles.flex}>
            <RichText text={item} variant="body" />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  part: { gap: space.sm },
  questions: { borderWidth: 2, borderRadius: radius.sm, padding: space.md + 2, gap: space.md },
  questionList: { gap: space.md },
  question: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  qMark: { width: 34, fontSize: 15, lineHeight: 22 },
  questionText: { fontSize: 16, lineHeight: 22 },
  flow: { gap: space.xs },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepNode: { width: 34, height: 34, borderRadius: radius.xs, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  stepNumber: { fontSize: 15, lineHeight: 20 },
  stepBody: { flex: 1, gap: 2, paddingTop: 1 },
  stepTitle: { fontSize: 15, lineHeight: 20 },
  stepData: { marginTop: 2 },
  // The arrow sits under the step nodes' centre (34 / 2).
  arrowRail: { width: 34, alignItems: 'center', height: 24, justifyContent: 'flex-end' },
  arrowLine: { position: 'absolute', top: 2, bottom: 8, width: 2 },
  flowSource: { alignItems: 'flex-end' },
  fact: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm + 2, alignItems: 'flex-start' },
  factFirst: { paddingTop: 0 },
  factLabel: { width: 92, paddingTop: 3 },
  barsHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  barsStacked: { gap: space.sm + 2 },
  barsInline: { gap: 8 },
  barStacked: { gap: 4 },
  barHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  barInline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  barLabel: { width: 98 },
  barValue: { width: 46, textAlign: 'right' },
  compare: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  compareSide: { flex: 1, gap: space.xxs },
  compareRule: { width: 1.5, alignSelf: 'stretch' },
  track: { height: 14, borderRadius: 3, borderWidth: 1.5, overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, transformOrigin: 'left' },
  // Yellow with an ink edge, so the line shows on an ink bar and on the empty track alike.
  reference: { position: 'absolute', top: -1, bottom: -1, width: 4, marginLeft: -2, borderLeftWidth: 1, borderRightWidth: 1 },
  referenceRow: { height: 14 },
  referenceLabel: { position: 'absolute', top: 0, fontSize: 10, lineHeight: 14, transform: [{ translateX: -22 }] },
  finding: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm + 2, alignItems: 'center' },
  findingValue: { width: 72, fontSize: 18, lineHeight: 24 },
  points: { gap: space.sm },
  pointsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  point: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  pointMark: { width: 14, height: 20, alignItems: 'center', justifyContent: 'center' },
  square: { width: 6, height: 6, borderRadius: 1 },
});
