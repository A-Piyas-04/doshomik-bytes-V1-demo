import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import type { Level } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { PROGRESS_PAINT, type ColorBlock } from '@/theme/areaColors';
import { useToneBlock } from '@/theme/area';
import { hasBengali } from '@/lib/script';
import { useColors, useTheme } from '@/theme/theme';
import { type } from '@/theme/typography';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Check, Lock } from '@/ui/icons';
import { BLOCK, EDGE } from '@/ui/Raised';
import { Emblem } from './Emblem';
import { localName } from './xp-text';

type TileState = 'earned' | 'current' | 'next' | 'locked';

/** Columns, and the gap between tiles both ways. */
const COLUMNS = 3;
const GAP = space.md;
const EMBLEM = 52;
/** The current tile stands this much higher than the rest. */
const LIFT = 3;

/**
 * Every level as a tile in a three-column grid, all one size, in four states that read apart at a
 * glance: earned (the emblem in colour on a white tile, a check), current (raised higher on a teal
 * rim and ledge, "Current"), next (XP's amber block with the XP still to go) and locked (a flat grey
 * face with diagonal hatching, the emblem in greyscale under a padlock, "Locked"). The tiles in a row
 * share its height, and every name has room for two lines, so a long name never truncates.
 */
export function LevelCollection({ levels, current, next, toGo }: { levels: Level[]; current: number; next: number | null; toGo: number | null }) {
  const rows: Level[][] = [];
  for (let i = 0; i < levels.length; i += COLUMNS) rows.push(levels.slice(i, i + COLUMNS));
  const stateOf = (level: number): TileState => (level === current ? 'current' : level < current ? 'earned' : level === next ? 'next' : 'locked');

  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((level) => (
            <View key={level.level} style={styles.tileSlot}>
              <LevelTile level={level} state={stateOf(level.level)} toGo={level.level === next ? toGo : null} />
            </View>
          ))}
          {Array.from({ length: COLUMNS - row.length }, (_, i) => (
            <View key={`gap-${i}`} style={styles.tileSlot} />
          ))}
        </View>
      ))}
    </View>
  );
}

function LevelTile({ level, state, toGo }: { level: Level; state: TileState; toGo: number | null }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const { scheme } = useTheme();
  const paint = PROGRESS_PAINT[scheme];
  const amber = useToneBlock('highlight');
  const name = localName(level.title, lang);
  const locked = state === 'locked';

  const frame: Record<TileState, ViewStyle> = {
    earned: {
      backgroundColor: colors.surface,
      borderColor: colors.edge,
      borderWidth: EDGE.side,
      borderBottomWidth: EDGE.bottom,
    },
    current: {
      backgroundColor: colors.surface,
      borderColor: colors.accent,
      borderBottomColor: colors.accentEdge,
      borderWidth: 2,
      borderBottomWidth: EDGE.bottom + LIFT,
      marginTop: -LIFT,
    },
    next: {
      backgroundColor: amber.face,
      borderColor: amber.edge,
      borderWidth: BLOCK.side,
      borderBottomWidth: BLOCK.bottom,
    },
    // Flat: no ledge at all, so it reads as not yet risen out of the page.
    locked: {
      backgroundColor: paint.lockedFace,
      borderColor: paint.lockedEdge,
      borderWidth: EDGE.side,
      borderBottomWidth: EDGE.side,
    },
  };
  const ink = state === 'next' ? amber.text : locked ? colors.textSecondary : colors.text;
  const soft = state === 'next' ? amber.soft : colors.textSecondary;
  const stateLabel =
    state === 'next' && toGo !== null
      ? t('xp.toGo', { n: toGo })
      : t(state === 'current' ? 'xp.state.current' : state === 'locked' ? 'xp.state.locked' : 'xp.state.earned');

  return (
    <Animated.View
      entering={FadeIn.duration(240)}
      style={[styles.tile, frame[state]]}
      accessible
      accessibilityLabel={t('xp.tileA11y', {
        n: level.level,
        alias: name,
        xp: level.min_xp,
        state: stateLabel,
      })}
      accessibilityState={{ selected: state === 'current', disabled: locked }}
    >
      {locked ? <Hatch color={paint.lockedHatch} /> : null}
      <AppText variant="meta" style={{ color: state === 'current' ? colors.accent : soft }}>
        {t('xp.levelN', { n: level.level })}
      </AppText>
      <View style={styles.emblem}>
        <Emblem slug={level.title.slug} level={level.level} size={EMBLEM} locked={locked} depth={!locked} />
        {locked ? <Padlock lock={paint.lock} /> : null}
      </View>
      <View
        style={[
          styles.name,
          {
            minHeight: 2 * (hasBengali(name) ? type.label.bnLine : type.label.line),
          },
        ]}
      >
        <AppText variant="label" weight="bold" align="center" style={{ color: ink }}>
          {name}
        </AppText>
      </View>
      <AppText variant="mono" align="center" style={{ color: soft }}>
        {`${level.min_xp} XP`}
      </AppText>
      <View style={styles.status}>
        <Status state={state} label={stateLabel} amber={amber} />
      </View>
    </Animated.View>
  );
}

/** The tile's last line: what this level is to you. */
function Status({ state, label, amber }: { state: TileState; label: string; amber: ColorBlock }) {
  const colors = useColors();
  if (state === 'current') {
    return (
      <View style={[styles.tag, { backgroundColor: colors.accent }]}>
        <AppText variant="tiny" style={{ color: colors.onAccent }}>
          {label}
        </AppText>
      </View>
    );
  }
  if (state === 'next') {
    return (
      <AppText variant="micro" align="center" style={{ color: amber.ink }}>
        {label}
      </AppText>
    );
  }
  const Icon = state === 'locked' ? Lock : Check;
  return (
    <View style={styles.statusLine}>
      <Icon size={12} weight="bold" color={state === 'locked' ? colors.textSecondary : colors.accent} />
      <AppText variant="micro" tone="textSecondary">
        {label}
      </AppText>
    </View>
  );
}

/** A small padlock plate on the emblem's lower right: solid, square-cornered, on its own ledge. */
function Padlock({ lock }: { lock: { face: string; edge: string; glyph: string } }) {
  return (
    <View style={[styles.padlock, { backgroundColor: lock.face, borderColor: lock.edge }]}>
      <Lock size={11} weight="bold" color={lock.glyph} />
    </View>
  );
}

/** The hatching's reach: more than any tile, which clips it to its own corners. */
const HATCH = 320;
const HATCH_LINES = Array.from({ length: Math.ceil((2 * HATCH) / 9) }, (_, i) => i * 9 - HATCH);

/**
 * Thin diagonal lines across a locked tile, under its content. Plain lines, not an SVG pattern:
 * a rotated pattern shows seams between its cells on the web.
 */
function Hatch({ color }: { color: string }) {
  return (
    <Svg style={styles.hatch} width={HATCH} height={HATCH} pointerEvents="none">
      {HATCH_LINES.map((x) => (
        <Line key={x} x1={x} y1={HATCH} x2={x + HATCH} y2={0} stroke={color} strokeWidth={2} />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  grid: { paddingHorizontal: layout.screenPadding, gap: GAP },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: GAP },
  // Each tile fills a bare slot with a zero basis, so every column is one width whatever the
  // tile's padding, rim or content.
  tileSlot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  tile: {
    flexGrow: 1,
    alignItems: 'center',
    gap: space.xs,
    borderRadius: radius.sm,
    paddingHorizontal: space.xs + 2,
    paddingTop: space.sm,
    paddingBottom: space.sm,
    overflow: 'hidden',
  },
  emblem: { width: EMBLEM, height: EMBLEM, marginVertical: space.xxs },
  // Two lines' room (set inline, per script), so every tile keeps one shape whatever its name.
  name: { alignSelf: 'stretch', justifyContent: 'center' },
  status: {
    marginTop: 'auto',
    minHeight: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tag: {
    borderRadius: radius.xs,
    paddingHorizontal: space.xs + 2,
    paddingVertical: 2,
  },
  hatch: { position: 'absolute', top: 0, left: 0 },
  padlock: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: radius.xs,
    borderWidth: 1,
    borderBottomWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
