import { useMemo, useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useLang, useT } from '@/i18n';
import type { Lang } from '@/lib/prefs';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { FileText } from '@/ui/icons';
import { usePaperDetail } from '../library';
import { pickCard } from '../paper-text';
import { PartsList } from './PartsList';
import { PART_COUNT, PARTS, partNumber } from './sections';

/**
 * View all: the paper's card with every part on one page, numbered and each on its own sheet. A
 * row of part numbers under the header jumps to a part. It rises over the paper and closes with a
 * ✕. Reads the paper from the cache the paper page filled.
 */
export function SummaryAllScreen({ id, lang: wanted }: { id: string; lang?: Lang }) {
  const t = useT();
  const appLang = useLang();
  const colors = useColors();
  const paper = usePaperDetail(id);
  const area = useArea(paper.data?.field.slug);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<number[]>([]);
  // Where the list starts in the scroll content, and the sticky number row's height.
  const listTop = useRef({ container: 0, list: 0, bar: 0 });
  const picked = useMemo(() => (paper.data ? pickCard(paper.data, wanted ?? appLang) : null), [paper.data, wanted, appLang]);

  const onPartLayout = (index: number, event: LayoutChangeEvent) => {
    offsets.current[index] = event.nativeEvent.layout.y;
  };
  // Part offsets are inside the list; the sticky number row stays over the top of the page.
  const jump = (index: number) => {
    const { container, list, bar } = listTop.current;
    scroller.current?.scrollTo({ y: Math.max(container + list + (offsets.current[index] ?? 0) - bar, 0), animated: true });
  };

  const body = () => {
    if (paper.isPending) return <RowsSkeleton rows={4} />;
    if (paper.isError) return <ErrorState onRetry={() => void paper.refetch()} />;
    if (!picked) return <EmptyState icon={FileText} message={t('paper.noCard')} />;
    return (
      <ScrollView ref={scroller} stickyHeaderIndices={[0]} contentContainerStyle={styles.content}>
        <View
          onLayout={(event) => (listTop.current.bar = event.nativeEvent.layout.height)}
          style={[styles.jumpBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.jumps}>
            {PARTS.map((part, index) => (
              <Tap
                key={part.key}
                onPress={() => jump(index)}
                style={[styles.jump, { borderColor: colors.border }]}
                accessibilityRole="button"
                accessibilityLabel={`${t('part.position', { n: part.n, total: PART_COUNT })}, ${t(part.title)}`}
              >
                <AppText variant="mono" weight="semibold" style={{ color: area.ink }}>
                  {partNumber(part.n)}
                </AppText>
              </Tap>
            ))}
          </ScrollView>
        </View>
        <View onLayout={(event) => (listTop.current.container = event.nativeEvent.layout.y)}>
          <View style={styles.intro}>
            <AppText variant="paperTitle" numberOfLines={3}>
              {paper.data?.title}
            </AppText>
            {picked.lang !== appLang ? (
              <AppText variant="caption" tone="textTertiary">
                {t(picked.lang === 'en' ? 'paper.onlyEnglish' : 'paper.onlyBangla')}
              </AppText>
            ) : null}
          </View>
          <View onLayout={(event) => (listTop.current.list = event.nativeEvent.layout.y)}>
            <PartsList card={picked.card} area={area} onOpenFigure={go.image} onPartLayout={onPartLayout} />
          </View>
        </View>
      </ScrollView>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader leading="close" title={t('part.heading')} />
      {body()}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: space.x5 },
  jumpBar: { borderBottomWidth: StyleSheet.hairlineWidth },
  jumps: { gap: space.xs, paddingHorizontal: layout.screenPadding, paddingVertical: space.sm },
  jump: { minWidth: 44, height: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.sm },
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, paddingBottom: space.lg, gap: space.xs },
});
