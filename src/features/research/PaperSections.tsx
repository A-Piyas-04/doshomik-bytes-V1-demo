import { useState, type ReactNode } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';
import type { CardContent, LineagePaper, PaperCard, PaperDetail } from '@/api/types';
import { useLineage, useRelated, useToggleSave } from '@/api/research';
import { useComments } from '@/api/social';
import { useT, type MessageKey } from '@/i18n';
import type { Lang } from '@/lib/prefs';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ChatCircle, Sparkle } from '@/ui/icons';
import { CommentRow } from '../social/CommentRow';
import { PaperRow } from './PaperRow';
import { Tap } from '@/ui/Tap';
import { RowsSkeleton } from '@/ui/Skeleton';
import { PartsList } from './summary/PartsList';
import { PartDialog } from './summary/PartDialog';
import { SummaryTree } from './summary/SummaryTree';

/** A labelled block of text: mono label, then text. No card, no border. */
function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.block}>
      <AppText variant="meta" tone="textTertiary" accessibilityRole="header">
        {label}
      </AppText>
      {children}
    </View>
  );
}

function Prose({ text }: { text: string }) {
  return <AppText variant="reading">{text}</AppText>;
}

/** The card's language, when the paper has a card in both. */
export interface CardLangControl {
  lang: Lang;
  both: boolean;
  onChange: (lang: Lang) => void;
  /** "This card is in English" when the app language has no card. */
  note: string | null;
}

function LangSwitch({ control }: { control: CardLangControl }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={[styles.langSwitch, { borderColor: colors.border }]} accessibilityRole="radiogroup" accessibilityLabel={t('paper.cardLang')}>
      {(['en', 'bn'] as const).map((option) => {
        const selected = control.lang === option;
        return (
          <Tap
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => control.onChange(option)}
            style={[styles.langOption, selected ? { backgroundColor: colors.elevated } : null]}
          >
            <AppText variant="label" weight="semibold" tone={selected ? 'text' : 'textTertiary'}>
              {option === 'en' ? 'EN' : 'বাং'}
            </AppText>
          </Tap>
        );
      })}
    </View>
  );
}

interface SummaryTabProps {
  paper: PaperDetail;
  card: CardContent | null;
  cardLang?: CardLangControl;
  /** The paper page's scroll, which grows the tree. Without it the parts are listed in full. */
  scroll?: { y: SharedValue<number>; viewportH: number };
  /** Under everything else: the paper page's Open paper button. */
  footer?: ReactNode;
}

/**
 * Summary tab: the paper in 11 parts. On the paper page they hang on a tree (SummaryTree) that
 * grows down the page as it scrolls: tap a part for it in a window, or View all for every part on one page. Without a card,
 * the TLDR and the abstract.
 */
export function SummaryTab({ paper, card, cardLang, scroll, footer }: SummaryTabProps) {
  const t = useT();
  const colors = useColors();
  const area = useArea(paper.field.slug);
  const [tabY, setTabY] = useState(0);
  const [treeY, setTreeY] = useState(0);
  const [openPart, setOpenPart] = useState<number | null>(null);

  if (!card) {
    return (
      <View style={styles.tab}>
        {paper.tldr ? (
          <Block label={t('paper.tldr')}>
            <Prose text={paper.tldr} />
          </Block>
        ) : null}
        <AppText variant="body" tone="textSecondary" style={styles.pad}>
          {t('paper.noCard')}
        </AppText>
        {paper.abstract ? (
          <Block label={t('paper.abstract')}>
            <Prose text={paper.abstract} />
          </Block>
        ) : null}
        {footer}
      </View>
    );
  }

  const viewAll = () => go.paperSummary(paper.id, cardLang?.lang);
  // The zoom viewer is a screen: close the window first, or it would stay over the viewer.
  const openFigure = (url: string) => {
    setOpenPart(null);
    go.image(url);
  };

  return (
    <View style={styles.tab} onLayout={(event) => setTabY(event.nativeEvent.layout.y)}>
      <View style={styles.partsHead}>
        <AppText variant="meta" tone="textTertiary" accessibilityRole="header" style={styles.flex}>
          {t('part.heading')}
        </AppText>
        {cardLang?.both ? <LangSwitch control={cardLang} /> : null}
        {scroll ? <Button label={t('part.viewAll')} kind="secondary" size="sm" onPress={viewAll} /> : null}
      </View>
      {cardLang?.note ? (
        <AppText variant="caption" tone="textTertiary" style={styles.pad}>
          {cardLang.note}
        </AppText>
      ) : null}

      {scroll ? (
        <>
          <View onLayout={(event) => setTreeY(event.nativeEvent.layout.y)}>
            <SummaryTree card={card} area={area} scroll={{ ...scroll, originY: tabY + treeY }} onOpen={setOpenPart} />
          </View>
          <View style={styles.readAll}>
            <Button label={t('part.readAll')} kind="secondary" block onPress={viewAll} />
          </View>
          <PartDialog card={card} area={area} index={openPart} onChange={setOpenPart} onClose={() => setOpenPart(null)} onOpenFigure={openFigure} />
        </>
      ) : (
        <View style={styles.list}>
          <PartsList card={card} area={area} onOpenFigure={go.image} />
        </View>
      )}

      {card.source === 'ai' ? (
        <View style={styles.aiNote}>
          <Sparkle size={14} color={colors.textTertiary} />
          <AppText variant="caption" tone="textTertiary" style={styles.flex}>
            {t('paper.aiNote')}
          </AppText>
        </View>
      ) : null}
      {footer}
    </View>
  );
}

const INTENT: Record<string, MessageKey> = { background: 'paper.intentBackground', supporting: 'paper.intentSupporting', contrasting: 'paper.intentContrasting' };

/** Connections tab: what this paper builds on, what built on it, and similar papers. */
export function ConnectionsTab({ paperId }: { paperId: string }) {
  const t = useT();
  const [limit, setLimit] = useState(3);
  const lineage = useLineage(paperId, limit);
  const related = useRelated(paperId);
  const toggleSave = useToggleSave();
  const onSave = (id: string, save: boolean) => toggleSave.mutate({ id, save });

  if (lineage.isPending || related.isPending) return <RowsSkeleton rows={3} />;
  const buildsOn = lineage.data?.builds_on ?? [];
  const builtOnBy = lineage.data?.built_on_by ?? [];
  const similar = related.data ?? [];
  const intentNote = (paper: LineagePaper) =>
    [paper.intent ? t(INTENT[paper.intent]!) : null, paper.is_influential ? t('paper.influential') : null].filter(Boolean).join(' · ') || null;

  if (!buildsOn.length && !builtOnBy.length && !similar.length) {
    return (
      <AppText variant="body" tone="textSecondary" style={[styles.pad, styles.emptyTab]}>
        {t('paper.noConnections')}
      </AppText>
    );
  }

  const group = (label: MessageKey, papers: PaperCard[], note?: (p: LineagePaper) => string | null) =>
    papers.length ? (
      <View key={label}>
        <AppText variant="meta" tone="textTertiary" style={styles.groupLabel} accessibilityRole="header">
          {t(label)}
        </AppText>
        <View style={styles.cards}>
          {papers.map((paper) => (
            <PaperRow key={paper.id} paper={paper} compact onOpen={go.paper} onToggleSave={onSave} note={note ? note(paper as LineagePaper) : null} />
          ))}
        </View>
      </View>
    ) : null;

  const more = (buildsOn.length === limit || builtOnBy.length === limit) && limit < 20;
  return (
    <View style={styles.tab}>
      {group('paper.buildsOn', buildsOn, intentNote)}
      {group('paper.builtOnBy', builtOnBy, intentNote)}
      {more ? <Button label={t('paper.showMore')} kind="ghost" size="sm" onPress={() => setLimit(20)} style={styles.more} /> : null}
      {group('paper.similar', similar)}
    </View>
  );
}

/** Discussion tab: the first comments, then one way in to write or read the whole thread. */
export function DiscussionTab({ paperId }: { paperId: string }) {
  const t = useT();
  const comments = useComments({ kind: 'papers', id: paperId });
  const preview = comments.items.slice(0, 5);
  return (
    <View style={styles.tab}>
      <View style={styles.discussHead}>
        <Button label={t('comments.placeholder')} icon={ChatCircle} kind="secondary" block onPress={() => go.comments('papers', paperId, true)} />
      </View>
      {comments.isPending ? <RowsSkeleton rows={2} avatar /> : null}
      {!comments.isPending && preview.length === 0 ? (
        <AppText variant="body" tone="textSecondary" style={[styles.pad, styles.emptyTab]}>
          {t('paper.discussionEmpty')}
        </AppText>
      ) : null}
      {preview.map((comment) => (
        <CommentRow key={comment.id} comment={comment} onReply={() => go.comments('papers', paperId)} />
      ))}
      {comments.items.length > preview.length || comments.hasNextPage ? (
        <Button label={t('common.seeAll')} kind="ghost" size="sm" onPress={() => go.comments('papers', paperId)} style={styles.more} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { paddingBottom: space.xxl },
  pad: { paddingHorizontal: layout.screenPadding },
  emptyTab: { paddingVertical: space.xxl },
  block: { paddingHorizontal: layout.screenPadding, paddingTop: space.xxl, gap: space.sm, maxWidth: layout.maxTextWidth + layout.screenPadding * 2 },
  flex: { flex: 1 },
  partsHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.xl, minHeight: 36 },
  langSwitch: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.sm, padding: 2 },
  langOption: { paddingHorizontal: space.md, height: 28, justifyContent: 'center', borderRadius: radius.xs },
  readAll: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm },
  list: { paddingTop: space.lg },
  aiNote: { flexDirection: 'row', gap: space.sm, alignItems: 'center', paddingHorizontal: layout.screenPadding, paddingTop: space.xxl },
  groupLabel: { paddingHorizontal: layout.screenPadding, paddingTop: space.xxl, paddingBottom: space.sm },
  // Raised cards, 12 dp apart like every list of sheets.
  cards: { gap: space.md },
  more: { alignSelf: 'flex-start', marginLeft: layout.screenPadding - space.sm },
  discussHead: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, paddingBottom: space.sm },
});
