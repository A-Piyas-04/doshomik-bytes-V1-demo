import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useFields } from '@/api/research';
import { useLang } from '@/i18n';
import { useAreaPalette } from '@/theme/area';
import { useColors } from '@/theme/theme';
import type { AreaColor } from '@/theme/areaColors';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { EDGE } from '@/ui/Raised';
import { usePop } from '@/ui/Pop';
import { Tap } from '@/ui/Tap';
import { AreaGlyph, fieldName, shortFieldName } from '../fields';

/** One circle and its label, at a fixed pitch so the labels never crowd. */
const ITEM = 88;
const RING = 68;
const RING_WIDTH = 1.5;
/** The circle sits 3.5 dp inside the ring: the same surface gap all round. */
const CIRCLE = 58;

/**
 * The learn areas as a row of coloured circles at the top of the feed, where a social app shows
 * stories. One tap opens Explore on that area. Every glyph is the bold outline at 24 dp, so the
 * five read as one set; the ring is a thin line in the area's colour. The rail is the feed's first
 * sheet: it ends on the 3 dp ledge, and the feed lays the page under it (FeedPane).
 */
export function AreaRail() {
  const lang = useLang();
  const colors = useColors();
  const fields = useFields();
  const palette = useAreaPalette();
  if (!fields.data?.length) return null;
  return (
    <View style={[styles.sheet, { backgroundColor: colors.surface, borderBottomColor: colors.edge }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" contentContainerStyle={styles.row}>
        {fields.data.map((field) => (
          <AreaItem key={field.slug} slug={field.slug} name={fieldName(field, lang)} short={shortFieldName(field, lang)} color={palette(field.slug)} />
        ))}
      </ScrollView>
    </View>
  );
}

function AreaItem({ slug, name, short, color }: { slug: string; name: string; short: string; color: AreaColor }) {
  const pop = usePop();
  return (
    <Tap feedback="none" onPress={() => router.navigate({ pathname: '/explore', params: { area: slug } })} {...pop.press} accessibilityLabel={name} style={styles.item}>
      <Animated.View style={[styles.ring, { borderColor: color.solid }, pop.style]}>
        <View style={[styles.circle, { backgroundColor: color.solid }]}>
          <AreaGlyph slug={slug} size={24} weight="bold" color={color.on} />
        </View>
      </Animated.View>
      <AppText variant="caption" weight="semibold" numberOfLines={1} align="center" style={styles.label}>
        {short}
      </AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  // Home's header draws the hairline above it.
  sheet: { borderBottomWidth: EDGE.bottom },
  // The first ring starts at the 16 dp edge, and the last one ends as far from the other.
  row: { paddingHorizontal: layout.screenPadding - (ITEM - RING) / 2, paddingTop: space.md, paddingBottom: space.md, gap: space.sm },
  item: { width: ITEM, alignItems: 'center', gap: space.sm },
  ring: { width: RING, height: RING, borderRadius: RING / 2, borderWidth: RING_WIDTH, alignItems: 'center', justifyContent: 'center' },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
  label: { maxWidth: ITEM },
});
