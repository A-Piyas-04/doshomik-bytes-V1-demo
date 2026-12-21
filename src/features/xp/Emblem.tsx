import { createElement, memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { useLevels } from '@/api/xp';
import { fontFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { EMBLEM_PAINT, TIER_SHAPE, isKnownSlug, resolveEmblem, type EmblemPaint, type EmblemShape } from './emblems';

// Geometry on a 64-unit box, centred at 32. Outer shapes stay inside 29 units so the rim never clips.
const C = 32;
const point = (r: number, deg: number, cy = C) => {
  const a = (deg * Math.PI) / 180;
  return `${(C + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
};
const polygon = (sides: number, r: number) => Array.from({ length: sides }, (_, i) => point(r, -90 + (360 / sides) * i)).join(' ');
const star = (points: number, outer: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, i) => point(i % 2 ? inner : outer, -90 + (180 / points) * i)).join(' ');
function shield(scale: number): string {
  const s = (v: number) => (C + (v - C) * scale).toFixed(2);
  return `M${s(32)} ${s(4)} L${s(56)} ${s(11)} L${s(56)} ${s(30)} C${s(56)} ${s(45)} ${s(46)} ${s(55)} ${s(32)} ${s(61)} C${s(18)} ${s(55)} ${s(8)} ${s(45)} ${s(8)} ${s(30)} L${s(8)} ${s(11)} Z`;
}

const SHAPES = {
  hexagon: { outer: polygon(6, 29), inner: polygon(6, 23) },
  rosette: { outer: star(8, 29, 23.5), inner: null },
  seal: { outer: star(12, 29, 25.5), inner: null },
  shieldOuter: shield(1),
  shieldInner: shield(0.8),
};
/** Where the glyph sits, in box units: the shield and the medallion carry their weight higher. */
const GLYPH_Y: Record<EmblemShape, number> = { hexagon: 32, shield: 30, rosette: 32, seal: 32, medallion: 27 };
const GLYPH_SCALE: Record<EmblemShape, number> = { hexagon: 0.46, shield: 0.44, rosette: 0.44, seal: 0.44, medallion: 0.36 };

interface EmblemProps {
  /** The alias's slug. */
  slug: string | null | undefined;
  /** The alias's level when the caller knows it; null for a team alias. */
  level?: number | null;
  size: number;
  /** Not reached yet: an outline to collect (the ladder). */
  locked?: boolean;
}

/**
 * An alias's emblem. Decorative: the alias's name always sits beside it, so it is hidden from
 * screen readers.
 */
export const Emblem = memo(function Emblem({ slug, level, size, locked }: EmblemProps) {
  const colors = useColors();
  // A slug from a level added after this build: its level is on the ladder, fetched only then.
  const unknown = level === undefined && !isKnownSlug(slug);
  const ladder = useLevels(unknown);
  const knownLevel = unknown ? ladder.data?.find((l) => l.title.slug === slug)?.level : level;
  const spec = resolveEmblem(slug, knownLevel);
  const shape: EmblemShape = spec.kind === 'team' ? 'medallion' : TIER_SHAPE[spec.tier];
  const paint: EmblemPaint = locked
    ? { fill: colors.bg, rim: colors.border, line: colors.border, lineOpacity: 0, mark: colors.textTertiary }
    : EMBLEM_PAINT[spec.kind === 'team' ? 'team' : spec.tier];

  // The rim keeps about the same visible weight at every size; the inset line is 1 dp, and only
  // from 40 dp up, where it reads as detail instead of noise.
  const rim = ((1.25 + size / 80) * 64) / size;
  const fine = size >= 40 && !locked ? 64 / size : 0;
  const glyph = Math.round(size * GLYPH_SCALE[shape]);
  const top = (GLYPH_Y[shape] / 64) * size - glyph / 2;

  return (
    <View style={{ width: size, height: size }} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Crest shape={shape} paint={paint} rim={rim} fine={fine} />
      </Svg>
      <View style={[styles.glyph, { top, left: (size - glyph) / 2, width: glyph, height: glyph }]}>
        {spec.kind === 'team' ? (
          <Text allowFontScaling={false} style={[styles.mark, { color: paint.mark, fontSize: glyph * 1.05, lineHeight: glyph * 1.2 }]}>
            D
          </Text>
        ) : (
          createElement(spec.glyph, {
            size: glyph,
            color: paint.mark,
            // The wash from 40 dp; below that it is noise. Never `fill`: it boxes some glyphs.
            weight: locked ? 'regular' : size >= 40 && paint.wash ? 'duotone' : 'bold',
            duotoneColor: paint.wash?.color,
            duotoneOpacity: paint.wash?.opacity,
          })
        )}
      </View>
    </View>
  );
});

function Crest({ shape, paint, rim, fine }: { shape: EmblemShape; paint: EmblemPaint; rim: number; fine: number }) {
  const outer = { fill: paint.fill, stroke: paint.rim, strokeWidth: rim, strokeLinejoin: 'round' as const };
  const line = fine ? { fill: 'none', stroke: paint.line, strokeOpacity: paint.lineOpacity, strokeWidth: fine } : null;
  switch (shape) {
    case 'hexagon':
      return (
        <>
          <Polygon points={SHAPES.hexagon.outer} {...outer} />
          {line ? <Polygon points={SHAPES.hexagon.inner} {...line} /> : null}
        </>
      );
    case 'shield':
      return (
        <>
          <Path d={SHAPES.shieldOuter} {...outer} />
          {line ? <Path d={SHAPES.shieldInner} {...line} /> : null}
        </>
      );
    case 'rosette':
    case 'seal':
      return (
        <>
          <Polygon points={SHAPES[shape].outer} {...outer} />
          {line ? <Circle cx={C} cy={C} r={shape === 'seal' ? 21 : 19} {...line} /> : null}
        </>
      );
    case 'medallion':
      return (
        <>
          {/* Two ribbon tails behind the medal. */}
          <Path d="M25 38 L17 61 L23.5 57 L28 62 L33.5 44 Z" fill={paint.ribbon ?? paint.rim} />
          <Path d="M39 38 L47 61 L40.5 57 L36 62 L30.5 44 Z" fill={paint.ribbon ?? paint.rim} />
          <Circle cx={C} cy={27} r={21} {...outer} />
          {line ? <Circle cx={C} cy={27} r={17} {...line} /> : null}
        </>
      );
  }
}

const styles = StyleSheet.create({
  glyph: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  mark: { fontFamily: fontFamily('serif', 'semibold', 'latin'), textAlign: 'center', includeFontPadding: false },
});
