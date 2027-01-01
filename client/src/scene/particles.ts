import * as THREE from 'three';
import { CLOCK, GLOW, rng } from './kit.ts';

type V3 = [number, number, number];
/** Small moving things are worked out by the graphics chip, so hundreds of them cost the phone next to nothing. */
const quads = (n: number, seed: number) => {
  const g = new THREE.InstancedBufferGeometry(), r = rng(seed), plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('uv', plane.attributes.uv);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, r)), 4));
  g.instanceCount = n;
  return g;
};
const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float clouds(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.15; }`;
/** Light may be brighter than white only when the picture is finished afterwards. */
const OUT = 'if (glow < 0.5) gl_FragColor.rgb /= max(1.0, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)));\n#include <colorspace_fragment>';
const shared = () => ({ time: CLOCK, glow: GLOW });

export type Drift = 'embers' | 'dust' | 'fireflies' | 'sparkle';
/** Things that float: embers over a fire, dust in the light, fireflies in the grass. */
export function drift(g: THREE.Object3D, kind: Drift, o: { n: number; p: V3; box: V3; size: number; color: string; power?: number; seed?: number }) {
  const move = {
    embers: 'float a = fract(t * (0.16 + seed.x * 0.16) + seed.y); vec3 at = vec3((seed.z - 0.5) * box.x * 0.35, a * box.y * (0.55 + seed.w * 0.45), (seed.x * 7.0 - floor(seed.x * 7.0) - 0.5) * box.z * 0.35); at.x += sin(a * 6.0 + seed.w * 20.0) * a * box.x * 0.3; at.z += cos(a * 5.0 + seed.z * 20.0) * a * box.z * 0.3; fade = (1.0 - a) * smoothstep(0.0, 0.06, a); s = size * (0.5 + seed.w) * (1.0 - a * 0.6); heat = 1.0 - a;',
    dust: 'vec3 at = (seed.xyz - 0.5) * box + vec3(sin(t * 0.13 + seed.w * 20.0) * 0.5, sin(t * 0.19 + seed.x * 30.0) * 0.28, cos(t * 0.11 + seed.y * 20.0) * 0.5); fade = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (0.5 + seed.y) + seed.z * 30.0), 3.0); s = size * (0.5 + seed.w);',
    fireflies: 'vec3 at = (seed.xyz - 0.5) * box + vec3(sin(t * (0.3 + seed.w * 0.3) + seed.x * 30.0) * 0.9, sin(t * 0.5 + seed.y * 30.0) * 0.35, cos(t * (0.25 + seed.z * 0.3) + seed.w * 30.0) * 0.9); fade = smoothstep(0.35, 1.0, sin(t * (0.7 + seed.x * 0.8) + seed.y * 30.0)); s = size * (0.8 + seed.z * 0.5);',
    sparkle: 'vec3 at = (seed.xyz - 0.5) * box; fade = pow(max(0.0, sin(t * (0.4 + seed.x) + seed.y * 30.0)), 12.0); s = size * (0.6 + seed.w);',
  }[kind];
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared(), box: { value: new THREE.Vector3(...o.box) }, size: { value: o.size }, color: { value: new THREE.Color(o.color).multiplyScalar(o.power ?? 1) } },
    vertexShader: `attribute vec4 seed; uniform float time, size; uniform vec3 box; varying vec2 vUv; varying float vFade, vHeat;
      void main() { float t = time, fade = 1.0, s = size, heat = 1.0; ${move}
        vec4 v = modelViewMatrix * vec4(at, 1.0); v.xy += position.xy * s * vec2(1.0, ${kind === 'sparkle' ? '0.4' : '1.0'}); vUv = uv - 0.5; vHeat = heat; vFade = fade * smoothstep(0.5, 1.6, -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 color; uniform float glow; varying vec2 vUv; varying float vFade, vHeat;
      void main() { float d = length(vUv) * 2.0, a = (smoothstep(1.0, 0.0, d) * 0.5 + smoothstep(0.45, 0.15, d)) * vFade; gl_FragColor = vec4(color * mix(vec3(1.0, 0.25, 0.08), vec3(1.0), vHeat), a); ${OUT} }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const m = new THREE.Mesh(quads(o.n, o.seed ?? 11), material); m.position.set(...o.p); m.frustumCulled = false; g.add(m);
  return m;
}

/** Falling snow, rain or petals inside a box. */
export function falling(g: THREE.Object3D, o: { n: number; box: V3; p: V3; color: string; size: [number, number]; speed: number; sway?: number; opacity?: number; tilt?: number; shape?: 'flake' | 'petal' | 'rain' }) {
  const shape = o.shape ?? (o.size[1] > 0.2 ? 'rain' : o.size[0] === o.size[1] ? 'flake' : 'petal'), petal = shape === 'petal';
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared(), box: { value: new THREE.Vector3(...o.box) }, size: { value: new THREE.Vector2(...o.size).multiplyScalar(petal ? 1.35 : shape === 'flake' ? 1.7 : 1) }, color: { value: new THREE.Color(o.color) }, opacity: { value: o.opacity ?? 0.9 } },
    vertexShader: `attribute vec4 seed; uniform float time; uniform vec2 size; uniform vec3 box; varying vec2 vUv; varying float vFade, vLit;
      void main() {
        float fall = fract(seed.y + time * ${o.speed.toFixed(3)} * (0.7 + seed.w * 0.6) / box.y), sway = ${(o.sway ?? 0).toFixed(3)} * sin(time * (0.7 + seed.w) + seed.x * 9.0);
        vec3 at = vec3((seed.x - 0.5) * box.x + sway, (0.5 - fall) * box.y, (seed.z - 0.5) * box.z + sway * 0.4); vUv = uv - 0.5; vLit = 1.0;
        ${petal ? `// it tumbles, and is a little curled
          vec3 q = vec3(position.xy * size * (0.7 + seed.w * 0.6), 0.0); q.z = (vUv.x * vUv.x - 0.1) * size.x * 1.4;
          float a = time * (0.6 + seed.w) + seed.x * 20.0, b = time * (0.4 + seed.z * 0.9) + seed.y * 20.0; mat2 A = mat2(cos(a), sin(a), -sin(a), cos(a)), B = mat2(cos(b), sin(b), -sin(b), cos(b)); q.yz = A * q.yz; q.xz = B * q.xz; vLit = 0.82 + 0.28 * abs(cos(a) * cos(b));
          vec4 v = modelViewMatrix * vec4(at + q, 1.0);`
        : `vec4 v = modelViewMatrix * vec4(at, 1.0); vec2 q = position.xy * size * (0.6 + seed.w * 0.8); v.xy += ${shape === 'rain' ? `vec2(q.x + q.y * ${(o.tilt ?? 0).toFixed(3)}, q.y)` : 'q'};`}
        vFade = smoothstep(1.2, 3.4, -v.z) * smoothstep(0.0, 0.06, fall) * smoothstep(1.0, 0.94, fall); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform vec3 color; uniform float opacity, glow; varying vec2 vUv; varying float vFade, vLit;
      void main() { float a; vec3 c = color * vLit;
        ${shape === 'rain' ? 'a = smoothstep(0.5, 0.0, abs(vUv.x)) * smoothstep(-0.5, 0.35, -vUv.y) * smoothstep(0.5, 0.42, abs(vUv.y));'
        : petal ? 'vec2 p = vec2(vUv.x * 2.0, vUv.y * 2.0); float notch = smoothstep(0.0, 0.16, length(p - vec2(0.0, 1.0)) - 0.12), wide = 0.92 * sqrt(max(0.0, 1.0 - pow(abs(p.y - 0.12) / 1.05, 2.4))) * (0.72 + 0.28 * smoothstep(-1.0, 0.4, p.y)); a = smoothstep(0.0, 0.16, wide - abs(p.x)) * notch; c *= mix(vec3(1.0, 0.8, 0.86), vec3(1.04), smoothstep(-1.0, 0.3, p.y));'
        : 'a = smoothstep(0.5, 0.08, length(vUv));'}
        gl_FragColor = vec4(c, a * opacity * vFade); if (gl_FragColor.a < 0.01) discard; ${OUT} }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(quads(o.n, 21), material); m.position.set(...o.p); m.frustumCulled = false; g.add(m);
  return (_t?: number) => {}; // moves by itself
}

/** Soap bubbles: clear in the middle, all colours at the edge. */
export function bubbles(g: THREE.Object3D, o: { n: number; p: V3; box: V3; size: number }) {
  const m = new THREE.Mesh(quads(o.n, 51), new THREE.ShaderMaterial({
    uniforms: { ...shared(), box: { value: new THREE.Vector3(...o.box) }, size: { value: o.size } },
    vertexShader: `attribute vec4 seed; uniform float time, size; uniform vec3 box; varying vec2 vUv; varying float vFade, vSeed;
      void main() { float a = fract(seed.y + time * (0.02 + seed.w * 0.025)); vec3 at = vec3((seed.x - 0.5) * box.x + sin(time * 0.4 + seed.z * 20.0) * 0.5, (a - 0.5) * box.y, (seed.z - 0.5) * box.z + cos(time * 0.33 + seed.x * 20.0) * 0.5);
        vec4 v = modelViewMatrix * vec4(at, 1.0); float w = 1.0 + 0.05 * sin(time * 3.0 + seed.x * 30.0); v.xy += position.xy * vec2(w, 2.0 - w) * size * (0.35 + seed.w * 0.75); vUv = uv * 2.0 - 1.0; vSeed = seed.x; vFade = smoothstep(2.0, 4.0, -v.z) * smoothstep(0.0, 0.05, a) * smoothstep(1.0, 0.985, a); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float time, glow; varying vec2 vUv; varying float vFade, vSeed; ${NOISE}
      void main() { float d = length(vUv); if (d > 1.0) discard; float rim = pow(d, 4.0), skin = noise(vUv * 1.6 + vec2(vSeed * 30.0, time * 0.15)) * 4.0 + d * 5.0;
        vec3 c = 0.62 + 0.38 * cos(skin + vec3(0.0, 2.1, 4.2)); float shine = smoothstep(0.2, 0.06, length(vUv - vec2(-0.42, 0.46))) + smoothstep(0.12, 0.02, length(vUv - vec2(0.4, -0.5))) * 0.6;
        gl_FragColor = vec4(c * (0.9 + rim * 0.5) + shine * 1.6, clamp(rim * 0.72 + 0.06 + shine, 0.0, 1.0) * smoothstep(1.0, 0.96, d) * vFade); ${OUT} }`,
    transparent: true, depthWrite: false, toneMapped: false,
  })); m.position.set(...o.p); m.frustumCulled = false; g.add(m); return m;
}

/** Rings where raindrops land. */
export function splashes(g: THREE.Object3D, n: number, p: V3, box: [number, number]) {
  const m = new THREE.Mesh(quads(n, 31), new THREE.ShaderMaterial({
    uniforms: { ...shared(), box: { value: new THREE.Vector2(...box) } },
    vertexShader: 'attribute vec4 seed; uniform float time; uniform vec2 box; varying vec2 vUv; varying float vAge; void main() { float c = time * (0.8 + seed.w * 0.6) + seed.z, k = floor(c); vAge = fract(c); vec2 at = (fract(seed.xy + k * vec2(0.37, 0.71)) - 0.5) * box; vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(at.x + position.x * 0.34, 0.0, at.y + position.y * 0.34, 1.0); }',
    fragmentShader: 'varying vec2 vUv; varying float vAge; void main() { float d = length(vUv) * 2.0, r = sqrt(vAge) * 0.92; gl_FragColor = vec4(vec3(0.86, 0.93, 1.0), smoothstep(0.1, 0.0, abs(d - r)) * (1.0 - vAge) * 0.5);\n#include <colorspace_fragment>\n }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  })); m.position.set(...p); m.frustumCulled = false; g.add(m); return m;
}

/** Fire, from a candle to a bonfire. Each flame stands at `p` and always turns to whoever looks. */
export function fires(list: { p: THREE.Vector3; h: number; w: number }[]) {
  const g = quads(list.length, 41), at = new Float32Array(list.length * 4), wide = new Float32Array(list.length);
  list.forEach(({ p, h, w }, i) => { at.set([p.x, p.y, p.z, h], i * 4); wide[i] = w; });
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('wide', new THREE.InstancedBufferAttribute(wide, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared(),
    vertexShader: `attribute vec4 seed, at; attribute float wide; varying vec2 vUv; varying vec3 vSeed;
      void main() { vec4 v = modelViewMatrix * vec4(at.xyz, 1.0); vec3 up = normalize(mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0)); up = normalize(up + vec3(0.0, 0.5, 0.0)); vec3 side = normalize(cross(up, vec3(0.0, 0.0, 1.0)));
        v.xyz += side * position.x * wide * 2.0 + up * (position.y + 0.5) * at.w * 1.35; vUv = vec2(position.x * 2.0, position.y + 0.5); vSeed = vec3(seed.xy * 40.0, at.w); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float time, glow; varying vec2 vUv; varying vec3 vSeed; ${NOISE}
      void main() {
        float big = smoothstep(0.12, 0.5, vSeed.z), y = vUv.y, t = time * mix(1.3, 1.9, big) + vSeed.x;
        float lick = clouds(vec2(vUv.x * mix(0.8, 1.7, big) + vSeed.y, y * mix(0.9, 1.9, big) - t)) - 0.5, bend = (noise(vec2(t * 0.9, vSeed.y)) - 0.5) * y * y * mix(0.45, 0.8, big);
        float x = vUv.x - bend + lick * y * mix(0.25, 0.95, big);
        float body = pow(max(0.0, sin(min(1.0, pow(y / mix(0.94, 0.9 + lick * 0.5, big), 0.62)) * 3.14159)), 0.8) * (1.0 - y * 0.35);
        float d = body * 0.74 - abs(x) + lick * 0.35 * big * (0.3 + y), a = smoothstep(0.0, mix(0.2, 0.3, big), d); if (a < 0.01) discard;
        float hot = clamp(d * 1.9 + (0.45 - y) * 0.75, 0.0, 1.0);
        vec3 c = mix(vec3(1.5, 0.16, 0.02), vec3(2.4, 0.62, 0.05), smoothstep(0.0, 0.45, hot)); c = mix(c, vec3(2.7, 1.5, 0.36), smoothstep(0.4, 0.95, hot));
        c = mix(c, vec3(0.25, 0.4, 1.4), (1.0 - big) * smoothstep(0.16, 0.0, y) * 0.7); // the blue foot of a candle flame
        gl_FragColor = vec4(c, a * mix(0.95, 0.8, y)); ${OUT} }`,
    transparent: true, depthWrite: false, toneMapped: false,
  }));
  m.frustumCulled = false; m.renderOrder = 2;
  return m;
}

/** Sunlight or moonlight slanting in through a window. `w`, `h`: the window, `reach`: which way and how far the light goes. Equally faint from every side. */
export function shafts(g: THREE.Object3D, o: { p: V3; w: number; h: number; reach: V3; color: string; power: number }) {
  const n = 9, pos: number[] = [], uv: number[] = [], [x, y, z] = o.p, [a, b, c] = o.reach;
  for (let i = 0; i < n; i++) { const v = y + (i / (n - 1) - 0.5) * o.h, L = [x - o.w / 2, v, z], R = [x + o.w / 2, v, z], L2 = [L[0] + a, v + b, z + c], R2 = [R[0] + a, v + b, z + c]; pos.push(...L, ...R, ...R2, ...L, ...R2, ...L2); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { ...shared(), color: { value: new THREE.Color(o.color).multiplyScalar(o.power / n) }, sheet: { value: new THREE.Vector3(1, 0, 0).cross(new THREE.Vector3(...o.reach)).normalize() } },
    vertexShader: 'varying vec2 vUv; varying vec3 vWay; void main() { vUv = uv; vWay = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 color, sheet; uniform float time; varying vec2 vUv; varying vec3 vWay; ${NOISE}
      void main() { float e = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x), s = 0.55 + 0.45 * noise(vec2(vUv.x * 7.0 + time * 0.03, time * 0.05)); gl_FragColor = vec4(color * e * s * smoothstep(1.0, 0.1, vUv.y) * smoothstep(0.0, 0.05, vUv.y) / max(0.3, abs(dot(normalize(vWay), sheet))), 1.0); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  m.renderOrder = 3; m.userData.side = 'mid'; g.add(m); return m;
}
