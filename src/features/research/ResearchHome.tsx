import { useIsFocused } from 'expo-router';
import { forwardRef, useImperativeHandle, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useFields, useInterests } from '@/api/research';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Books } from '@/ui/icons';
import { RaisedTap } from '@/ui/Raised';
import { HoloRing } from './holo/HoloRing';
import { RoadmapBody } from './RoadmapsScreen';

export interface ScrollableHandle {
  scrollToTop: () => void;
}

/**
 * The Research tab's Roadmaps pane (owner, 14 Dec 2026: "the page starts from the 3D holographic
 * thing"). The fields as 3D hologram models orbiting a projector (holo/HoloRing), with a small
 * Library button in the stage's corner; below, the front field's roadmap (RoadmapBody), which
 * changes when the ring settles on another field. No headings or hints above the ring, and no
 * Library block or Trails button (trails were removed the same day).
 */
export const ResearchHome = forwardRef<ScrollableHandle, { active?: boolean }>(function ResearchHome({ active = true }, ref) {
  const focused = useIsFocused();
  const fields = useFields();
  const interests = useInterests();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const roadmapY = useRef(0);
  const [front, setFront] = useState<string | undefined>(undefined);
  const field = front ?? interests.data?.[0]?.slug ?? fields.data?.[0]?.slug;
  // The ring opens on the user's first field, so it waits for their interests too.
  const ready = !!fields.data?.length && !interests.isPending;

  useImperativeHandle(ref, () => ({ scrollToTop: () => scrollRef.current?.scrollTo({ y: 0, animated: true }) }), []);

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
      {ready ? (
        <HoloRing
          fields={fields.data!}
          initial={field}
          onFront={setFront}
          onOpen={() => scrollRef.current?.scrollTo({ y: Math.max(0, roadmapY.current - space.md), animated: true })}
          active={active && focused}
          corner={<LibraryButton />}
        />
      ) : (
        <View style={styles.ringPlaceholder}>
          <View style={styles.placeholderCorner}>
            <LibraryButton />
          </View>
        </View>
      )}

      <View onLayout={(e) => (roadmapY.current = e.nativeEvent.layout.y)}>
        {field ? (
          <Animated.View key={field} entering={FadeIn.duration(240)}>
            <RoadmapBody field={field} />
          </Animated.View>
        ) : null}
      </View>
    </ScrollView>
  );
});

/** The gap between cards in a list of papers (Library, paper search). */
export function CardGap() {
  return <View style={styles.cardGap} />;
}

/**
 * The way into the Library, small, in the hologram stage's corner: a raised white tile on an ink
 * rim and ledge (the paper page's "Before you read" in miniature), so it reads on the dark stage.
 */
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
  scroll: { paddingBottom: space.x5 },
  cardGap: { height: space.md },
  library: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 2 },
  ringPlaceholder: { height: 380, backgroundColor: '#02050b' },
  placeholderCorner: { position: 'absolute', top: space.sm, right: space.md },
});
