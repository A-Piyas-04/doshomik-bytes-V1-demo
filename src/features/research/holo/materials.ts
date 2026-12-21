import * as THREE from 'three';

/**
 * The hologram's light: one tint per field, brighter than the app's area colours because they are
 * light emitted on a dark stage, not ink on paper.
 */
export const HOLO_TINT: Record<string, string> = {
  'ml-fundamentals': '#3CF5B4',
  'deep-learning': '#A891FF',
  'computer-vision': '#FF6F80',
  transformers: '#FFC24F',
  llms: '#5CC6FF',
};
export const tintOf = (slug: string) => new THREE.Color(HOLO_TINT[slug] ?? '#6FE7FF');

/** Uniforms every hologram shares by reference: the clock and whether motion is allowed. */
export interface SharedUniforms {
  uTime: { value: number };
  uMotion: { value: number };
}

const holoVertex = /* glsl */ `
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  varying float vWorldY;
  void main() {
    vec4 local = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      n = mat3(instanceMatrix) * n;
    #endif
    vec4 world = modelMatrix * local;
    vWorldY = world.y;
    vec4 view = viewMatrix * world;
    vViewDir = -view.xyz;
    vNormalV = normalize(normalMatrix * n);
    gl_Position = projectionMatrix * view;
  }
`;

const holoFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;
  uniform float uMotion;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  varying float vWorldY;
  void main() {
    // Rim light: surfaces seen edge-on glow, faces seen head-on stay nearly clear.
    float rim = 1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir)));
    rim = pow(rim, 1.5);
    float t = uTime * uMotion;
    // Fine scanlines drifting upwards, and one brighter band sweeping through.
    float scan = 0.62 + 0.38 * smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(vWorldY * 70.0 - t * 3.0));
    float band = 1.0 - smoothstep(0.0, 0.07, abs(fract(vWorldY * 0.45 - t * 0.28) - 0.5));
    // A projector's flicker: small, irregular.
    float flicker = 1.0 - uMotion * 0.06 * (0.5 + 0.5 * sin(t * 41.0 + uSeed * 7.0) * sin(t * 17.0 + uSeed));
    float alpha = (0.07 + rim * 0.95) * scan * flicker + band * 0.32;
    vec3 color = uColor * (0.5 + rim * 1.35) + vec3(1.0) * (band * 0.28 + pow(rim, 5.0) * 0.4);
    gl_FragColor = vec4(color, alpha * uOpacity);
  }
`;

/** The hologram surface: rim-lit, scanlined, additive, see-through. */
export function holoMaterial(color: THREE.Color, shared: SharedUniforms, seed: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uOpacity: { value: 1 }, uSeed: { value: seed }, uTime: shared.uTime, uMotion: shared.uMotion },
    vertexShader: holoVertex,
    fragmentShader: holoFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** The hologram's drawn edges. */
export function lineMaterial(color: THREE.Color, opacity = 0.6) {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
}

const pointVertex = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;
  uniform float uScale;
  void main() {
    vAlpha = aAlpha;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.1, -view.z);
    gl_Position = projectionMatrix * view;
  }
`;

const pointFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor + vec3(0.35) * a * a, a * vAlpha * uOpacity);
  }
`;

/** Soft round points of light (particles, signals, stars). Needs `aSize` and `aAlpha` attributes. */
export function pointsMaterial(color: THREE.Color, scale: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uOpacity: { value: 1 }, uScale: { value: scale } },
    vertexShader: pointVertex,
    fragmentShader: pointFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** A points geometry with per-point size and alpha. */
export function pointsGeometry(count: number, size: (i: number) => number, alpha: (i: number) => number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => size(i)), 1));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => alpha(i)), 1));
  return g;
}

/** A radial glow, drawn into a small texture in JS (no canvas on native). */
export function glowTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
      const a = Math.pow(Math.max(0, 1 - d), 2.2);
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The light beam rising from the projector: bright at its foot, gone at its top, with faint streaks. */
export function beamMaterial(color: THREE.Color, shared: SharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uTime: shared.uTime, uMotion: shared.uMotion },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uMotion;
      varying vec2 vUv;
      void main() {
        float fade = pow(1.0 - vUv.y, 1.6);
        float streak = 0.75 + 0.25 * sin(vUv.x * 80.0 + uTime * uMotion * 1.6) * sin(vUv.x * 23.0 - uTime * uMotion * 0.9);
        float pulse = 0.9 + 0.1 * sin(uTime * uMotion * 2.2);
        gl_FragColor = vec4(uColor * 1.2, fade * streak * pulse * 0.2);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** The floor: a polar grid of light that fades into the dark, tinted by the field in front. */
export function floorMaterial(color: THREE.Color, shared: SharedUniforms, radius: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uTime: shared.uTime, uRadius: { value: radius } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uRadius;
      varying vec2 vP;
      void main() {
        float r = length(vP);
        float ang = atan(vP.y, vP.x) / 6.2831853 + 0.5;
        // Distance (in world units) to the nearest ring and to the nearest of 32 spokes.
        float toRing = (0.5 - abs(fract(r * 1.6) - 0.5)) / 1.6;
        float toSpoke = (0.5 - abs(fract(ang * 32.0) - 0.5)) * 6.2831853 * r / 32.0;
        float rings = 1.0 - smoothstep(0.004, 0.018, toRing);
        float spokes = (1.0 - smoothstep(0.003, 0.012, toSpoke)) * smoothstep(0.5, 1.2, r);
        float fade = smoothstep(uRadius, uRadius * 0.15, r);
        vec3 base = mix(vec3(0.25, 0.7, 0.9), uColor, 0.55);
        float a = (rings * 0.42 + spokes * 0.16) * fade * fade;
        gl_FragColor = vec4(base, a * 0.55);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** Free every geometry, material and texture under an object. */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const node = o as THREE.Mesh;
    node.geometry?.dispose();
    const mats = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    for (const m of mats) {
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
      m.dispose();
    }
  });
}
