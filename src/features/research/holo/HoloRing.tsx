import { forwardRef, useEffect, useImperativeHandle, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import * as THREE from 'three';
import type { Field } from '@/api/types';
import { useLang } from '@/i18n';
import { tick } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { fieldName } from '../../fields';
import { Canvas, useFrame, useThree } from './fiber';
import { HOLO_TINT } from './materials';
import { RingController } from './ring';
import { buildStage, slot } from './stage';

/**
 * The Roadmaps pane's field picker, as a real 3D hologram (owner, 12 Dec 2026: "a realistic
 * holographic 3D model from scratch", outside the app's design rules for this piece only).
 *
 * Five models, one per field, orbit over a projector on a dark stage, rendered in WebGL with
 * React Three Fiber (expo-gl on native, a canvas on the web). Swipe sideways to turn the ring: the
 * finger moves it directly, and on release a spring carries the swipe's speed and lands on the
 * nearest field. Tap a model at the side to turn it to the front; tap the one in front to open its
 * roadmap. The ring settling on a field reports it (`onFront`); the caption follows the field
 * passing the front as you drag.
 *
 * Touch is read by an invisible layer above the canvas (Gesture Handler), never by the canvas, so
 * swipes and taps behave the same on every platform. The neighbours on either side carry their name,
 * faint, over their model, so the next field either way is never a guess. The ring's physics live in a RingController
 * outside React, so a frame never waits on a render. The renderer stops when `active` is false.
 * `corner` sits in the stage's top-right corner, above the touch layer (the Library button).
 */

const STAGE_H = 380;
const LABEL_W = 170;

/** A field's name over its model: screen position and how visible it is. */
interface LabelSpot {
  x: number;
  y: number;
  o: number;
}

export interface HoloRingHandle {
  spinTo: (slug: string) => void;
}

interface Props {
  fields: Field[];
  initial: string | undefined;
  onFront: (slug: string) => void;
  onOpen: (slug: string) => void;
  /** Render only while the pane is on screen. */
  active: boolean;
  /** A small control in the top-right corner, over the stage (it takes its own taps). */
  corner?: ReactNode;
}

export const HoloRing = forwardRef<HoloRingHandle, Props>(function HoloRing({ fields, initial, onFront, onOpen, active, corner }, ref) {
  const lang = useLang();
  const reduced = useReducedMotion();
  const n = fields.length;
  const [ring] = useState(() => new RingController(n, Math.max(0, fields.findIndex((f) => f.slug === initial))));
  const [passing, setPassing] = useState(ring.passingIndex());
  const slugs = useMemo(() => fields.map((f) => f.slug), [fields]);
  const labels = useSharedValue<LabelSpot[]>(fields.map(() => ({ x: 0, y: 0, o: 0 })));

  // The controller calls back into React only when a field passes the front or the ring settles.
  useEffect(() => {
    ring.listen({
      pass: (index) => {
        tick();
        setPassing(index);
      },
      settle: (index) => onFront(fields[index]!.slug),
    });
  }, [ring, fields, onFront]);

  useImperativeHandle(ref, () => ({ spinTo: (slug) => ring.spinTo(Math.max(0, fields.findIndex((f) => f.slug === slug))) }), [ring, fields]);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .activeOffsetX([-8, 8])
      .failOffsetY([-12, 12])
      .onStart(() => ring.dragStart())
      .onUpdate((e) => ring.dragMove(e.translationX))
      .onEnd((e) => ring.dragEnd(e.velocityX))
      .onFinalize(() => ring.dragCancel());
    const tap = Gesture.Tap()
      .runOnJS(true)
      .maxDistance(10)
      .onEnd((e) => {
        const index = ring.hit(e.x, e.y);
        if (index === null) return;
        if (index === ring.frontIndex()) onOpen(fields[index]!.slug);
        else ring.spinTo(index);
      });
    return Gesture.Race(pan, tap);
  }, [ring, fields, onOpen]);

  const front = fields[passing]!;
  const turn = (by: number) => ring.spinTo(ring.frontIndex() + by);

  return (
    <View style={styles.stage}>
      <Canvas
        style={StyleSheet.absoluteFill}
        frameloop={active ? 'always' : 'never'}
        dpr={[1, 2]}
        camera={{ fov: 34, position: [0, 2.0, 8.4], near: 0.1, far: 60 }}
        gl={{ antialias: true }}
        onCreated={({ gl, camera }) => {
          gl.setClearColor(new THREE.Color('#02050b'), 1);
          camera.lookAt(0, 0.98, 0);
        }}
      >
        <HoloScene slugs={slugs} ring={ring} reduced={reduced} labels={labels} />
      </Canvas>

      <GestureDetector gesture={gesture}>
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={fieldName(front, lang)}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment') turn(1);
            else if (e.nativeEvent.actionName === 'decrement') turn(-1);
            else onOpen(front.slug);
          }}
        >
          {fields.map((field, i) => (
            <SideLabel key={field.slug} index={i} name={fieldName(field, lang)} labels={labels} />
          ))}
          <View pointerEvents="none" style={styles.caption}>
            <Animated.View key={front.slug} entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={styles.captionInner}>
              <AppText variant="meta" style={[styles.index, { color: HOLO_TINT[front.slug] ?? '#6FE7FF' }]}>
                {String(passing + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </AppText>
              <AppText variant="display" style={styles.name} numberOfLines={1}>
                {fieldName(front, lang)}
              </AppText>
            </Animated.View>
          </View>
        </View>
      </GestureDetector>
      {corner ? <View style={styles.corner}>{corner}</View> : null}
    </View>
  );
});

/**
 * A neighbour's name, faint grey, centred over its model. It follows the model every frame and
 * shows only while the model stands at either side: it fades out towards the front (the caption
 * names that one) and towards the back.
 */
function SideLabel({ index, name, labels }: { index: number; name: string; labels: SharedValue<LabelSpot[]> }) {
  const style = useAnimatedStyle(() => {
    const spot = labels.get()[index];
    if (!spot) return { opacity: 0 };
    return { opacity: spot.o, transform: [{ translateX: spot.x - LABEL_W / 2 }, { translateY: spot.y }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.sideLabel, style]}>
      <AppText variant="label" weight="semibold" numberOfLines={1} style={styles.sideText}>
        {name}
      </AppText>
    </Animated.View>
  );
}

function HoloScene({ slugs, ring, reduced, labels }: { slugs: string[]; ring: RingController; reduced: boolean; labels: SharedValue<LabelSpot[]> }) {
  const stage = useMemo(() => buildStage(slugs), [slugs]);
  const { camera, size } = useThree();
  const scratch = useMemo(() => new THREE.Vector3(), []);
  const n = slugs.length;

  useEffect(() => () => stage.dispose(), [stage]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const pos = ring.step(dt);
    stage.update(pos, ring.time(), dt, reduced);
    // Where each model is on screen, for taps.
    ring.setProjected(
      stage.items.map((item) => {
        scratch.setFromMatrixPosition(item.anchor.matrixWorld).project(camera);
        return { x: ((scratch.x + 1) / 2) * size.width, y: ((1 - scratch.y) / 2) * size.height };
      }),
    );
    // The neighbours' names, just above their models. A side slot sits at cos 72° ≈ 0.31.
    labels.set(
      stage.items.map((item, i) => {
        const { c } = slot(i, pos, n);
        const side = Math.max(0, 1 - Math.abs(c - 0.31) / 0.42);
        scratch.copy(item.anchor.position);
        scratch.y += 0.66 * item.anchor.scale.y + 0.1;
        scratch.project(camera);
        // Kept inside the stage, so a long name at the edge is never cut off.
        const x = Math.min(size.width - LABEL_W / 2 - 6, Math.max(LABEL_W / 2 + 6, ((scratch.x + 1) / 2) * size.width));
        return { x, y: ((1 - scratch.y) / 2) * size.height - 22, o: side * side * 0.5 };
      }),
    );
  });

  // eslint-disable-next-line react/no-unknown-property -- a React Three Fiber element, not DOM
  return <primitive object={stage.root} />;
}

const styles = StyleSheet.create({
  stage: { height: STAGE_H, backgroundColor: '#02050b', overflow: 'hidden' },
  // Low enough that a long name clears the corner control above it.
  caption: { position: 'absolute', left: 0, right: 0, top: 26, alignItems: 'center' },
  corner: { position: 'absolute', top: space.sm, right: space.md },
  captionInner: { alignItems: 'center', gap: 4 },
  index: { letterSpacing: 3 },
  name: { color: '#F2F8FF', letterSpacing: 0.5 },
  sideLabel: { position: 'absolute', left: 0, top: 0, width: LABEL_W, alignItems: 'center' },
  sideText: { color: '#C3CEDC', letterSpacing: 0.3 },
});
