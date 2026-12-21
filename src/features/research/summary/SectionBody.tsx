import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CardContent, PaperSummarySection } from '@/api/types';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import type { AreaColor } from '@/theme/areaColors';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { block } from '@/ui/Raised';
import { FigureView } from './FigureView';
import { figuresFor, partHasContent, partNumber, sentencesOf, splitHead, type SummaryPart } from './sections';

// One part of the paper, laid out by what it is rather than as paragraphs: the key idea and the
// main question as a headline block in the area's wash, statements as a lead line and its points,
// the method as numbered steps on a line, contributions and applications as numbered items with a
// bold head. The same body serves the part's window and the View all page.
// docs/frontend-implementation-notes.md §20.

/** The one coloured block of a part: its headline sentence on the area's solid colour. */
function Headline({ label, text, area }: { label?: string; text: string; area: AreaColor }) {
  const paint = area.block;
  return (
    <View style={[styles.headline, block(paint.face, paint.edge)]}>
      {label ? (
        <AppText variant="meta" style={{ color: paint.ink }}>
          {label}
        </AppText>
      ) : null}
      <AppText variant="question" style={{ color: paint.text }}>
        {text}
      </AppText>
    </View>
  );
}

/** Sentences as separate points: a small square in the area's colour, a hairline between them. */
function Points({ items, area }: { items: string[]; area: AreaColor }) {
  const colors = useColors();
  return (
    <View>
      {items.map((item, index) => (
        <View key={index} style={[styles.point, index > 0 ? { borderTopColor: colors.divider, borderTopWidth: StyleSheet.hairlineWidth } : null]}>
          <View style={[styles.marker, { backgroundColor: area.solid }]} />
          <AppText variant="reading" style={styles.flex}>
            {item}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** A statement: its first sentence as the lead line, the rest as points. */
function Statement({ paragraphs, area }: { paragraphs: string[]; area: AreaColor }) {
  const [first, ...rest] = paragraphs.flatMap(sentencesOf);
  if (!first) return null;
  return (
    <View style={styles.stack}>
      <AppText variant="lead">{first}</AppText>
      {rest.length ? <Points items={rest} area={area} /> : null}
    </View>
  );
}

/** An item with its head ("Scaled dot-product attention: …", or its first sentence) in bold. */
function HeadedText({ text }: { text: string }) {
  const { head, rest } = splitHead(text);
  return (
    <AppText variant="reading" style={styles.flex}>
      {head ? (
        <AppText variant="reading" weight="bold">
          {rest ? `${head} ` : head}
        </AppText>
      ) : null}
      {rest}
    </AppText>
  );
}

/** Numbered items: a large mono number in the area's ink, the item beside it, hairlines between. */
function Numbered({ items, area }: { items: string[]; area: AreaColor }) {
  const colors = useColors();
  return (
    <View>
      {items.map((item, index) => (
        <View key={index} style={[styles.numbered, index > 0 ? { borderTopColor: colors.divider, borderTopWidth: StyleSheet.hairlineWidth } : null]}>
          <AppText variant="mono" style={[styles.bigNumber, { color: area.ink }]}>
            {partNumber(index + 1)}
          </AppText>
          <HeadedText text={item} />
        </View>
      ))}
    </View>
  );
}

/** The method as steps: numbered rings on a line that runs from the first step to the last. */
function Steps({ items, area }: { items: string[]; area: AreaColor }) {
  const colors = useColors();
  return (
    <View>
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <View key={index} style={styles.step}>
            <View style={styles.rail}>
              <View style={[styles.ring, { borderColor: area.solid, backgroundColor: colors.surface }]}>
                <AppText variant="mono" weight="bold" style={{ color: area.ink }}>
                  {index + 1}
                </AppText>
              </View>
              {last ? null : <View style={[styles.line, { backgroundColor: colors.border }]} />}
            </View>
            <View style={[styles.stepText, last ? null : styles.stepGap]}>
              <HeadedText text={item} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The research questions: the main one as the headline block, the others as Q2, Q3 under it. */
function Questions({ items, area }: { items: string[]; area: AreaColor }) {
  const colors = useColors();
  const [main, ...more] = items;
  return (
    <View style={styles.stack}>
      {main ? <Headline label="Q1" text={main} area={area} /> : null}
      {more.map((question, index) => (
        <View key={index} style={[styles.question, { borderTopColor: colors.divider }]}>
          <AppText variant="mono" weight="bold" style={[styles.qLabel, { color: area.ink }]}>
            {`Q${index + 2}`}
          </AppText>
          <AppText variant="lead" style={styles.flex}>
            {question}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function KeyIdea({ paragraphs, area }: { paragraphs: string[]; area: AreaColor }) {
  const [first, ...rest] = paragraphs.flatMap(sentencesOf);
  if (!first) return null;
  return (
    <View style={styles.stack}>
      <Headline text={first} area={area} />
      {rest.length ? <AppText variant="reading">{rest.join(' ')}</AppText> : null}
    </View>
  );
}

function SubHead({ children }: { children: string }) {
  const colors = useColors();
  return (
    <View style={[styles.subHead, { borderTopColor: colors.border }]}>
      <AppText variant="meta" tone="textTertiary" accessibilityRole="header">
        {children}
      </AppText>
    </View>
  );
}

interface SectionBodyProps {
  part: SummaryPart;
  card: CardContent;
  area: AreaColor;
  onOpenFigure: (url: string) => void;
}

/** One part of the paper, structured by its kind, then the figures that belong to it (every figure in part 09). */
export function SectionBody({ part, card, area, onOpenFigure }: SectionBodyProps) {
  const t = useT();
  if (!partHasContent(card, part)) {
    return (
      <AppText variant="body" tone="textSecondary">
        {t('part.notWritten')}
      </AppText>
    );
  }

  const items = (section: PaperSummarySection) => card.sections[section] ?? [];
  const figures = figuresFor(card, part);
  const main = part.reads[0] ? items(part.reads[0]) : [];

  let body: React.ReactNode = null;
  if (main.length) {
    switch (part.key) {
      case 'key_idea':
        body = <KeyIdea paragraphs={main} area={area} />;
        break;
      case 'questions':
        body = <Questions items={main} area={area} />;
        break;
      case 'method':
        body = <Steps items={main} area={area} />;
        break;
      case 'contributions':
      case 'applications':
        body = <Numbered items={main} area={area} />;
        break;
      default:
        body = <Statement paragraphs={main} area={area} />;
    }
  }

  return (
    <View style={styles.body}>
      {body}
      {/* Part 08 reads the findings, then how they were measured. */}
      {part.reads.slice(1).map((section) =>
        items(section).length ? (
          <Fragment key={section}>
            <SubHead>{t('part.howMeasured')}</SubHead>
            <Statement paragraphs={items(section)} area={area} />
          </Fragment>
        ) : null,
      )}
      {figures.length ? (
        <>
          {part.key === 'figures' ? null : <SubHead>{t('part.figures')}</SubHead>}
          {figures.map((figure) => (
            <FigureView key={figure.id} figure={figure} onOpen={onOpenFigure} />
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.xl },
  stack: { gap: space.lg },
  flex: { flex: 1 },
  headline: { borderRadius: radius.md, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.lg + 2, gap: space.sm },
  point: { flexDirection: 'row', gap: space.md, paddingVertical: space.md },
  // Sits on the first line of the reading text (23 dp line).
  marker: { width: 7, height: 7, borderRadius: 1, marginTop: 8 },
  numbered: { flexDirection: 'row', gap: space.md, paddingVertical: space.lg },
  bigNumber: { fontSize: 22, lineHeight: 24, minWidth: 30 },
  step: { flexDirection: 'row', gap: space.md },
  rail: { width: 30, alignItems: 'center' },
  ring: { width: 30, height: 30, borderRadius: radius.full, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, marginVertical: space.xs },
  stepText: { flex: 1, paddingTop: 3 },
  stepGap: { paddingBottom: space.xl },
  question: { flexDirection: 'row', gap: space.md, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth },
  qLabel: { minWidth: 26, paddingTop: 3 },
  subHead: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.lg, marginBottom: -space.sm },
});
