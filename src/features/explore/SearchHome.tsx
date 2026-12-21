import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTopics } from '@/api/learn';
import { useFields } from '@/api/research';
import type { Suggestion2 } from '@/api/types';
import { useLang, useT, type MessageKey } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { CaretRight, ClockCounterClockwise, MagnifyingGlass, UserCircle, X } from '@/ui/icons';
import { Raised } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';
import { AreaGlyph, fieldName } from '../fields';
import { ExploreHead, pickForDay } from './parts';

const GLYPH = 22;
const TEXT_INSET = space.lg + GLYPH + space.md;
/** A recent search's clock glyph is smaller; its divider starts at the text all the same. */
const RECENT_INSET = space.lg + 18 + space.md;

/**
 * The search box focused, before typing: never a blank page. Recent searches (each removable, or
 * all at once), then two ways to start without knowing the word: browse an area, or try one of a
 * few concepts (a different few each day). Each list is a raised panel under its head.
 */
export function SearchHome({ onSearch, onArea }: { onSearch: (q: string) => void; onArea: (slug: string) => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const recent = usePrefs((s) => s.recentSearches);
  const forgetAll = usePrefs((s) => s.forgetSearches);
  const forget = usePrefs((s) => s.forgetSearch);
  const fields = useFields();
  const topics = useTopics();
  const concepts = useMemo(() => pickForDay(topics.data ?? [], 5, 'search'), [topics.data]);

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
      {recent.length ? (
        <>
          <ExploreHead title={t('explore.recent')} action={t('common.clear')} onAction={() => forgetAll('recentSearches')} />
          <Raised style={styles.panel}>
            {recent.map((item, index) => (
              <View key={item}>
                {index > 0 ? <Divider inset={RECENT_INSET} /> : null}
                <View style={styles.recent}>
                  <Tap feedback="fill" onPress={() => onSearch(item)} style={styles.recentTap} accessibilityLabel={item}>
                    <ClockCounterClockwise size={18} color={colors.textTertiary} />
                    <AppText variant="body" numberOfLines={1} style={styles.flex}>
                      {item}
                    </AppText>
                  </Tap>
                  <Tap onPress={() => forget('recentSearches', item)} style={styles.remove} accessibilityLabel={t('explore.removeRecent', { q: item })}>
                    <X size={16} color={colors.textTertiary} />
                  </Tap>
                </View>
              </View>
            ))}
          </Raised>
        </>
      ) : null}

      {fields.data?.length ? (
        <>
          <ExploreHead title={t('explore.browseAreas')} />
          <Raised style={styles.panel}>
            {fields.data.map((field, index) => (
              <View key={field.slug}>
                {index > 0 ? <Divider inset={TEXT_INSET} /> : null}
                <GlyphRow slug={field.slug} title={fieldName(field, lang)} detail={field.description} onPress={() => onArea(field.slug)} />
              </View>
            ))}
          </Raised>
        </>
      ) : null}

      {concepts.length ? (
        <>
          <ExploreHead title={t('explore.tryConcept')} />
          <Raised style={styles.panel}>
            {concepts.map((topic, index) => (
              <View key={topic.slug}>
                {index > 0 ? <Divider inset={TEXT_INSET} /> : null}
                <GlyphRow
                  slug={topic.field?.slug}
                  title={topic.name}
                  detail={topic.field ? fieldName(topic.field, lang) : null}
                  tint
                  onPress={() => go.topic(topic.slug)}
                />
              </View>
            ))}
          </Raised>
        </>
      ) : null}
    </ScrollView>
  );
}

/** A row led by an area's glyph in the area's colour: the name, one line under it, a chevron. */
function GlyphRow({ slug, title, detail, tint, onPress }: { slug: string | null | undefined; title: string; detail: string | null; tint?: boolean; onPress: () => void }) {
  const colors = useColors();
  const area = useArea(slug);
  return (
    <Tap feedback="fill" onPress={onPress} style={styles.row} accessibilityLabel={detail ? `${title}. ${detail}` : title}>
      <AreaGlyph slug={slug} size={GLYPH} weight="duotone" color={area.ink} />
      <View style={styles.rowText}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        {detail ? (
          <AppText variant="caption" numberOfLines={1} style={{ color: tint ? area.ink : colors.textSecondary }}>
            {detail}
          </AppText>
        ) : null}
      </View>
      <CaretRight size={16} color={colors.textTertiary} />
    </Tap>
  );
}

const KIND: Record<Suggestion2['type'], MessageKey> = {
  topic: 'explore.kindConcept',
  paper: 'explore.kindPaper',
  course: 'explore.kindCourse',
  user: 'explore.kindPerson',
};

/**
 * Suggestions while typing, in one raised panel: each with its area's glyph (a person gets the
 * person glyph), the matching part of the name in bold, and what kind of thing it is on the right.
 * The last row searches for exactly what was typed.
 */
export function Suggestions({ q, items, onPick, onSearch }: { q: string; items: Suggestion2[]; onPick: (item: Suggestion2) => void; onSearch: () => void }) {
  const t = useT();
  const colors = useColors();
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
      <Raised style={[styles.panel, styles.suggestions]}>
        {items.map((item) => (
          <View key={`${item.type}-${item.id}`}>
            <SuggestionRow q={q} item={item} onPress={() => onPick(item)} />
            <Divider inset={TEXT_INSET} />
          </View>
        ))}
        <Tap feedback="fill" onPress={onSearch} style={styles.suggestion} accessibilityLabel={t('explore.searchFor', { q })}>
          <MagnifyingGlass size={GLYPH} weight="bold" color={colors.accent} />
          <AppText variant="body" weight="semibold" tone="accent" numberOfLines={1} style={styles.flex}>
            {t('explore.searchFor', { q })}
          </AppText>
        </Tap>
      </Raised>
    </ScrollView>
  );
}

function SuggestionRow({ q, item, onPress }: { q: string; item: Suggestion2; onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  const area = useArea(item.field);
  const at = item.label.toLowerCase().indexOf(q.toLowerCase());
  return (
    <Tap feedback="fill" onPress={onPress} style={styles.suggestion} accessibilityLabel={`${item.label}, ${t(KIND[item.type])}`}>
      {item.type === 'user' ? (
        <UserCircle size={GLYPH} color={colors.textSecondary} />
      ) : (
        <AreaGlyph slug={item.field} size={GLYPH} weight="duotone" color={area.ink} />
      )}
      <AppText variant="body" numberOfLines={1} style={styles.flex}>
        {at >= 0 ? (
          <>
            {item.label.slice(0, at)}
            <AppText variant="body" weight="bold">
              {item.label.slice(at, at + q.length)}
            </AppText>
            {item.label.slice(at + q.length)}
          </>
        ) : (
          item.label
        )}
      </AppText>
      <AppText variant="caption" tone="textTertiary">
        {t(KIND[item.type])}
      </AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  recent: { flexDirection: 'row', alignItems: 'center' },
  recentTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, minHeight: 48 },
  remove: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  panel: { marginHorizontal: layout.screenPadding, overflow: 'hidden' },
  // Typing has no head over the list, so it starts a step below the search band.
  suggestions: { marginTop: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 60, paddingVertical: space.sm },
  rowText: { flex: 1, gap: space.xxs },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 52 },
});
