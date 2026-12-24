import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useToggleSave } from '@/api/research';
import type { PaperCard, Step } from '@/api/types';
import { useT } from '@/i18n';
import { openExternal } from '@/lib/share';
import { go } from '@/shell/nav';
import { useRoadmapPaint } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { ArrowUpRight, BookmarkSimple, CaretRight, Check } from '@/ui/icons';
import { Tap } from '@/ui/Tap';

/** "3 of 8 read", from the reading step of each paper in a path. */
export function pathProgress(steps: Step[]) {
  const read = steps.filter((s) => s.paper.my_step > 0).length;
  const next = steps.find((s) => s.paper.my_step === 0)?.step ?? null;
  return { read, total: steps.length, next };
}

type StepState = 'done' | 'next' | 'later';

/**
 * A roadmap's papers in reading order, each a raised card joined to the next by a rail (24 Dec
 * 2026). The marker on the rail says where you are: a check on a read paper, a filled number on the
 * next one, an outlined number after it. The next paper's card is also outlined in the field's
 * colour and labelled ("Start here" on an untouched path, "Next paper" after that).
 * A paper in the library opens its paper page ("In app"); one that is not (a step with
 * `external_url`, the demo's sample roadmaps) opens its official page, and shows an arrow out.
 */
export function Timeline({ field, steps }: { field: string | undefined; steps: Step[] }) {
  const colors = useColors();
  const paint = useRoadmapPaint(field);
  const { read, next } = pathProgress(steps);
  const stateOf = (item: Step): StepState => (item.paper.my_step > 0 ? 'done' : item.step === next ? 'next' : 'later');
  return (
    <View>
      {steps.map((item, index) => {
        const state = stateOf(item);
        const following = steps[index + 1];
        const joined = state === 'done' && !!following && stateOf(following) === 'done';
        return (
          <View key={item.paper.id} style={styles.step}>
            <View style={styles.rail}>
              {following ? <View style={[styles.line, { backgroundColor: joined ? paint.mark : colors.edge }]} /> : null}
              <View
                style={[styles.marker, state === 'later' ? { backgroundColor: colors.surface, borderColor: colors.edge } : { backgroundColor: paint.mark, borderColor: paint.mark }]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                aria-hidden
              >
                {state === 'done' ? (
                  <Check size={14} weight="bold" color={paint.onMark} />
                ) : (
                  <AppText variant="micro" weight="bold" style={{ color: state === 'next' ? paint.onMark : colors.textSecondary }}>
                    {String(item.step).padStart(2, '0')}
                  </AppText>
                )}
              </View>
            </View>
            <StepCard item={item} state={state} started={read > 0} field={field} />
          </View>
        );
      })}
    </View>
  );
}

/** How far the card's back layer sits down and right; a press pushes the card onto it. */
const DEPTH = 3;

function StepCard({ item, state, started, field }: { item: Step; state: StepState; started: boolean; field: string | undefined }) {
  const t = useT();
  const colors = useColors();
  const paint = useRoadmapPaint(field);
  const toggleSave = useToggleSave();
  const reduced = useReducedMotion();
  const down = useSharedValue(0);
  const press = useAnimatedStyle(() => ({ transform: [{ translateX: down.get() * DEPTH }, { translateY: down.get() * DEPTH }] }));
  const { paper, external_url: outside } = item;
  const isNext = state === 'next';
  const label = isNext ? t(started ? 'roadmap.nextPaper' : 'roadmap.startHere') : null;
  const meta = [...source(paper), paper.is_new ? t('common.new') : paper.is_trending ? t('common.trending') : null].filter(Boolean).join(' · ');

  return (
    <View style={styles.layered}>
      <View style={[styles.back, isNext ? { backgroundColor: paint.back, borderColor: paint.rim } : { backgroundColor: colors.edge, borderColor: colors.edge }]} />
      <Animated.View style={[styles.card, { backgroundColor: colors.surface, borderColor: isNext ? paint.mark : colors.edge }, press]}>
        <Tap
          feedback="none"
          onPress={() => (outside ? void openExternal(outside) : go.paper(paper.id))}
          onPressIn={() => down.set(withTiming(1, { duration: reduced ? 0 : 70 }))}
          onPressOut={() => down.set(withTiming(0, { duration: reduced ? 0 : 180 }))}
          accessibilityLabel={[label, outside ? t('roadmap.openOutside', { title: paper.title }) : paper.title, meta, state === 'done' ? t('learn.done') : null].filter(Boolean).join(', ')}
          style={styles.tap}
        >
          <View style={styles.words}>
            {label ? (
              <AppText variant="micro" weight="bold" style={{ color: paint.label }}>
                {label}
              </AppText>
            ) : null}
            <AppText variant="paperRow" numberOfLines={3}>
              {paper.title}
            </AppText>
            {meta ? (
              <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
                {meta}
              </AppText>
            ) : null}
          </View>
          {outside ? (
            <View style={styles.side}>
              <ArrowUpRight size={18} color={colors.textSecondary} />
            </View>
          ) : (
            <View style={[styles.side, styles.sideInApp]}>
              <AppText variant="micro" weight="bold" style={{ color: paint.label }}>
                {t('roadmap.inApp')}
              </AppText>
              <CaretRight size={12} weight="bold" color={paint.label} />
            </View>
          )}
        </Tap>
        {/* Beside the tap target, not inside it, so each is its own button. */}
        {outside ? null : (
          <IconButton
            icon={BookmarkSimple}
            weight={paper.saved_by_me ? 'fill' : 'regular'}
            color={paper.saved_by_me ? colors.accent : colors.textSecondary}
            size={20}
            label={paper.saved_by_me ? t('research.unsave') : t('research.save')}
            selected={paper.saved_by_me}
            onPress={() => toggleSave.mutate({ id: paper.id, save: !paper.saved_by_me })}
            style={styles.save}
          />
        )}
      </Animated.View>
    </View>
  );
}

/** Where and when it came out: "KDD 2016" as "KDD", "2016". */
function source(paper: PaperCard): string[] {
  if (!paper.venue) return paper.year ? [String(paper.year)] : [];
  const parts = /^(.+?)[\s,]+(\d{4})$/.exec(paper.venue);
  return parts ? [parts[1]!, parts[2]!] : [paper.venue];
}

const MARKER = 26;
/** The marker's centre lines up with the first line of a card. */
const MARKER_TOP = 10;

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: space.sm, paddingBottom: space.sm },
  rail: { width: MARKER },
  // From this marker's centre to the next one's, across the gap between the cards.
  line: { position: 'absolute', left: MARKER / 2 - 1, width: 2, top: MARKER_TOP + MARKER / 2, bottom: -(space.sm + MARKER_TOP + MARKER / 2) },
  marker: { marginTop: MARKER_TOP, width: MARKER, height: MARKER, borderRadius: MARKER / 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  layered: { flex: 1, paddingRight: DEPTH, paddingBottom: DEPTH },
  back: { position: 'absolute', top: DEPTH, left: DEPTH, right: 0, bottom: 0, borderRadius: radius.md, borderWidth: 1.5 },
  card: { borderRadius: radius.md, borderWidth: 1.5 },
  tap: { flexDirection: 'row', minHeight: 68 },
  words: { flex: 1, justifyContent: 'center', gap: 2, paddingLeft: space.md, paddingVertical: 10 },
  side: { minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  // Under the save button.
  sideInApp: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, paddingTop: 44, paddingBottom: space.sm, paddingRight: space.sm },
  save: { position: 'absolute', top: 0, right: 0 },
});
