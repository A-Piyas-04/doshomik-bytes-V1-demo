import { forwardRef, useImperativeHandle, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFields, useInterests } from '@/api/research';
import type { Field } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Books } from '@/ui/icons';
import { RaisedTap } from '@/ui/Raised';
import { Bone, Pulse } from '@/ui/Skeleton';
import { fieldName } from '../fields';
import { FieldTabs } from './FieldTabs';
import { FieldSwipe } from './FieldSwipe';
import { RoadmapBody } from './RoadmapsScreen';

export interface ScrollableHandle {
  scrollToTop: () => void;
}

/**
 * The Research tab's Roadmaps pane (demo, 21 Dec 2026: the 3D hologram ring was replaced by a
 * plain, professional switcher). The fields as a row of tabs (FieldTabs) under the pane's top
 * edge; then the selected field's name and the Library button on one line, and its roadmap
 * (RoadmapBody). Changing field, by tab or by swiping the roadmap sideways, slides the new one in
 * from the side you moved towards, so both directions animate.
 */
export const ResearchHome = forwardRef<ScrollableHandle, { active?: boolean }>(function ResearchHome(_props, ref) {
  const fields = useFields();
  const interests = useInterests();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const list = fields.data ?? [];
  const field = picked ?? interests.data?.[0]?.slug ?? list[0]?.slug;
  // The pane opens on the user's first field, so it waits for their interests too.
  const ready = list.length > 0 && !interests.isPending && !!field;

  useImperativeHandle(ref, () => ({ scrollToTop: () => scrollRef.current?.scrollTo({ y: 0, animated: true }) }), []);

  return (
    <View style={styles.root}>
      {ready ? <FieldTabs fields={list} value={field} onChange={setPicked} /> : <TabsSkeleton />}
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
        {ready ? (
          <FieldSwipe order={list.map((f) => f.slug)} value={field} onChange={setPicked}>
            <FieldHead field={list.find((f) => f.slug === field)!} />
            <RoadmapBody field={field} />
          </FieldSwipe>
        ) : null}
      </ScrollView>
    </View>
  );
});

/** The selected field's name, with the way into the Library on the right. */
function FieldHead({ field }: { field: Field }) {
  const lang = useLang();
  return (
    <View style={styles.head}>
      <View style={styles.headText}>
        <AppText variant="headline" accessibilityRole="header" numberOfLines={1}>
          {fieldName(field, lang)}
        </AppText>
        {field.description ? (
          <AppText variant="body" tone="textSecondary" numberOfLines={2}>
            {field.description}
          </AppText>
        ) : null}
      </View>
      <LibraryButton />
    </View>
  );
}

/** Loading: the tab row's shape. */
function TabsSkeleton() {
  const colors = useColors();
  return (
    <Pulse style={[styles.tabsSkeleton, { borderBottomColor: colors.divider }]}>
      {[84, 104, 64, 104, 56].map((w, i) => (
        <Bone key={i} width={w} height={14} />
      ))}
    </Pulse>
  );
}

/** The gap between cards in a list of papers (Library, paper search). */
export function CardGap() {
  return <View style={styles.cardGap} />;
}

/** The way into the Library: a small raised white tile on an ink rim and ledge. */
function LibraryButton() {
  const t = useT();
  const colors = useColors();
  return (
    <RaisedTap onPress={go.library} face={colors.surface} edge={colors.text} style={styles.library} accessibilityLabel={t('research.library')}>
      <Books size={16} weight="bold" color={colors.text} />
      <AppText variant="label" weight="bold">
        {t('research.library')}
      </AppText>
    </RaisedTap>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  cardGap: { height: space.md },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: layout.screenPadding, paddingTop: space.xl },
  headText: { flex: 1, gap: space.xs },
  library: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 2 },
  tabsSkeleton: { height: 46, flexDirection: 'row', alignItems: 'center', gap: space.xl, paddingHorizontal: layout.screenPadding, borderBottomWidth: StyleSheet.hairlineWidth },
});
