import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useTheme } from '@/theme/theme';
import { brandColors, palettes, type SchemeName } from '@/theme/tokens';

// Restrained: enough to read as a celebration, few enough not to fill the screen.
const PIECES = 22;
const DURATION = 1800;
/** Pull of gravity over the whole run, in dp (the burst's own time runs 0 → 1). */
const GRAVITY = 950;
/** Amber leads; snow only on the dark theme, where the panel is dark (on white it vanishes). */
const COLORS: Record<SchemeName, string[]> = {
  light: [brandColors.amber, brandColors.mint, brandColors.amber, brandColors.teal],
  dark: [brandColors.amber, brandColors.mint, brandColors.amber, brandColors.snow],
  // RD: its gold and its blue, read from the RD palette.
  rd: [palettes.rd.highlight, palettes.rd.accent, palettes.rd.highlight, palettes.rd.inverse],
};

interface Piece {
  vx: number;
  vy: number;
  spin: number;
  flutter: number;
  width: number;
  height: number;
  color: string;
}

/** A small seeded generator, so the pieces are the same on every render (render stays pure). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePieces(seed: number, colors: string[]): Piece[] {
  const rand = mulberry32(seed * 7919 + 13);
  return Array.from({ length: PIECES }, (_, i) => {
    // A fan upwards, up to 70° either side of straight up.
    const angle = ((-90 + (rand() - 0.5) * 140) * Math.PI) / 180;
    const speed = 380 + rand() * 340;
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: (rand() - 0.5) * 1080,
      flutter: 8 + rand() * 10,
      width: 5 + Math.round(rand() * 3),
      height: 8 + Math.round(rand() * 5),
      color: colors[i % colors.length]!,
    };
  });
}

/**
 * One burst of paper bits from a point: they rise, fall with gravity, tumble and fade within 1.8 s.
 * It plays once; the parent leaves it out when reduced motion is on. Place it on a 0×0 anchor.
 */
export function Confetti({ seed }: { seed: number }) {
  const { scheme } = useTheme();
  const [pieces] = useState(() => makePieces(seed, COLORS[scheme]));
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: DURATION, easing: Easing.linear }));
  }, [progress]);
  return (
    <View pointerEvents="none" style={styles.anchor}>
      {pieces.map((piece, index) => (
        <Bit key={index} piece={piece} progress={progress} />
      ))}
    </View>
  );
}

function Bit({ piece, progress }: { piece: Piece; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      opacity: t < 0.7 ? 1 : (1 - t) / 0.3,
      transform: [
        // A little air drag sideways, gravity down.
        { translateX: piece.vx * t * (1 - 0.35 * t) },
        { translateY: piece.vy * t + GRAVITY * t * t },
        { rotate: `${piece.spin * t}deg` },
        // The flat tumble of paper: the bit narrows and widens as it turns.
        { scaleY: Math.cos(t * piece.flutter) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.bit,
        { width: piece.width, height: piece.height, marginLeft: -piece.width / 2, marginTop: -piece.height / 2, backgroundColor: piece.color },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  anchor: { width: 0, height: 0 },
  bit: { position: 'absolute', left: 0, top: 0, borderRadius: 1 },
});
