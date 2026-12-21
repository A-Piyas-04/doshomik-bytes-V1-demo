import * as THREE from 'three';
import { holoMaterial, lineMaterial, pointsGeometry, pointsMaterial, type SharedUniforms } from './materials';

/**
 * The five hologram models, one per field, each built from scratch in three.js and about 1.3 units
 * tall, centred on its origin. Every model is a rim-lit surface (`holoMaterial`) with drawn edges
 * (`lineMaterial`) and its own small motion. `setOpacity` dims the whole model as it turns away.
 */
export interface HoloModel {
  group: THREE.Group;
  update: (t: number, dt: number, motion: number) => void;
  setOpacity: (o: number) => void;
}

interface Kit {
  surface: THREE.ShaderMaterial;
  line: THREE.LineBasicMaterial;
  faint: THREE.LineBasicMaterial;
  points: THREE.ShaderMaterial;
}

function kit(color: THREE.Color, shared: SharedUniforms, seed: number): Kit {
  return {
    surface: holoMaterial(color, shared, seed),
    line: lineMaterial(color, 0.75),
    faint: lineMaterial(color, 0.28),
    points: pointsMaterial(color.clone().lerp(new THREE.Color('#ffffff'), 0.35), 90),
  };
}

function opacitySetter(k: Kit) {
  return (o: number) => {
    k.surface.uniforms.uOpacity!.value = o;
    k.line.opacity = 0.75 * o;
    k.faint.opacity = 0.28 * o;
    k.points.uniforms.uOpacity!.value = o;
  };
}

/** Line segments from a flat list of [x, y, z] pairs. */
function segments(points: number[], material: THREE.Material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(g, material);
}

function edges(geometry: THREE.BufferGeometry, material: THREE.Material, threshold = 25) {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geometry, threshold), material);
}

/** Latitude and longitude lines of a sphere: a globe's wireframe without the triangles. */
function globeLines(r: number, lats: number, lons: number) {
  const pts: number[] = [];
  const seg = 48;
  for (let i = 1; i < lats; i++) {
    const phi = (i / lats) * Math.PI;
    const y = Math.cos(phi) * r;
    const rr = Math.sin(phi) * r;
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const b = ((j + 1) / seg) * Math.PI * 2;
      pts.push(Math.cos(a) * rr, y, Math.sin(a) * rr, Math.cos(b) * rr, y, Math.sin(b) * rr);
    }
  }
  for (let j = 0; j < lons; j++) {
    const a = (j / lons) * Math.PI * 2;
    for (let i = 0; i < seg; i++) {
      const p = (i / seg) * Math.PI;
      const q = ((i + 1) / seg) * Math.PI;
      pts.push(Math.cos(a) * Math.sin(p) * r, Math.cos(p) * r, Math.sin(a) * Math.sin(p) * r, Math.cos(a) * Math.sin(q) * r, Math.cos(q) * r, Math.sin(a) * Math.sin(q) * r);
    }
  }
  return pts;
}

// ---------- ML fundamentals: a loss landscape, and gradient descent rolling down it ----------

function mlFundamentals(color: THREE.Color, shared: SharedUniforms): HoloModel {
  const k = kit(color, shared, 1);
  const group = new THREE.Group();
  const size = 1.25;
  const n = 20;
  const height = (x: number, z: number) => 0.62 * ((x * x + z * z) / 0.39) * 0.5 + 0.045 * Math.sin(6 * x) * Math.cos(5 * z);

  const plane = new THREE.PlaneGeometry(size, size, n, n);
  plane.rotateX(-Math.PI / 2);
  const pos = plane.attributes.position!;
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  plane.computeVertexNormals();
  const surface = new THREE.Mesh(plane, k.surface);

  // The grid drawn on the surface, row by row and column by column (no triangle diagonals).
  const grid: number[] = [];
  const step = size / n;
  for (let i = 0; i <= n; i += 2) {
    for (let j = 0; j < n; j++) {
      const a = -size / 2 + i * step;
      const b0 = -size / 2 + j * step;
      const b1 = b0 + step;
      grid.push(a, height(a, b0), b0, a, height(a, b1), b1);
      grid.push(b0, height(b0, a), a, b1, height(b1, a), a);
    }
  }
  const lines = segments(grid, k.line);

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), k.surface);
  const trailCount = 24;
  const trail = new THREE.Points(
    pointsGeometry(trailCount, (i) => 1.6 * (1 - i / trailCount), (i) => 1 - i / trailCount),
    k.points,
  );

  const landscape = new THREE.Group();
  landscape.add(surface, lines, ball, trail);
  landscape.position.y = -0.36;
  landscape.rotation.x = 0.32;
  group.add(landscape);

  const path = (t: number) => {
    // A descent that spirals in to the minimum, then starts again from the rim.
    const phase = (t * 0.16) % 1;
    const r = 0.55 * Math.pow(1 - phase, 1.4) + 0.02;
    const a = t * 1.1;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    return new THREE.Vector3(x, height(x, z) + 0.075, z);
  };
  const trailPos = trail.geometry.attributes.position as THREE.BufferAttribute;

  return {
    group,
    setOpacity: opacitySetter(k),
    update: (t, _dt, motion) => {
      const tt = t * motion;
      ball.position.copy(path(tt));
      for (let i = 0; i < trailCount; i++) {
        const p = path(tt - i * 0.045);
        trailPos.setXYZ(i, p.x, p.y, p.z);
      }
      trailPos.needsUpdate = true;
      landscape.rotation.y = tt * 0.25;
    },
  };
}

// ---------- Deep learning: a 3D neural network with signals flowing through it ----------

function deepLearning(color: THREE.Color, shared: SharedUniforms): HoloModel {
  const k = kit(color, shared, 2);
  const group = new THREE.Group();
  const layers = [3, 5, 5, 3];
  const nodeGeo = new THREE.IcosahedronGeometry(0.068, 1);
  const nodes: THREE.Vector3[][] = layers.map((count, li) => {
    const x = -0.72 + (li * 1.44) / (layers.length - 1);
    const r = count === 3 ? 0.3 : 0.46;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + li * 0.4;
      return new THREE.Vector3(x, Math.cos(a) * r, Math.sin(a) * r);
    });
  });
  const net = new THREE.Group();
  for (const layer of nodes)
    for (const p of layer) {
      const m = new THREE.Mesh(nodeGeo, k.surface);
      m.position.copy(p);
      net.add(m);
    }
  const links: [THREE.Vector3, THREE.Vector3][] = [];
  const pts: number[] = [];
  for (let li = 0; li < nodes.length - 1; li++)
    for (const a of nodes[li]!)
      for (const b of nodes[li + 1]!) {
        links.push([a, b]);
        pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
  net.add(segments(pts, k.faint));

  // Signals: points travelling along the links, a few at a time.
  const count = 14;
  const signals = new THREE.Points(
    pointsGeometry(count, () => 2.2, () => 1),
    k.points,
  );
  const sigPos = signals.geometry.attributes.position as THREE.BufferAttribute;
  const route = Array.from({ length: count }, (_, i) => ({ link: (i * 7) % links.length, offset: i / count }));
  net.add(signals);
  group.add(net);

  return {
    group,
    setOpacity: opacitySetter(k),
    update: (t, _dt, motion) => {
      const tt = t * motion;
      net.rotation.y = tt * 0.35;
      net.rotation.x = Math.sin(tt * 0.3) * 0.12;
      for (let i = 0; i < count; i++) {
        const r = route[i]!;
        const progress = (tt * 0.55 + r.offset) % 1;
        const lap = Math.floor(tt * 0.55 + r.offset);
        const [a, b] = links[(r.link + lap * 5) % links.length]!;
        sigPos.setXYZ(i, a.x + (b.x - a.x) * progress, a.y + (b.y - a.y) * progress, a.z + (b.z - a.z) * progress);
      }
      sigPos.needsUpdate = true;
    },
  };
}

// ---------- Computer vision: an eye, its iris and pupil, gyro rings, and a scanning ring ----------

function computerVision(color: THREE.Color, shared: SharedUniforms): HoloModel {
  const k = kit(color, shared, 3);
  const group = new THREE.Group();
  const eye = new THREE.Group();
  const r = 0.46;
  eye.add(new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), k.surface));
  eye.add(segments(globeLines(r * 1.01, 7, 12), k.faint));
  const iris = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 16, 56), k.surface);
  iris.position.z = r * 0.9;
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.1, 36), k.surface);
  pupil.position.z = r * 0.97;
  const pupilRing = edges(new THREE.CircleGeometry(0.13, 36), k.line, 1);
  pupilRing.position.z = r * 0.975;
  eye.add(iris, pupil, pupilRing);

  const gyroA = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.006, 8, 120), k.surface);
  const gyroB = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.005, 8, 120), k.surface);
  const scan = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 96), k.surface);
  scan.rotation.x = Math.PI / 2;
  group.add(eye, gyroA, gyroB, scan);

  return {
    group,
    setOpacity: opacitySetter(k),
    update: (t, _dt, motion) => {
      const tt = t * motion;
      // The eye looks around, but keeps facing the viewer.
      eye.rotation.y = Math.sin(tt * 0.7) * 0.45;
      eye.rotation.x = Math.sin(tt * 0.45) * 0.18;
      gyroA.rotation.set(tt * 0.6, tt * 0.35, 0);
      gyroB.rotation.set(-tt * 0.4, 0, tt * 0.5);
      const y = Math.sin(tt * 1.3) * r * 0.92;
      const rr = Math.sqrt(Math.max(0.0001, r * r - y * y)) * 1.04;
      scan.position.y = y;
      scan.scale.set(rr, rr, rr);
    },
  };
}

// ---------- Transformers: stacked layers with attention arcs between tokens ----------

function transformers(color: THREE.Color, shared: SharedUniforms): HoloModel {
  const k = kit(color, shared, 4);
  const group = new THREE.Group();
  const stack = new THREE.Group();
  const slab = new THREE.BoxGeometry(1.12, 0.06, 0.6);
  const levels = [-0.46, -0.18, 0.1, 0.38];
  for (const y of levels) {
    const m = new THREE.Mesh(slab, k.surface);
    m.position.y = y;
    const e = edges(slab, k.line);
    e.position.y = y;
    stack.add(m, e);
  }
  // Tokens on the top layer, and attention arcs between them.
  const tokenGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  const tokens = Array.from({ length: 5 }, (_, i) => new THREE.Vector3(-0.44 + i * 0.22, 0.48, 0));
  for (const p of tokens) {
    const m = new THREE.Mesh(tokenGeo, k.surface);
    m.position.copy(p);
    const outline = edges(tokenGeo, k.line);
    outline.position.copy(p);
    stack.add(m, outline);
  }
  const arcs: number[] = [];
  const pairs = [
    [0, 2],
    [1, 4],
    [0, 4],
    [2, 3],
    [1, 3],
    [3, 4],
  ];
  for (const [a, b] of pairs) {
    const from = tokens[a!]!;
    const to = tokens[b!]!;
    const lift = 0.16 + Math.abs(b! - a!) * 0.09;
    const curve = new THREE.QuadraticBezierCurve3(from.clone().setY(0.53), new THREE.Vector3((from.x + to.x) / 2, 0.53 + lift * 2, 0), to.clone().setY(0.53));
    const ps = curve.getPoints(24);
    for (let i = 0; i < ps.length - 1; i++) arcs.push(ps[i]!.x, ps[i]!.y, ps[i]!.z, ps[i + 1]!.x, ps[i + 1]!.y, ps[i + 1]!.z);
  }
  const arcLines = segments(arcs, k.line);
  stack.add(arcLines);

  // Data rising through the stack.
  const count = 16;
  const flow = new THREE.Points(
    pointsGeometry(count, () => 1.8, () => 1),
    k.points,
  );
  const flowPos = flow.geometry.attributes.position as THREE.BufferAttribute;
  stack.add(flow);
  stack.position.y = -0.04;
  group.add(stack);

  return {
    group,
    setOpacity: opacitySetter(k),
    update: (t, _dt, motion) => {
      const tt = t * motion;
      stack.rotation.y = -0.55 + Math.sin(tt * 0.4) * 0.5;
      for (let i = 0; i < count; i++) {
        const col = i % 5;
        const p = (tt * 0.4 + i * 0.37) % 1;
        flowPos.setXYZ(i, -0.44 + col * 0.22, -0.5 + p * 0.96, ((i * 0.13) % 0.4) - 0.2);
      }
      flowPos.needsUpdate = true;
    },
  };
}

// ---------- LLMs: a double helix of tokens, written one after another ----------

function llms(color: THREE.Color, shared: SharedUniforms): HoloModel {
  const k = kit(color, shared, 5);
  const group = new THREE.Group();
  const helix = new THREE.Group();
  const perStrand = 22;
  const total = perStrand * 2;
  const cube = new THREE.BoxGeometry(0.075, 0.075, 0.075);
  const tokens = new THREE.InstancedMesh(cube, k.surface, total);
  const base: THREE.Vector3[] = [];
  const rungs: number[] = [];
  const height = 1.24;
  for (let i = 0; i < perStrand; i++) {
    const y = -height / 2 + (i / (perStrand - 1)) * height;
    const a = i * 0.52;
    const p = new THREE.Vector3(Math.cos(a) * 0.34, y, Math.sin(a) * 0.34);
    const q = new THREE.Vector3(Math.cos(a + Math.PI) * 0.34, y, Math.sin(a + Math.PI) * 0.34);
    base.push(p, q);
    if (i % 2 === 0) rungs.push(p.x, p.y, p.z, q.x, q.y, q.z);
  }
  helix.add(tokens, segments(rungs, k.faint));
  // The spine.
  helix.add(segments([0, -height / 2 - 0.1, 0, 0, height / 2 + 0.1, 0], k.faint));
  group.add(helix);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const e = new THREE.Euler();

  return {
    group,
    setOpacity: opacitySetter(k),
    update: (t, _dt, motion) => {
      const tt = t * motion;
      helix.rotation.y = tt * 0.6;
      // A wave runs up the helix: each token swells as it is "written".
      const head = (tt * 0.45) % 1;
      for (let i = 0; i < total; i++) {
        const level = Math.floor(i / 2) / (perStrand - 1);
        const d = Math.abs(level - head);
        const swell = 1 + 0.9 * Math.exp(-d * d * 180);
        e.set(tt * 0.8 + i, tt * 0.6, 0);
        q.setFromEuler(e);
        s.setScalar(swell);
        m.compose(base[i]!, q, s);
        tokens.setMatrixAt(i, m);
      }
      tokens.instanceMatrix.needsUpdate = true;
    },
  };
}

const BUILDERS: Record<string, (color: THREE.Color, shared: SharedUniforms) => HoloModel> = {
  'ml-fundamentals': mlFundamentals,
  'deep-learning': deepLearning,
  'computer-vision': computerVision,
  transformers,
  llms,
};

/** The model for a field; an unknown field gets the network. */
export function buildModel(slug: string, color: THREE.Color, shared: SharedUniforms): HoloModel {
  return (BUILDERS[slug] ?? deepLearning)(color, shared);
}
