import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { relativeTime, useLang } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { confirm } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Divider, Group, SectionLabel } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { ChipRow } from '@/ui/Chips';
import { BookmarkSimple, BookOpen, CheckCircle, ClockCounterClockwise, Compass, Books, NotePencil, Path, Plus } from '@/ui/icons';
import { Raised } from '@/ui/Raised';
import { EmptyState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { FollowChip, headlineOf, RxPaperCard, TrailCard, useTopicNames } from '../components';
import { useRxCatalog, useRxTrails } from '../data';
import type { RxPaper } from '../model';
import { rxGo } from '../nav';
import { NewCollectionSheet } from '../sheets';
import { useRx } from '../store';
import { useRxT, type RxKey } from '../strings';

type Shelf = 'saved' | 'reading' | 'completed' | 'collections' | 'notes' | 'topics' | 'trails' | 'history';
const SHELVES: Shelf[] = ['saved', 'reading', 'completed', 'collections', 'notes', 'topics', 'trails', 'history'];

/**
 * Library, "My research": the student's workspace. Four quiet numbers on one panel (not a
 * dashboard), then one shelf at a time: saved, reading, completed, collections, notes, followed
 * topics, trails and history.
 */
export function LibrarySection({ onExplore }: { onExplore: () => void }) {
  const t = useRxT();
  const lang = useLang();
  const colors = useColors();
  const catalog = useRxCatalog();
  const trails = useRxTrails(catalog);
  const topicName = useTopicNames();
  const savedAt = useRx((s) => s.savedAt);
  const statusAt = useRx((s) => s.statusAt);
  const notes = useRx((s) => s.notes);
  const follows = useRx((s) => s.follows);
  const history = useRx((s) => s.history);
  const collections = useRx((s) => s.collections);
  const clearHistory = useRx((s) => s.clearHistory);
  const [shelf, setShelf] = useState<Shelf>('saved');
  const [creating, setCreating] = useState(false);

  const newestFirst = (when: Record<string, string>) => (a: RxPaper, b: RxPaper) => (when[b.key] ?? '').localeCompare(when[a.key] ?? '');
  const saved = useMemo(() => catalog.papers.filter((p) => p.saved).sort(newestFirst(savedAt)), [catalog.papers, savedAt]);
  const reading = useMemo(() => catalog.papers.filter((p) => p.status === 'reading').sort(newestFirst(statusAt)), [catalog.papers, statusAt]);
  const completed = useMemo(() => catalog.papers.filter((p) => p.status === 'completed').sort(newestFirst(statusAt)), [catalog.papers, statusAt]);
  const myTrails = trails.all.filter((tr) => tr.started || tr.completed);
  const noteList = Object.entries(notes)
    .map(([key, note]) => ({ paper: catalog.byKey.get(key), note }))
    .filter((n) => n.paper)
    .sort((a, b) => b.note.at.localeCompare(a.note.at));

  const shelfLabel: Record<Shelf, RxKey> = {
    saved: 'rx.lib.saved',
    reading: 'rx.lib.reading',
    completed: 'rx.lib.completed',
    collections: 'rx.lib.collections',
    notes: 'rx.lib.notes',
    topics: 'rx.lib.topics',
    trails: 'rx.lib.trails',
    history: 'rx.lib.history',
  };

  const paperList = (list: RxPaper[], emptyIcon: typeof BookmarkSimple, empty: RxKey) =>
    list.length ? (
      <View style={styles.list}>
        {list.map((p) => (
          <RxPaperCard key={p.key} paper={p} onOpen={rxGo.paper} />
        ))}
      </View>
    ) : (
      <EmptyState icon={emptyIcon} message={t(empty)} />
    );

  let body: React.ReactElement;
  switch (shelf) {
    case 'saved':
      body = paperList(saved, BookmarkSimple, 'rx.emptySaved');
      break;
    case 'reading':
      body = paperList(reading, BookOpen, 'rx.emptyReading');
      break;
    case 'completed':
      body = paperList(completed, CheckCircle, 'rx.emptyCompleted');
      break;
    case 'collections':
      body = (
        <View style={styles.block}>
          <Button label={t('rx.newCollection')} icon={Plus} kind="secondary" onPress={() => setCreating(true)} style={styles.newButton} />
          {collections.length ? (
            <Group style={styles.flush}>
              {collections.map((c, i) => (
                <View key={c.id}>
                  {i > 0 ? <Divider /> : null}
                  <Tap feedback="fill" onPress={() => rxGo.collection(c.id)} style={styles.row} accessibilityLabel={c.name}>
                    <Books size={22} color={colors.accent} />
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong">{c.name}</AppText>
                      <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
                        {c.keys.length === 1 ? t('rx.collectionOne') : t('rx.collectionCount', { n: c.keys.length })}
                        {c.keys.length ? ` · ${c.keys.map((k) => catalog.byKey.get(k)?.title).filter(Boolean).slice(0, 2).join(', ')}` : ''}
                      </AppText>
                    </View>
                  </Tap>
                </View>
              ))}
            </Group>
          ) : (
            <EmptyState icon={Books} message={t('rx.emptyCollections')} />
          )}
        </View>
      );
      break;
    case 'notes':
      body = noteList.length ? (
        <Group>
          {noteList.map(({ paper, note }, i) => (
            <View key={paper!.key}>
              {i > 0 ? <Divider /> : null}
              <Tap feedback="fill" onPress={() => rxGo.paper(paper!.key)} style={styles.noteRow} accessibilityLabel={headlineOf(paper!, lang)}>
                <AppText variant="bodyStrong" numberOfLines={1}>
                  {headlineOf(paper!, lang)}
                </AppText>
                <AppText variant="body" tone="textSecondary" italic numberOfLines={3}>
                  {note.text}
                </AppText>
                <AppText variant="caption" tone="textTertiary">
                  {relativeTime(note.at, lang)}
                </AppText>
              </Tap>
            </View>
          ))}
        </Group>
      ) : (
        <EmptyState icon={NotePencil} message={t('rx.emptyNotes')} />
      );
      break;
    case 'topics':
      body = follows.length ? (
        <View style={styles.topics}>
          {follows.map((slug) => (
            <FollowChip key={slug} slug={slug} name={topicName(slug)} />
          ))}
        </View>
      ) : (
        <EmptyState icon={Compass} message={t('rx.emptyTopics')} actionLabel={t('rx.goExplore')} onAction={onExplore} />
      );
      break;
    case 'trails':
      body = myTrails.length ? (
        <View style={styles.block}>
          {myTrails.some((tr) => !tr.completed) ? <SectionLabel label={t('rx.inProgress')} style={styles.noPad} /> : null}
          {myTrails
            .filter((tr) => !tr.completed)
            .map((tr) => (
              <TrailCard key={tr.id} trail={tr} onOpen={rxGo.trail} />
            ))}
          {myTrails.some((tr) => tr.completed) ? <SectionLabel label={t('rx.trailsCompleted')} style={styles.noPad} /> : null}
          {myTrails
            .filter((tr) => tr.completed)
            .map((tr) => (
              <TrailCard key={tr.id} trail={tr} onOpen={rxGo.trail} />
            ))}
        </View>
      ) : (
        <EmptyState icon={Path} message={t('rx.emptyTrails')} />
      );
      break;
    case 'history':
      body = history.length ? (
        <View style={styles.block}>
          <Group style={styles.flush}>
            {history.map((h, i) => {
              const paper = catalog.byKey.get(h.key);
              if (!paper) return null;
              return (
                <View key={h.key}>
                  {i > 0 ? <Divider /> : null}
                  <Tap feedback="fill" onPress={() => rxGo.paper(h.key)} style={styles.row} accessibilityLabel={headlineOf(paper, lang)}>
                    <ClockCounterClockwise size={20} color={colors.textTertiary} />
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong" numberOfLines={2}>
                        {headlineOf(paper, lang)}
                      </AppText>
                      <AppText variant="caption" tone="textTertiary">
                        {relativeTime(h.at, lang)}
                      </AppText>
                    </View>
                  </Tap>
                </View>
              );
            })}
          </Group>
          <Button
            label={t('rx.clearHistory')}
            kind="ghost"
            onPress={async () => {
              if (await confirm({ title: t('rx.clearHistory'), confirmLabel: t('rx.clear'), destructive: true })) clearHistory();
            }}
          />
        </View>
      ) : (
        <EmptyState icon={ClockCounterClockwise} message={t('rx.emptyHistory')} />
      );
      break;
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Raised style={styles.stats}>
        <Stat n={saved.length} label={t('rx.stat.saved')} />
        <Stat n={reading.length} label={t('rx.stat.reading')} />
        <Stat n={completed.length} label={t('rx.stat.completed')} />
        <Stat n={myTrails.length} label={t('rx.stat.trails')} />
      </Raised>
      <ChipRow options={SHELVES.map((s) => ({ value: s, label: t(shelfLabel[s]) }))} value={shelf} onChange={setShelf} style={styles.chips} />
      {body}
      <NewCollectionSheet visible={creating} onClose={() => setCreating(false)} />
    </ScrollView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="title">{n}</AppText>
      <AppText variant="caption" tone="textSecondary">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  noPad: { paddingHorizontal: 0 },
  flush: { marginHorizontal: 0 },
  scroll: { paddingBottom: space.x5 },
  stats: { flexDirection: 'row', marginHorizontal: layout.screenPadding, marginTop: space.md, paddingVertical: space.md },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  chips: { flexGrow: 0, paddingVertical: space.md },
  list: { gap: space.md },
  block: { gap: space.md, paddingHorizontal: layout.screenPadding },
  newButton: { alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 56 },
  noteRow: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: layout.screenPadding },
});
