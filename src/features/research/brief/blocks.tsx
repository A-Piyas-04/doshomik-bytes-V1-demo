import type {
  BriefBarsBlock,
  BriefBlock,
  BriefCompareBlock,
  BriefFactsBlock,
  BriefFindingsBlock,
  BriefFigureBlock,
  BriefFlowBlock,
  BriefForkBlock,
  BriefGapsBlock,
  BriefLeadBlock,
  BriefNote,
  BriefNotesBlock,
  BriefPointsBlock,
  BriefQuestionsBlock,
  BriefSplitBlock,
  BriefStatBlock,
  BriefTestingBlock,
  BriefTextBlock,
  BriefTopBlock,
} from '@doshomik/shared/papers';
import { Image } from 'expo-image';
import { Fragment, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useColors, useFigureFace } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowDown, ArrowRight } from '@/ui/icons';
import { PAPER_FIGURES } from './figures';
import { RichText, Rule, SourceChip, SubLabel } from './parts';

/** Numbers line up in columns. */
const TABULAR = { fontVariant: ['tabular-nums' as const] };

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
    case 'lead':
      return <Lead block={block} />;
    case 'stat':
      return <Stat block={block} />;
    case 'split':
      return <Split block={block} />;
    case 'notes':
      return <Notes block={block} />;
    case 'fork':
      return <Fork block={block} />;
    case 'testing':
      return <Testing block={block} />;
    case 'top':
      return <Top block={block} />;
    case 'figure':
      return <Figure block={block} />;
    case 'gaps':
      return <Gaps block={block} />;
  }
}

/** A label, then two or three short sentences: the Problem, the Contribution. */
function TextPart({ block }: { block: BriefTextBlock }) {
  return (
    <View style={styles.part}>
      <SubLabel>{block.label}</SubLabel>
      <RichText text={block.text} />
    </View>
  );
}

/** The research questions, each behind its "Q1" in the heading face, straight on the card. */
function Questions({ block }: { block: BriefQuestionsBlock }) {
  const DISPLAY = useFigureFace();
  return (
    <View style={styles.questions}>
      <SubLabel>{block.label}</SubLabel>
      <View accessibilityRole="list" style={styles.questionList}>
        {block.items.map((question, index) => (
          <View key={question} style={styles.question}>
            <AppText variant="title" tone="textSecondary" style={[styles.qMark, DISPLAY]} importantForAccessibility="no">
              {`Q${index + 1}`}
            </AppText>
            <AppText variant="lead" weight="medium" style={[styles.flex, styles.questionText]}>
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
  const DISPLAY = useFigureFace();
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
            <SubLabel>{item.label}</SubLabel>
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
 * A bar chart of percentages. Emphasis bars are ink, the rest the deepest yellow.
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
    <View style={[styles.track, { backgroundColor: colors.briefWell, borderColor: colors.briefDeep }]}>
      <GrowBar
        index={index}
        style={{ width: percent(item.value), backgroundColor: item.emphasis ? colors.text : colors.briefBack }}
      />
      {block.reference ? <View style={[styles.reference, { left: percent(block.reference.value), backgroundColor: colors.briefBand, borderColor: colors.briefRim }]} /> : null}
    </View>
  );

  return (
    <View style={styles.chart}>
      <View style={styles.barsHead}>
        <AppText variant="lead" weight="bold" style={styles.flex}>
          {block.title}
        </AppText>
        {block.source ? <SourceChip source={block.source} pdfUrl={pdfUrl} /> : null}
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
                <AppText variant="label" weight={item.emphasis ? (block.gain ? 'bold' : 'semibold') : 'medium'} style={styles.flex}>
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
      {block.gain ? (
        <View style={styles.pair}>
          <RichText text={`**${block.gain.value}** ${block.gain.text}`} />
          {block.gain.note ? (
            <AppText variant="caption" tone="textSecondary">
              {block.gain.note}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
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
  const DISPLAY = useFigureFace();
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
      <View style={[styles.track, { backgroundColor: colors.briefWell, borderColor: colors.briefDeep }]}>
        <GrowBar index={index} style={{ width: `${Math.max(SLIVER, (item.value / max) * 100)}%`, backgroundColor: item.emphasis ? colors.text : colors.briefBack }} />
      </View>
    </View>
  );
  return (
    <View style={styles.chart}>
      <View style={styles.barsHead}>
        <AppText variant="lead" weight="bold" style={styles.flex}>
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
    </View>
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
  const DISPLAY = useFigureFace();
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
        <SubLabel>{block.label}</SubLabel>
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

/** The section's point, as one large line. */
function Lead({ block }: { block: BriefLeadBlock }) {
  return <AppText variant="headline">{block.text}</AppText>;
}

/** The size of the data, big, with what it counts beside it, and where it comes from under both. */
function Stat({ block }: { block: BriefStatBlock }) {
  const DISPLAY = useFigureFace();
  return (
    <View style={styles.stat}>
      <View style={styles.statRow} accessible accessibilityLabel={`${block.value} ${block.title}, ${block.text}`}>
        <AppText variant="stat" style={[styles.statValue, DISPLAY]}>
          {block.value}
        </AppText>
        <View style={styles.statSide}>
          <AppText variant="bodyStrong">{block.title}</AppText>
          <AppText variant="label">{block.text}</AppText>
        </View>
      </View>
      <View style={styles.pair}>
        <AppText variant="lead" weight="bold">
          {block.source.title}
        </AppText>
        <AppText variant="body" tone="textSecondary">
          {block.source.text}
        </AppText>
      </View>
    </View>
  );
}

/** One bar for the whole, split at the first part's share, with both counts under it. */
function Split({ block }: { block: BriefSplitBlock }) {
  const DISPLAY = useFigureFace();
  const colors = useColors();
  const total = block.items[0].value + block.items[1].value;
  const share = (value: number) => ((value / total) * 100).toFixed(1);
  return (
    <View style={styles.part}>
      <SubLabel>{block.label}</SubLabel>
      <View style={[styles.splitBar, { backgroundColor: colors.briefBack }]} importantForAccessibility="no">
        <GrowBar index={0} style={{ width: `${(block.items[0].value / total) * 100}%`, backgroundColor: colors.text }} />
      </View>
      <View style={styles.columns}>
        {block.items.map((item, index) => (
          <View key={item.label} style={styles.flex} accessible accessibilityLabel={`${item.label}: ${item.value}, ${share(item.value)}%`}>
            <AppText variant="headline" style={[styles.splitValue, DISPLAY, TABULAR]}>
              {String(item.value)}
            </AppText>
            <View style={styles.key}>
              <View style={[styles.swatch, { backgroundColor: index === 0 ? colors.text : colors.briefBack }]} />
              <AppText variant="label" style={styles.shrink}>{`${item.label} · ${share(item.value)}%`}</AppText>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function NoteLines({ items, accent }: { items: BriefNote[]; accent?: boolean }) {
  return items.map((item) => <RichText key={item.term} text={`**${item.term}:** ${item.text}`} variant="body" tone={accent ? 'accent' : 'text'} />);
}

/** Lines that open with a bold term. */
function Notes({ block }: { block: BriefNotesBlock }) {
  return (
    <View style={styles.part}>
      {block.label ? <SubLabel>{block.label}</SubLabel> : null}
      <NoteLines items={block.items} accent={block.tone === 'accent'} />
    </View>
  );
}

/**
 * One input, two methods: a connector drawn from the middle of the card to the middle of each
 * branch, at any width. The branches are the only boxes, because they are the diagram's nodes.
 */
function Fork({ block }: { block: BriefForkBlock }) {
  const DISPLAY = useFigureFace();
  const colors = useColors();
  const line = { borderColor: colors.text };
  return (
    <View style={styles.part}>
      <SubLabel>{block.label}</SubLabel>
      <AppText variant="lead" weight="bold">
        {block.input}
      </AppText>
      <View>
        <View style={styles.connector} importantForAccessibility="no-hide-descendants">
          <View style={[styles.stem, { backgroundColor: colors.text }]} />
          <View style={styles.flex}>
            <View style={[styles.armLeft, line]} />
          </View>
          <View style={styles.flex}>
            <View style={[styles.armRight, line]} />
          </View>
        </View>
        <View style={styles.branches}>
          {block.branches.map((branch) => (
            <View key={branch.title} style={[styles.branch, { backgroundColor: colors.briefWell, borderColor: colors.briefDeep }]} accessible>
              <AppText variant="headline" style={DISPLAY}>
                {branch.title}
              </AppText>
              <AppText variant="bodyStrong">{branch.method}</AppText>
              <AppText variant="body">{branch.text}</AppText>
            </View>
          ))}
        </View>
      </View>
      {block.notes ? <NoteLines items={block.notes} /> : null}
    </View>
  );
}

/** What was compared, then the folds as a row of blocks: the ink one is held out to test. */
function Testing({ block }: { block: BriefTestingBlock }) {
  const colors = useColors();
  const { folds } = block;
  return (
    <View style={styles.stat}>
      <View style={styles.pair}>
        <SubLabel>{block.label}</SubLabel>
        <AppText variant="lead" weight="bold">
          {block.title}
        </AppText>
        <AppText variant="body">{block.text}</AppText>
      </View>
      <View style={styles.part}>
        <AppText variant="lead" weight="bold">
          {folds.title}
        </AppText>
        <View style={styles.folds} importantForAccessibility="no-hide-descendants">
          {Array.from({ length: folds.count }, (_, index) => {
            const tests = index === folds.count - 1;
            return <View key={index} style={[styles.fold, { backgroundColor: tests ? colors.text : colors.briefBand, borderColor: tests ? colors.text : colors.briefBack }]} />;
          })}
        </View>
        <AppText variant="bodyStrong">{folds.caption}</AppText>
        <AppText variant="body" tone="textSecondary">
          {folds.text}
        </AppText>
      </View>
      {block.notes ? <NoteLines items={block.notes} /> : null}
    </View>
  );
}

/** The top of a ranking: each on its number, in reading size, under the question it answers. */
function Top({ block }: { block: BriefTopBlock }) {
  const colors = useColors();
  return (
    <View style={styles.chart}>
      <AppText variant="lead" weight="bold" accessibilityRole="header">
        {block.title}
      </AppText>
      <AppText variant="body">{block.text}</AppText>
      <View accessibilityRole="list" style={styles.part}>
        {block.items.map((item, index) => (
          <View key={item} style={styles.rank} accessible accessibilityLabel={`${index + 1}. ${item}`}>
            <View style={[styles.rankMark, { backgroundColor: colors.briefBand }]}>
              <AppText variant="caption" weight="bold">
                {String(index + 1)}
              </AppText>
            </View>
            <AppText variant="reading" weight="bold" style={styles.flex}>
              {item}
            </AppText>
          </View>
        ))}
      </View>
      {block.note ? (
        <AppText variant="body" tone="textSecondary">
          {block.note}
        </AppText>
      ) : null}
    </View>
  );
}

/** The paper's own figure, whole and unaltered, under the number it explains. Without the file, the words still stand. */
function Figure({ block }: { block: BriefFigureBlock }) {
  const DISPLAY = useFigureFace();
  const colors = useColors();
  const figure = PAPER_FIGURES[block.image];
  return (
    <View style={styles.chart}>
      <AppText variant="lead" weight="bold" accessibilityRole="header">
        {block.title}
      </AppText>
      <View style={styles.statRow} accessible accessibilityLabel={`${block.value} ${block.text.replace(/\*\*/g, '')}`}>
        <AppText variant="headline" style={[styles.figureValue, DISPLAY]}>
          {block.value}
        </AppText>
        <View style={styles.flex}>
          <RichText text={block.text} variant="body" />
        </View>
      </View>
      {figure ? (
        <View style={styles.part}>
          <AppText variant="bodyStrong">{block.heading}</AppText>
          <View style={[styles.figure, { borderColor: colors.briefDeep }]}>
            <Image source={figure.source} style={{ width: '100%', aspectRatio: figure.width / figure.height }} contentFit="contain" accessible accessibilityLabel={block.alt} />
          </View>
        </View>
      ) : null}
      <AppText variant="body">{block.caption}</AppText>
      {block.note ? (
        <AppText variant="body" tone="textSecondary">
          {block.note}
        </AppText>
      ) : null}
    </View>
  );
}

/** Each gap in ink with the step that would fill it under an arrow in teal, a hairline between pairs. */
function Gaps({ block }: { block: BriefGapsBlock }) {
  const colors = useColors();
  return (
    <View style={styles.chart}>
      <SubLabel>{block.label}</SubLabel>
      {block.items.map((item) => (
        <Fragment key={item.gap}>
          <View style={styles.pair}>
            <AppText variant="lead" weight="bold">
              {item.gap}
            </AppText>
            <View style={styles.point}>
              <View style={styles.pointMark}>
                <ArrowRight size={14} weight="bold" color={colors.accent} />
              </View>
              <AppText variant="reading" tone="accent" style={styles.flex}>
                {item.next}
              </AppText>
            </View>
          </View>
          <Rule />
        </Fragment>
      ))}
      {block.note ? (
        <AppText variant="body" tone="textSecondary">
          {block.note}
        </AppText>
      ) : null}
    </View>
  );
}

const FORK_GAP = space.md;

const styles = StyleSheet.create({
  chart: { gap: space.md },
  pair: { gap: space.xs },
  shrink: { flexShrink: 1 },
  stat: { gap: space.lg },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  statValue: { fontSize: 31, lineHeight: 40 },
  statSide: { flex: 1, gap: 2 },
  splitBar: { height: 16, borderRadius: 4, overflow: 'hidden' },
  splitValue: { fontSize: 22, lineHeight: 30 },
  columns: { flexDirection: 'row', gap: space.md },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  connector: { height: 22, flexDirection: 'row', gap: FORK_GAP },
  stem: { position: 'absolute', left: '50%', marginLeft: -1, top: 0, width: 2, height: 11 },
  armLeft: { position: 'absolute', left: '50%', right: -FORK_GAP / 2, top: 10, bottom: 0, borderTopWidth: 2, borderLeftWidth: 2 },
  armRight: { position: 'absolute', right: '50%', left: -FORK_GAP / 2, top: 10, bottom: 0, borderTopWidth: 2, borderRightWidth: 2 },
  branches: { flexDirection: 'row', gap: FORK_GAP },
  branch: { flex: 1, borderWidth: 1.5, borderRadius: radius.sm, padding: space.md, gap: space.xs },
  folds: { flexDirection: 'row', gap: space.xs },
  fold: { flex: 1, height: 16, borderRadius: 3, borderWidth: 1.5 },
  figure: { borderWidth: 1.5, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  figureValue: { fontSize: 24, lineHeight: 32 },
  rank: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  rankMark: { width: 23, height: 23, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  part: { gap: space.sm },
  questions: { gap: space.md },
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
