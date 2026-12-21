import * as THREE from 'three';
import { beamMaterial, disposeTree, floorMaterial, glowTexture, lineMaterial, pointsGeometry, pointsMaterial, tintOf, type SharedUniforms } from './materials';
import { buildModel, type HoloModel } from './models';

/**
 * The whole hologram stage in plain three.js: the field models orbiting on a ring, a projector
 * under the front slot casting a beam with particles rising in it, a polar grid floor, a far
 * starfield and the lights. `update(progress, t, dt)` places everything for a ring position
 * (`progress` counts fields; whole numbers put one field in front) and drives the idle motion.
 */

export const RING_RADIUS = 2.05;
const ITEM_Y = 1.0;
const BEAM_H = 1.7;
const PARTICLES = 150;

export interface StageItem {
  slug: string;
  color: THREE.Color;
  anchor: THREE.Group;
  model: HoloModel;
  glow: THREE.Sprite;
  marker: THREE.Mesh;
  markerMat: THREE.MeshBasicMaterial;
}

export interface Stage {
  root: THREE.Group;
  items: StageItem[];
  update: (progress: number, t: number, dt: number, reduced: boolean) => void;
  dispose: () => void;
}

/** Where field `i` sits for a ring position: its angle's sine and cosine (cos 1 = in front). */
export function slot(i: number, progress: number, n: number) {
  let rel = (((i - progress) % n) + n) % n;
  if (rel > n / 2) rel -= n;
  const theta = (rel * Math.PI * 2) / n;
  return { s: Math.sin(theta), c: Math.cos(theta) };
}

/** A repeatable pseudo-random number in [0, 1) for point `i`, stream `k`. */
const hash = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export function buildStage(slugs: string[]): Stage {
  const root = new THREE.Group();
  const shared: SharedUniforms = { uTime: { value: 0 }, uMotion: { value: 1 } };
  const tint = new THREE.Color('#6FE7FF');
  const glowTex = glowTexture();
  const n = slugs.length;

  // ---- Lights (only the projector's metal uses them; the hologram makes its own light) ----
  root.add(new THREE.AmbientLight('#6d86a8', 0.55));
  const key = new THREE.DirectionalLight('#dfe9ff', 1.1);
  key.position.set(2.5, 4, 5);
  root.add(key);
  const beamLight = new THREE.PointLight(tint, 7, 5, 1.6);
  beamLight.position.set(0, 0.6, RING_RADIUS + 0.2);
  root.add(beamLight);

  // ---- Stars far behind, for depth ----
  const starCount = 260;
  const starGeo = pointsGeometry(
    starCount,
    (i) => 0.6 + ((i * 37) % 10) / 9,
    (i) => 0.25 + ((i * 53) % 10) / 20,
  );
  const starPos = starGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < starCount; i++) {
    const a = (i * 2.399963) % (Math.PI * 2);
    const y = ((i * 0.618034) % 1) * 7 - 1.5;
    const r = 9 + ((i * 7) % 5);
    starPos.setXYZ(i, Math.cos(a) * r, y, -Math.abs(Math.sin(a) * r) - 3);
  }
  const stars = new THREE.Points(starGeo, pointsMaterial(new THREE.Color('#9fc4ff'), 70));
  root.add(stars);

  // ---- Floor grid and the orbit ----
  const floorRadius = 5.2;
  const floorGeo = new THREE.CircleGeometry(floorRadius, 96);
  const floorMat = floorMaterial(tint, shared, floorRadius);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);

  const orbitMat = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const orbit = new THREE.Mesh(new THREE.RingGeometry(RING_RADIUS - 0.012, RING_RADIUS + 0.012, 160), orbitMat);
  orbit.rotation.x = -Math.PI / 2;
  orbit.position.y = 0.01;
  root.add(orbit);
  // A dashed outer track that turns with the ring.
  const dashes: number[] = [];
  const dashCount = 60;
  for (let i = 0; i < dashCount; i++) {
    const a = (i / dashCount) * Math.PI * 2;
    const b = a + (Math.PI * 2) / dashCount / 2.6;
    const r = RING_RADIUS + 0.28;
    dashes.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(b) * r, 0, Math.sin(b) * r);
  }
  const dashGeo = new THREE.BufferGeometry();
  dashGeo.setAttribute('position', new THREE.Float32BufferAttribute(dashes, 3));
  const dashMat = lineMaterial(tint, 0.45);
  const dashRing = new THREE.LineSegments(dashGeo, dashMat);
  dashRing.position.y = 0.012;
  root.add(dashRing);

  // ---- The projector under the front slot: a machined metal base and its emitter ----
  const projector = new THREE.Group();
  projector.position.set(0, 0, RING_RADIUS);
  const metal = new THREE.MeshStandardMaterial({ color: '#1b2533', metalness: 0.92, roughness: 0.32 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 0.14, 64), metal);
  base.position.y = 0.07;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.05, 64), new THREE.MeshStandardMaterial({ color: '#0d141d', metalness: 0.8, roughness: 0.45 }));
  collar.position.y = 0.165;
  const emitterMat = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const emitter = new THREE.Mesh(new THREE.CircleGeometry(0.34, 48), emitterMat);
  emitter.rotation.x = -Math.PI / 2;
  emitter.position.y = 0.192;
  const ringMatA = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ringA = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.44, 64), ringMatA);
  ringA.rotation.x = -Math.PI / 2;
  ringA.position.y = 0.193;
  const ringB = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.64, 64), ringMatA);
  ringB.rotation.x = -Math.PI / 2;
  ringB.position.y = 0.142;
  const padGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: tint, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  padGlow.scale.set(1.9, 0.75, 1);
  padGlow.position.y = 0.2;
  projector.add(base, collar, emitter, ringA, ringB, padGlow);

  const beamMat = beamMaterial(tint, shared);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.36, BEAM_H, 64, 1, true), beamMat);
  beam.position.y = 0.2 + BEAM_H / 2;
  projector.add(beam);

  // Particles rising through the beam.
  const seeds = Array.from({ length: PARTICLES }, (_, i) => ({ a: hash(i, 1) * Math.PI * 2, r: Math.sqrt(hash(i, 2)) * 0.95, h: hash(i, 3), speed: 0.18 + hash(i, 4) * 0.3 }));
  const particleGeo = pointsGeometry(
    PARTICLES,
    (i) => 0.5 + hash(i, 5) * 0.9,
    (i) => 0.35 + hash(i, 6) * 0.6,
  );
  const particlePos = particleGeo.attributes.position as THREE.BufferAttribute;
  const particleMat = pointsMaterial(tint.clone(), 80);
  const particles = new THREE.Points(particleGeo, particleMat);
  particles.position.y = 0.2;
  projector.add(particles);
  root.add(projector);

  // ---- The field models ----
  const markerGeo = new THREE.RingGeometry(0.26, 0.3, 48);
  const items: StageItem[] = slugs.map((slug) => {
    const color = tintOf(slug);
    const anchor = new THREE.Group();
    const model = buildModel(slug, color, shared);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(2.3, 2.3, 1);
    anchor.add(glow, model.group);
    const markerMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.015;
    root.add(anchor, marker);
    return { slug, color, anchor, model, glow, marker, markerMat };
  });

  const mixed = new THREE.Color();
  const white = new THREE.Color('#ffffff');
  const padGlowMat = padGlow.material as THREE.SpriteMaterial;

  return {
    root,
    items,
    update: (progress, t, dt, reduced) => {
      shared.uTime.value = t;
      shared.uMotion.value = reduced ? 0 : 1;
      const motion = reduced ? 0.25 : 1;

      // Place the models; blend the projector's colour from the fields nearest the front.
      let weight = 0;
      mixed.setRGB(0, 0, 0);
      items.forEach((item, i) => {
        const { s, c } = slot(i, progress, n);
        const front = Math.pow(Math.max(0, c), 3);
        const depth = (c + 1) / 2;
        const x = s * RING_RADIUS;
        const z = c * RING_RADIUS;
        const bob = Math.sin(t * motion * 1.3 + i * 1.7) * 0.05;
        item.anchor.position.set(x, ITEM_Y + bob + front * 0.12, z);
        const scale = 0.62 + 0.3 * front;
        item.anchor.scale.setScalar(scale);
        const opacity = 0.22 + 0.78 * Math.pow(depth, 1.6);
        item.model.setOpacity(opacity);
        (item.glow.material as THREE.SpriteMaterial).opacity = 0.12 + 0.55 * front;
        item.marker.position.set(x, 0.015, z);
        item.markerMat.opacity = 0.18 + 0.5 * depth * (1 - front);
        item.model.update(t, dt, motion);
        const w = Math.pow(Math.max(0, c), 8) + 1e-4;
        mixed.r += item.color.r * w;
        mixed.g += item.color.g * w;
        mixed.b += item.color.b * w;
        weight += w;
      });
      tint.setRGB(mixed.r / weight, mixed.g / weight, mixed.b / weight);
      particleMat.uniforms.uColor!.value.copy(tint).lerp(white, 0.2);
      beamLight.color.copy(tint);
      // Basic materials keep their own copy of a colour, so they follow the tint by hand.
      orbitMat.color.copy(tint);
      dashMat.color.copy(tint);
      emitterMat.color.copy(tint).lerp(white, 0.35);
      ringMatA.color.copy(tint);
      padGlowMat.color.copy(tint);

      // The projector hums; the dashed track and the stars turn with the ring.
      dashRing.rotation.y = -progress * ((Math.PI * 2) / n) + t * motion * 0.05;
      stars.rotation.y = -progress * 0.06 + t * motion * 0.004;
      ringA.rotation.z = t * motion * 0.6;
      emitterMat.opacity = 0.75 + 0.2 * Math.sin(t * motion * 3.1);

      for (let i = 0; i < PARTICLES; i++) {
        const p = seeds[i]!;
        const h = (p.h + t * motion * p.speed * 0.35) % 1;
        const spread = 0.36 + (0.95 - 0.36) * h;
        const a = p.a + h * 1.6;
        particlePos.setXYZ(i, Math.cos(a) * p.r * spread, h * BEAM_H, Math.sin(a) * p.r * spread);
      }
      particlePos.needsUpdate = true;
    },
    dispose: () => {
      disposeTree(root);
      glowTex.dispose();
    },
  };
}
