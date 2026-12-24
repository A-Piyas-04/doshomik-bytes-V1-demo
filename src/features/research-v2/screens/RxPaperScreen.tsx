import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePaper } from '@/api/research';
import { compactNumber, relativeTime, useLang, useT } from '@/i18n';
import { openExternal } from '@/lib/share';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { showActions } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Divider, Group, NavRow, SectionTitle, Tag } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { ArrowUpRight, BookmarkSimple, Books, CaretDown, CaretUp, CheckCircle, Code, Compass, DotsThree, FileText, GraduationCap, Lightbulb, NotePencil, Path } from '@/ui/icons';
import { Raised } from '@/ui/Raised';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Bone, Pulse } from '@/ui/Skeleton';
import { EmptyState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { ColorCap } from '@/ui/ColorCap';
import { pickCard } from '../../research/paper-text';
import { SummaryTab } from '../../research/PaperSections';
import { DifficultyTag, DomainTag, FollowChip, headlineOf, RxPaperCard, Shelf, StatusTag, TrailCard, useTopicNames } from '../components';
import { useRxActions, useRxCatalog, useRxTrails } from '../data';
import type { RxPaper } from '../model';
import { rxGo } from '../nav';
import { related } from '../recommend';
import { CollectionSheet, NoteSheet } from '../sheets';
import { useRx } from '../store';
import { useRxT } from '../strings';

/**
 * One paper, the same page from every V2 section. Curiosity headline first, then the original title
 * and publication facts; plain-language explanation before the technical one; then what to know
 * first, topics to follow, the trails it belongs to and related research. A bottom bar carries the
 * reading state (Start reading → Mark completed), the note and collections.
 */
export function RxPaperScreen({ paperKey }: { paperKey: string }) {
  const t = useRxT();
  const colors = useColors();
  const catalog = useRxCatalog();
  const paper = catalog.byKey.get(paperKey);
  const recordOpen = useRx((s) => s.recordOpen);
  const hydrated = useRx((s) => s.hydrated);

  // Opening a paper updates the reading history.
  useEffect(() => {
    if (hydrated && paper) recordOpen(paper.key);
    // Once per paper, not on every state change of the paper.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, paper?.key]);

  if (!paper) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScreenHeader />
        {catalog.isLoading ? <PaperSkeleton /> : <EmptyState icon={FileText} message={t('rx.paperMissing')} />}
      </View>
    );
  }
  return <PaperBody paper={paper} catalog={catalog} />;
}

function PaperBody({ paper, catalog }: { paper: RxPaper; catalog: ReturnType<typeof useRxCatalog> }) {
  const t = useRxT();
  const appT = useT();
  const lang = useLang();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const area = useArea(paper.domain);
  const actions = useRxActions();
  const trails = useRxTrails(catalog);
  const topicName = useTopicNames();
  const note = useRx((s) => s.notes[paper.key]);
  const detail = usePaper(paper.apiId ?? '', paper.source === 'api');
  const setNoteLocal = useRx((s) => s.setNote);
  const serverNote = detail.data?.my_reading?.note ?? null;
  // A real paper's private note (written in V1 or before) shows here too, and lists in the Library.
  // Read once, when the paper first loads, so clearing the note here never brings back a stale copy.
  const noteSynced = useRef(false);
  const loaded = !!detail.data;
  useEffect(() => {
    if (!loaded || noteSynced.current) return;
    noteSynced.current = true;
    if (serverNote && !note) setNoteLocal(paper.key, serverNote);
  }, [loaded, serverNote, note, paper.key, setNoteLocal]);
  const [technicalOpen, setTechnicalOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);

  const editorial = paper.editorial;
  const card = detail.data ? pickCard(detail.data, lang) : null;
  const onTrails = trails.forPaper(paper.key);
  const relatedPapers = related(paper, catalog.papers);
  const url = detail.data?.links.open_url ?? paper.url;
  const code = detail.data?.links.code_url ?? paper.code;
  const meta = [paper.authors, paper.venue, paper.year ? String(paper.year) : null].filter(Boolean).join(' · ');

  const menu = () =>
    showActions({
      actions: [
        { label: t('rx.addToCollection'), icon: Books, onPress: () => setCollectionOpen(true) },
        { label: note ? t('rx.editNote') : t('rx.addNote'), icon: NotePencil, onPress: () => setNoteOpen(true) },
        ...(paper.status === 'completed' ? [{ label: t('rx.readAgain'), icon: Path, onPress: () => actions.setStatus(paper, 'reading') }] : []),
      ],
    });

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader
        right={
          <>
            <IconButton
              icon={BookmarkSimple}
              weight={paper.saved ? 'fill' : 'regular'}
              color={paper.saved ? colors.accent : undefined}
              label={paper.saved ? t('rx.unsave') : t('rx.save')}
              selected={paper.saved}
              onPress={() => actions.toggleSave(paper)}
            />
            <IconButton icon={DotsThree} weight="bold" label={t('rx.options')} onPress={menu} />
          </>
        }
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.head}>
          <ColorCap color={area.solid} />
          <View style={styles.tags}>
            <DomainTag slug={paper.domain} name={paper.domainName} />
            {paper.difficulty ? <DifficultyTag difficulty={paper.difficulty} /> : null}
            <StatusTag status={paper.status} />
            {paper.source === 'mock' ? <Tag label={t('rx.mock')} /> : null}
          </View>
          <AppText variant="display" accessibilityRole="header">
            {headlineOf(paper, lang)}
          </AppText>
          <View style={styles.original}>
            <AppText variant="meta" tone="textTertiary">
              {t('rx.originalTitle')}
            </AppText>
            <AppText variant="paperRow">{paper.title}</AppText>
            {meta ? (
              <AppText variant="caption" tone="textSecondary">
                {meta}
              </AppText>
            ) : null}
            {paper.citations ? (
              <AppText variant="caption" tone="textTertiary">
                {t('rx.citations', { n: compactNumber(paper.citations) })}
              </AppText>
            ) : null}
          </View>
          <View style={styles.links}>
            {url ? <Button label={t('rx.openOriginal')} kind="secondary" size="sm" trailingIcon={ArrowUpRight} onPress={() => void openExternal(url)} accessibilityHint={appT('common.opensOutside')} /> : null}
            {code ? <Button label={t('rx.code')} kind="secondary" size="sm" icon={Code} onPress={() => void openExternal(code)} accessibilityHint={appT('common.opensOutside')} /> : null}
          </View>
          {editorial ? (
            <AppText variant="caption" tone="textTertiary" italic>
              {paper.source === 'mock' ? t('rx.mockNote') : t('rx.draftNote')}
            </AppText>
          ) : null}
        </View>

        {editorial ? (
          <Raised style={styles.sheet}>
            <Block label={t('rx.simple')} text={editorial.simple} lead />
            <Block label={t('rx.why')} text={editorial.why} />
            <Block label={t('rx.problem')} text={editorial.problem} />
            <Block label={t('rx.idea')} text={editorial.idea} />
            <View style={[styles.block, styles.blockGap]}>
              <AppText variant="meta" tone="textTertiary">
                {t('rx.method')}
              </AppText>
              {editorial.method.map((step, i) => (
                <View key={step} style={styles.step}>
                  <AppText variant="mono" tone="accent" style={styles.stepNo}>
                    {String(i + 1).padStart(2, '0')}
                  </AppText>
                  <AppText variant="reading" style={styles.flex}>
                    {step}
                  </AppText>
                </View>
              ))}
            </View>
            <Block label={t('rx.findings')} text={editorial.findings} />
            <Block label={t('rx.limitations')} text={editorial.limitations} last />
          </Raised>
        ) : null}

        {paper.source === 'api' && detail.data ? (
          <View style={styles.technical}>
            <Tap feedback="fill" onPress={() => setTechnicalOpen((o) => !o)} style={styles.techHead} accessibilityRole="button" accessibilityState={{ expanded: technicalOpen }}>
              <GraduationCap size={22} color={colors.accent} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{t('rx.technical')}</AppText>
                <AppText variant="caption" tone="textSecondary">
                  {t('rx.technicalHint')}
                </AppText>
              </View>
              {technicalOpen ? <CaretUp size={18} color={colors.textSecondary} /> : <CaretDown size={18} color={colors.textSecondary} />}
            </Tap>
            {technicalOpen ? <SummaryTab paper={detail.data} card={card?.card ?? null} /> : null}
          </View>
        ) : null}

        {paper.topics.length ? (
          <>
            <SectionTitle icon={Lightbulb} color={colors.highlightText} title={t('rx.prereq')} />
            <AppText variant="caption" tone="textSecondary" style={styles.hint}>
              {t('rx.prereqHint')}
            </AppText>
            <Group>
              {paper.topics.map((slug, i) => (
                <View key={slug}>
                  {i > 0 ? <Divider /> : null}
                  <NavRow icon={GraduationCap} title={topicName(slug)} onPress={() => go.topic(slug)} />
                </View>
              ))}
            </Group>
            {paper.apiId ? <Button label={t('rx.learnFirst')} kind="ghost" onPress={() => go.learnFirst(paper.apiId!)} style={styles.learnFirst} /> : null}

            <SectionTitle icon={Compass} color={colors.accent} title={t('rx.topicsOfPaper')} />
            <View style={styles.chips}>
              {paper.topics.map((slug) => (
                <FollowChip key={slug} slug={slug} name={topicName(slug)} />
              ))}
            </View>
          </>
        ) : null}

        {onTrails.length ? (
          <>
            <SectionTitle icon={Path} color={colors.accent} title={t('rx.onTrails')} />
            <Shelf>
              {onTrails.map((trail) => (
                <TrailCard key={trail.id} trail={trail} width={264} onOpen={rxGo.trail} />
              ))}
            </Shelf>
          </>
        ) : null}

        {relatedPapers.length ? (
          <>
            <SectionTitle icon={Books} color={colors.accent} title={t('rx.related')} />
            <Shelf>
              {relatedPapers.map((p) => (
                <RxPaperCard key={p.key} paper={p} variant="rail" onOpen={rxGo.paper} />
              ))}
            </Shelf>
          </>
        ) : null}

        <SectionTitle icon={NotePencil} color={colors.text} title={t('rx.note')} />
        <Tap feedback="fill" onPress={() => setNoteOpen(true)} style={[styles.noteBox, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityRole="button">
          {note ? (
            <>
              <AppText variant="reading" italic>
                {note.text}
              </AppText>
              <AppText variant="caption" tone="textTertiary">
                {relativeTime(note.at, lang)}
              </AppText>
            </>
          ) : (
            <AppText variant="body" tone="textSecondary">
              {t('rx.notePlaceholder')}
            </AppText>
          )}
        </Tap>
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(space.sm, insets.bottom) }]}>
        {paper.status === 'none' ? (
          <Button label={t('rx.startReading')} onPress={() => actions.setStatus(paper, 'reading')} style={styles.flex} />
        ) : paper.status === 'reading' ? (
          <Button label={t('rx.markCompleted')} icon={CheckCircle} onPress={() => actions.setStatus(paper, 'completed')} style={styles.flex} />
        ) : (
          <Button label={t('rx.completedUndo')} kind="secondary" icon={CheckCircle} onPress={() => actions.setStatus(paper, 'reading')} style={styles.flex} />
        )}
        <IconButton icon={NotePencil} label={note ? t('rx.editNote') : t('rx.addNote')} onPress={() => setNoteOpen(true)} />
        <IconButton icon={Books} label={t('rx.addToCollection')} onPress={() => setCollectionOpen(true)} />
      </View>

      <NoteSheet paper={paper} visible={noteOpen} onClose={() => setNoteOpen(false)} />
      <CollectionSheet paper={paper} visible={collectionOpen} onClose={() => setCollectionOpen(false)} />
    </View>
  );
}

function Block({ label, text, lead, last }: { label: string; text: string; lead?: boolean; last?: boolean }) {
  return (
    <View style={[styles.block, last ? null : styles.blockGap]}>
      <AppText variant="meta" tone="textTertiary">
        {label}
      </AppText>
      <AppText variant={lead ? 'lead' : 'reading'}>{text}</AppText>
    </View>
  );
}

function PaperSkeleton() {
  return (
    <Pulse style={styles.skeleton}>
      <Bone width="45%" height={12} />
      <Bone width="95%" height={26} />
      <Bone width="70%" height={26} />
      <Bone width="60%" height={12} />
      <Bone width="100%" height={120} style={styles.skeletonGap} />
    </Pulse>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  head: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.xl, gap: space.md, overflow: 'hidden' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  original: { gap: space.xs },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  sheet: { marginHorizontal: layout.screenPadding, padding: space.lg },
  block: { gap: space.xs },
  blockGap: { marginBottom: space.lg },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepNo: { fontSize: 12, marginTop: 3 },
  technical: { marginHorizontal: layout.screenPadding, marginTop: space.lg },
  techHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.sm, borderRadius: radius.sm },
  hint: { paddingHorizontal: layout.screenPadding, marginTop: -space.sm, marginBottom: space.sm },
  learnFirst: { alignSelf: 'flex-start', marginLeft: layout.screenPadding - space.sm, marginTop: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: layout.screenPadding },
  noteBox: { marginHorizontal: layout.screenPadding, padding: space.lg, borderRadius: radius.md, borderWidth: 1, gap: space.xs },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: layout.screenPadding, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  skeleton: { padding: layout.screenPadding, gap: space.md },
  skeletonGap: { marginTop: space.lg },
});
