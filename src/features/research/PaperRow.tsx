import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PaperCard } from '@/api/types';
import { compactNumber, useLang, useT } from '@/i18n';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Bits';
import { IconButton } from '@/ui/IconButton';
import { ArrowUpRight, BookmarkSimple, Fire, Sparkle } from '@/ui/icons';
import { EDGE } from '@/ui/Raised';
import { ColorCap } from '@/ui/ColorCap';
import { Bone, Pulse } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { areaIcon, fieldName } from '../fields';
import { paperQuestion, shortAuthors } from './paper-text';

interface PaperRowProps {
  paper: PaperCard;
  onOpen: (id: string) => void;
  onToggleSave?: (id: string, save: boolean) => void;
  /**
   * `card` (lists: a raised sheet of its own, capped in the area's colour) or `row` (inside a
   * timeline or a group that is already a surface: no card around it).
   */
  variant?: 'card' | 'row';
  /** Title and meta only. */
  compact?: boolean;
  /** Extra line under the title (lineage intent). */
  note?: string | null;
  /** Row variant: indent from the left edge (timeline rows sit beside a step number). */
  inset?: number;
  /** Card variant: a fixed width (horizontal carousels). */
  width?: number;
  /**
   * Kept for callers that still pass it (Explore): every card is raised now, so it changes nothing.
   */
  raised?: boolean;
  /** Title words to mark (search results: the words the query matched), normalised as the API cuts them. */
  highlight?: string[];
  /**
   * The paper opens outside the app (a sample roadmap's paper that is not in the library): an
   * arrow out sits where the save toggle would, and opens it too.
   */
  opensOutside?: boolean;
}

/**
 * A paper in a list. As a card it is a raised sheet like a course on Learn: the 1.5 dp edge and
 * 3 dp ledge lift it off the page, a solid cap of the area's colour runs across its top, and
 * it presses in under the finger (owner, 5 Dec 2026: one depth language everywhere). The area
 * badge carries the area's colour, the title is serif (research reads as "paper"), then the
 * question the paper asks, the authors, and a footer with the reading dots and the numbers. One
 * tap target (the paper) plus the save toggle, kept side by side so a screen reader reaches both.
 */
export const PaperRow = memo(function PaperRow({ paper, onOpen, onToggleSave, variant = 'card', compact, note, inset = layout.screenPadding, width, highlight, opensOutside }: PaperRowProps) {
  const colors = useColors();
  const t = useT();
  const lang = useLang();
  const area = useArea(paper.field.slug);
  const AreaGlyph = areaIcon(paper.field.slug);
  const card = variant === 'card';
  // The card presses in like a RaisedTap; the card itself is a plain view, so the save toggle can
  // sit beside the tap target instead of inside it.
  const [pressed, setPressed] = useState(false);
  const question = compact ? null : paperQuestion(paper, lang);
  const authors = compact ? null : shortAuthors(paper.authors, (n) => t('paper.authorsMore', { n }));
  const when = paper.venue ?? (paper.year ? String(paper.year) : null);
  const metrics = [
    paper.citation_count ? t('research.citations', { n: compactNumber(paper.citation_count) }) : null,
    paper.hf_upvotes ? t('research.upvotes', { n: compactNumber(paper.hf_upvotes) }) : null,
  ].filter(Boolean);

  return (
    <View
      style={[
        card ? [styles.card, { backgroundColor: colors.surface, borderColor: colors.edge }, pressed ? styles.pressed : null] : styles.rowWrap,
        width ? { width, marginHorizontal: 0 } : null,
      ]}
    >
      {card ? <ColorCap color={area.solid} /> : null}
      <Tap
        feedback={card ? 'none' : 'fill'}
        onPress={() => onOpen(paper.id)}
        onPressIn={card ? () => setPressed(true) : undefined}
        onPressOut={card ? () => setPressed(false) : undefined}
        accessibilityLabel={opensOutside ? t('roadmap.openOutside', { title: paper.title }) : paper.title}
        style={[card ? styles.cardInner : [styles.row, { paddingLeft: inset }], { paddingRight: onToggleSave || opensOutside ? 48 : space.lg }]}
      >
        <View style={styles.tags}>
          <Tag label={fieldName(paper.field, lang)} color={area} icon={AreaGlyph} />
          {paper.is_new ? (
            <Tag label={t('common.new')} tone="highlight" icon={Sparkle} />
          ) : paper.is_trending ? (
            <Tag label={t('common.trending')} tone="highlight" icon={Fire} />
          ) : null}
          {when ? (
            <AppText variant="meta" tone="textTertiary" numberOfLines={1} style={styles.when}>
              {when}
            </AppText>
          ) : null}
        </View>
        <AppText variant="paperRow" numberOfLines={compact ? 2 : 3}>
          {highlight?.length ? <Marked text={paper.title} words={highlight} wash={colors.accentWash} /> : paper.title}
        </AppText>
        {note ? (
          <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
            {note}
          </AppText>
        ) : null}
        {question ? (
          <AppText variant="body" tone="textSecondary" numberOfLines={2}>
            {question}
          </AppText>
        ) : null}
        {authors ? (
          <AppText variant="caption" tone="textTertiary" numberOfLines={1}>
            {authors}
          </AppText>
        ) : null}
        {metrics.length ? (
          <View style={styles.footer}>
            <AppText variant="caption" tone="textTertiary" numberOfLines={1}>
              {metrics.join(' · ')}
            </AppText>
          </View>
        ) : null}
      </Tap>
      {opensOutside ? (
        <IconButton
          icon={ArrowUpRight}
          color={colors.textSecondary}
          size={20}
          label={t('roadmap.openOutside', { title: paper.title })}
          onPress={() => onOpen(paper.id)}
          style={styles.save}
        />
      ) : onToggleSave ? (
        <IconButton
          icon={BookmarkSimple}
          weight={paper.saved_by_me ? 'fill' : 'regular'}
          color={paper.saved_by_me ? colors.accent : colors.textSecondary}
          size={22}
          label={paper.saved_by_me ? t('research.unsave') : t('research.save')}
          selected={paper.saved_by_me}
          onPress={() => onToggleSave(paper.id, !paper.saved_by_me)}
          style={styles.save}
        />
      ) : null}
    </View>
  );
});

/** Words as the API cuts them: runs of Latin letters (with accents), Bengali letters and signs, digits. */
const WORD = /([0-9A-Za-z\u00C0-\u024F\u1E00-\u1EFF\u0980-\u09FF]+)/;
const LATIN = /^[0-9A-Za-z\u00C0-\u024F\u1E00-\u1EFF]+$/;

/** Folds a word the way the API's search does (NFKC, lower case, Latin accents dropped), so marks line up with its matches. */
function fold(word: string): string {
  const lower = word.normalize('NFKC').toLowerCase();
  return LATIN.test(lower) ? lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : lower;
}

/** The title with the matched words on the pale teal wash of a selection: the marks say why the paper came up. */
function Marked({ text, words, wash }: { text: string; words: string[]; wash: string }) {
  const marked = new Set(words);
  return text.split(WORD).map((part, i) =>
    i % 2 === 1 && marked.has(fold(part)) ? (
      <AppText key={i} variant="paperRow" style={{ backgroundColor: wash }}>
        {part}
      </AppText>
    ) : (
      part
    ),
  );
}

/** Loading paper cards: the card's own shape (badge, two title lines, the question, authors). */
export function PaperCardsSkeleton({ count = 3 }: { count?: number }) {
  const colors = useColors();
  return (
    <Pulse style={styles.skeleton}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.card, styles.cardInner, { backgroundColor: colors.surface, borderColor: colors.edge }]}>
          <Bone width={112} height={22} />
          <Bone width="88%" height={16} />
          <Bone width="64%" height={16} />
          <Bone width="92%" height={12} style={styles.skeletonGap} />
          <Bone width="40%" height={10} />
        </View>
      ))}
    </Pulse>
  );
}

const styles = StyleSheet.create({
  skeleton: { gap: space.md, paddingTop: space.xs },
  skeletonGap: { marginTop: space.xs },
  // The raised edge (1.5 dp round, 3 dp ledge) at the screen margin, as Learn's sheets: white on the
  // near-white page needs a visible edge, and the ledge lifts the card without a shadow (5 Dec 2026).
  card: { marginHorizontal: layout.screenPadding, borderRadius: radius.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom, overflow: 'hidden' },
  // Pushed in: the ledge drops to 1 dp and the card moves down, inside the same footprint.
  pressed: { borderBottomWidth: EDGE.pressed, marginTop: EDGE.bottom - EDGE.pressed },
  cardInner: { paddingLeft: space.lg, paddingVertical: space.lg, gap: space.sm },
  rowWrap: { position: 'relative' },
  row: { paddingVertical: space.lg, gap: space.xs + 2 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  when: { flexShrink: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: 2, flexWrap: 'wrap' },
  save: { position: 'absolute', top: space.xs, right: space.xs },
});
