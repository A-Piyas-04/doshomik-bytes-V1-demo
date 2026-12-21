import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import type { CardContent } from '@/api/types';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import type { AreaColor } from '@/theme/areaColors';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { RaisedTap } from '@/ui/Raised';
import { PART_COUNT, PARTS, partCounts, partHasContent, partNumber, type SummaryPart } from './sections';

// "The tree": the paper as a tree that grows down the page. A trunk runs down the centre, shaded
// round like a real stem, swaying a little, thin at the crown and thick at the roots. Each of the 11
// parts hangs on its own branch, alternating right and left, with a knot where it joins. As the page
// scrolls the tree grows into view, and each part unfolds from its branch in perspective; parts
// away from the middle of the screen stay turned a little about the trunk, like leaves round a stem,
// and lie flat as they reach the middle. Tap a part to open it. Replaces the bound paper and the ring
// (owner, 12 Dec 2026: "long, vertically scrollable … a real-life thing … a tree … the clickable
// items connected"). docs/frontend-implementation-notes.md §20.

/** The height each part takes on the trunk. */
const ROW = 168;
const PAD_TOP = 64;
const PAD_BOTTOM = 104;
/** From the trunk's centre to a part's inner edge: the branch's reach. */
const REACH = 46;
const SIDE_PAD = 6;
/** How far the trunk sways either side. */
const SWAY = 5;
/** The tree has grown down to this share of the screen. */
const GROW_LINE = 0.9;
/** How far below its branch a part starts to unfold, and over how much growth. */
const UNFOLD_FROM = 40;
const UNFOLD_OVER = 80;
const FOLDED_DEG = 85;
const TURN_DEG = 22;

const HEIGHT = PAD_TOP + PART_COUNT * ROW + PAD_BOTTOM;
const TOP_Y = PAD_TOP - 40;
const BASE_Y = HEIGHT - PAD_BOTTOM + 28;

const rowCentre = (index: number) => PAD_TOP + ROW * (index + 0.5);
/** Odd parts hang right, even parts left: 01 right, 02 left, … */
const sideOf = (index: number) => (index % 2 === 0 ? 1 : -1);
const trunkX = (cx: number, y: number) => cx + SWAY * Math.sin(y / 150);
/** Half the trunk's width at y: thin at the crown, thick at the roots. */
const trunkHalf = (y: number) => 2.5 + 8.5 * Math.min(Math.max((y - TOP_Y) / (BASE_Y - TOP_Y), 0), 1);

export interface TreeScroll {
  /** The page's scroll offset. */
  y: SharedValue<number>;
  /** The scroll view's visible height. */
  viewportH: number;
  /** Where the tree starts in the scroll content. */
  originY: number;
}

interface SummaryTreeProps {
  card: CardContent;
  area: AreaColor;
  scroll: TreeScroll;
  onOpen: (index: number) => void;
}

export function SummaryTree({ card, area, scroll, onOpen }: SummaryTreeProps) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const cx = width / 2;
  const leafW = cx - REACH - SIDE_PAD;
  const { y, viewportH, originY } = scroll;

  // How far down the tree has grown, in the tree's own coordinates.
  const grown = useDerivedValue(
    () => (reduced ? HEIGHT : Math.min(Math.max(y.value + viewportH * GROW_LINE - originY, 0), HEIGHT)),
    [reduced, viewportH, originY],
  );
  const clip = useAnimatedStyle(() => ({ height: grown.value }));

  return (
    <View style={styles.tree} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width ? (
        <>
          <Animated.View pointerEvents="none" style={[styles.clip, clip]}>
            <TreeArt width={width} area={area} />
          </Animated.View>
          {PARTS.map((part, index) => {
            const side = sideOf(index);
            return (
              <Leaf
                key={part.key}
                part={part}
                index={index}
                card={card}
                area={area}
                side={side}
                left={side > 0 ? cx + REACH : SIDE_PAD}
                width={leafW}
                grown={grown}
                scroll={scroll}
                reduced={reduced}
                onOpen={onOpen}
              />
            );
          })}
        </>
      ) : null}
    </View>
  );
}

/** The trunk, roots, branches and knots, drawn once; the page's growth reveals them. */
function TreeArt({ width, area }: { width: number; area: AreaColor }) {
  const colors = useColors();
  const cx = width / 2;
  const paths = useMemo(() => {
    const left: string[] = [];
    const right: string[] = [];
    for (let y = TOP_Y; y <= BASE_Y; y += 12) {
      const x = trunkX(cx, y);
      const half = trunkHalf(y);
      left.push(`${(x - half).toFixed(1)} ${y}`);
      right.unshift(`${(x + half).toFixed(1)} ${y}`);
    }
    // The base flares into the roots.
    const bx = trunkX(cx, BASE_Y);
    const trunk = `M ${left.join(' L ')} Q ${bx - 16} ${BASE_Y + 10} ${bx - 24} ${BASE_Y + 14} L ${bx + 24} ${BASE_Y + 14} Q ${bx + 16} ${BASE_Y + 10} ${right.join(' L ')} Z`;
    const roots = [-78, -40, 0, 38, 82].map((spread, i) => {
      const depth = 30 + ((i * 17) % 26);
      return `M ${bx + spread * 0.15} ${BASE_Y + 10} C ${bx + spread * 0.5} ${BASE_Y + 20}, ${bx + spread * 0.85} ${BASE_Y + depth - 10}, ${bx + spread} ${BASE_Y + depth}`;
    });
    const branches = PARTS.map((_, index) => {
      const side = sideOf(index);
      const yc = rowCentre(index);
      const y0 = yc + 34;
      const x0 = trunkX(cx, y0);
      const x1 = cx + side * REACH;
      return {
        path: `M ${x0} ${y0} C ${x0 + side * 12} ${y0 - 4}, ${x1 - side * 18} ${yc + 8}, ${x1} ${yc}`,
        // A twig with a bud off each branch.
        twig: `M ${x0 + side * 14} ${y0 - 4} q ${side * 4} -12 ${side * 2} -20`,
        bud: { x: x0 + side * 16, y: y0 - 24 },
        knot: { x: x1, y: yc },
      };
    });
    // A bare side shoot on the trunk's other side between parts, so the tree reads as grown, not ruled.
    const shoots = PARTS.map((_, index) => {
      const side = -sideOf(index);
      const ys = rowCentre(index) + 8;
      const xs = trunkX(cx, ys);
      const len = 18 + ((index * 7) % 3) * 6;
      return { path: `M ${xs} ${ys} q ${side * len * 0.6} -4 ${side * len} -${len * 0.7}`, bud: { x: xs + side * len, y: ys - len * 0.7 } };
    });
    return { trunk, roots, branches, shoots };
  }, [cx]);

  return (
    <Svg width={width} height={HEIGHT}>
      <Defs>
        {/* Shaded round: dark at the sides, the area's colour where the light falls. */}
        <LinearGradient id="bark" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={area.ink} />
          <Stop offset="0.38" stopColor={area.solid} />
          <Stop offset="1" stopColor={area.ink} />
        </LinearGradient>
      </Defs>
      <Line x1={cx - 120} y1={BASE_Y + 6} x2={cx + 120} y2={BASE_Y + 6} stroke={colors.edge} strokeWidth={2} strokeLinecap="round" />
      {paths.roots.map((d, i) => (
        <Path key={i} d={d} stroke={area.ink} strokeOpacity={0.55} strokeWidth={i === 2 ? 4 : 3} fill="none" strokeLinecap="round" />
      ))}
      {paths.branches.map((branch, i) => (
        <Path key={`b${i}`} d={branch.path} stroke={area.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
      ))}
      {paths.shoots.map((shoot, i) => (
        <Path key={`s${i}`} d={shoot.path} stroke={area.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      ))}
      {paths.shoots.map((shoot, i) => (
        <Circle key={`sb${i}`} cx={shoot.bud.x} cy={shoot.bud.y} r={3} fill={area.solid} />
      ))}
      {paths.branches.map((branch, i) => (
        <Path key={`t${i}`} d={branch.twig} stroke={area.ink} strokeWidth={2} fill="none" strokeLinecap="round" />
      ))}
      <Path d={paths.trunk} fill="url(#bark)" />
      <Circle cx={trunkX(cx, TOP_Y)} cy={TOP_Y - 3} r={4} fill={area.solid} />
      {paths.branches.map((branch, i) => (
        <Circle key={`d${i}`} cx={branch.bud.x} cy={branch.bud.y} r={3} fill={area.solid} />
      ))}
      {paths.branches.map((branch, i) => (
        <Circle key={`k${i}`} cx={branch.knot.x} cy={branch.knot.y} r={6} fill={area.solid} stroke={colors.surface} strokeWidth={2} />
      ))}
    </Svg>
  );
}

interface LeafProps {
  part: SummaryPart;
  index: number;
  card: CardContent;
  area: AreaColor;
  side: number;
  left: number;
  width: number;
  grown: SharedValue<number>;
  scroll: TreeScroll;
  reduced: boolean;
  onOpen: (index: number) => void;
}

/** A part on its branch: unfolds as the tree grows to it, turned a little about the trunk away from the middle. */
function Leaf({ part, index, card, area, side, left, width, grown, scroll, reduced, onOpen }: LeafProps) {
  const t = useT();
  const colors = useColors();
  const filled = partHasContent(card, part);
  // A written part is a solid block in the area's colour; an unwritten one a plain white card.
  const paint = filled ? area.block : null;
  const face = paint?.face ?? colors.surface;
  const edge = paint?.edge ?? colors.edge;
  const soft = paint?.soft ?? colors.textSecondary;
  const counts = partCounts(card, part);
  const centre = rowCentre(index);
  const { y, viewportH, originY } = scroll;

  const turn = useAnimatedStyle(() => {
    if (reduced) return { opacity: 1, transform: [] };
    const open = Math.min(Math.max((grown.value - (centre - UNFOLD_FROM)) / UNFOLD_OVER, 0), 1);
    const half = viewportH / 2;
    const fromMiddle = half ? Math.min(Math.abs(originY + centre - y.value - half) / half, 1) : 0;
    const deg = (1 - open) * FOLDED_DEG + fromMiddle * TURN_DEG;
    // Its outer edge goes away from the reader: a part on the right turns +, on the left −.
    return { opacity: Math.min(open * 1.6, 1), transform: [{ perspective: 800 }, { rotateY: `${side * deg}deg` }] };
  }, [reduced, viewportH, originY]);

  const meta = [
    counts.items ? t(counts.items === 1 ? 'part.countPoint' : 'part.countPoints', { n: counts.items }) : null,
    counts.figures ? t(counts.figures === 1 ? 'part.countFigure' : 'part.countFigures', { n: counts.figures }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[styles.slot, { top: centre - ROW / 2, left, width }]} pointerEvents="box-none">
      {/* Hinged on its branch side. */}
      <Animated.View style={[{ transformOrigin: side > 0 ? 'left center' : 'right center' }, turn]}>
        <RaisedTap
          face={face}
          edge={edge}
          onPress={() => onOpen(index)}
          accessibilityLabel={`${t('part.position', { n: part.n, total: PART_COUNT })}, ${t(part.title)}`}
          accessibilityHint={t(part.guide)}
          style={styles.leaf}
        >
          <View style={styles.leafTop}>
            <AppText variant="mono" style={[styles.numeral, { color: paint?.ink ?? colors.textTertiary }]}>
              {partNumber(part.n)}
            </AppText>
            <AppText variant="mono" style={{ color: paint?.soft ?? colors.textTertiary }}>
              {`/ ${PART_COUNT}`}
            </AppText>
          </View>
          <AppText variant="lead" numberOfLines={3} style={[styles.title, { color: paint?.text ?? colors.text }]}>
            {t(part.title)}
          </AppText>
          <AppText variant="caption" numberOfLines={1} style={{ color: soft }}>
            {filled ? meta : t('part.notWrittenShort')}
          </AppText>
        </RaisedTap>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  tree: { height: HEIGHT },
  clip: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  slot: { position: 'absolute', height: ROW, justifyContent: 'center' },
  leaf: { borderRadius: radius.md, paddingHorizontal: space.sm + 2, paddingTop: space.sm, paddingBottom: space.md, gap: space.xs },
  leafTop: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  numeral: { fontSize: 26, lineHeight: 30 },
  // A size under lead's 17, so the longest one-word line ("Contributions") fits the narrow card whole.
  title: { fontSize: 16 },
});
