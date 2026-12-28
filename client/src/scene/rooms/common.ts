import * as THREE from 'three';
import { Kit, paint, panel, textured, FLAT, type Place, type Side } from '../kit.ts';

export const TABLE_R = 1.3;
export const SEAT_R = 1.8;

export interface BuiltRoom {
  /** How far the sides lean in per metre of height, in a place under a sloping roof. */
  roof?: number;
  tableHeight: number;
  seatHeight: number;
  /** People sit cross-legged instead of on chairs. */
  floor: boolean;
  background: string;
  /** Where people come in, then any point they must walk round. */
  door: [number, number][];
  /** The main light, the only one that casts shadows: a lamp over the table, or outdoors the sun or moon. */
  key: { color: string; power: number; from: [number, number, number]; sun?: boolean };
  /** How strongly the room's own light bounces back onto things. */
  bounce?: number;
  /** Outdoors: things fade into this colour far away. */
  haze?: { color: string; from: number; to: number };
  sky: [string, string, number];
  exposure?: number;
  tick?: (t: number, dt: number) => void;
}
export type BuildRoom = (scene: THREE.Group) => BuiltRoom;

/** Chair 0 is on the open side, facing the best view; the rest go clockwise. */
export function seatSpot(i: number, r = SEAT_R): [number, number] {
  const a = (i * Math.PI) / 4;
  return [-Math.sin(a) * r, Math.cos(a) * r];
}
export function eachSeat(k: Kit, draw: (i: number) => void) {
  for (let i = 0; i < 8; i++) {
    const [x, z] = seatSpot(i);
    k.at({ p: [x, 0, z], r: [0, Math.atan2(-x, -z), 0] }, () => draw(i));
  }
}
/** Small things on the table go between people, out of the way of the chits. */
export function onTable(k: Kit, slot: number, y: number, draw: () => void, r = 1.12) {
  const a = ((slot + 0.5) * Math.PI) / 4;
  k.at({ p: [-Math.sin(a) * r, y, Math.cos(a) * r], r: [0, slot, 0] }, draw);
}
export function floor(g: THREE.Group, map: THREE.Texture, w = 30, d = 30, z = 4) {
  return panel(g, w, d, map, { p: [0, 0, z], r: FLAT });
}

export function lamp(g: THREE.Object3D, color: string, power: number, p: [number, number, number], reach = 9) {
  const l = new THREE.PointLight(color, power, reach, 1.8);
  l.position.set(...p); g.add(l);
  return l;
}
/** A soft halo of light around a lamp. */
export function halo(g: THREE.Object3D, color: string, size: number, p: [number, number, number], strength = 0.55) {
  const c = new THREE.Color(color), rgb = `${Math.round(c.r ** 0.45 * 255)},${Math.round(c.g ** 0.45 * 255)},${Math.round(c.b ** 0.45 * 255)}`;
  const map = paint(64, 64, (x) => {
    const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `rgba(${rgb},${strength})`); r.addColorStop(0.4, `rgba(${rgb},${strength * 0.3})`); r.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = r; x.fillRect(0, 0, 64, 64);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  s.position.set(...p); s.scale.setScalar(size); g.add(s);
  return s;
}

/** Falling snow, rain or petals inside a box. */
export function falling(g: THREE.Object3D, o: { n: number; box: [number, number, number]; p: [number, number, number]; color: string; size: [number, number]; speed: number; sway?: number; opacity?: number; tilt?: number }) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(...o.size), new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: o.opacity ?? 0.9, side: THREE.DoubleSide, depthWrite: false }), o.n);
  mesh.position.set(...o.p); mesh.frustumCulled = false; g.add(mesh);
  const seeds = Array.from({ length: o.n }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return (t: number) => {
    seeds.forEach(([a, b, c, d], i) => {
      const fall = (b + (t * o.speed * (0.7 + d * 0.6)) / o.box[1]) % 1;
      const s = (o.sway ?? 0) * Math.sin(t * (0.7 + d) + a * 9);
      v.set((a - 0.5) * o.box[0] + s, (0.5 - fall) * o.box[1], (c - 0.5) * o.box[2]);
      e.set(o.sway ? t * d + a * 6 : 0, o.sway ? t * c : 0, o.tilt ?? (o.sway ? a * 6 : 0));
      mesh.setMatrixAt(i, m.compose(v, q.setFromEuler(e), one));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

export function mug(k: Kit, color: string, drink = '#5a3420') {
  k.turned([[0, 0], [0.055, 0], [0.062, 0.12], [0.052, 0.12], [0.05, 0.02], [0, 0.02]], color, {}, 16);
  k.cyl(0.051, 0.051, 0.004, drink, { p: [0, 0.103, 0] }, 14);
  k.ring(0.034, 0.011, color, { p: [0.068, 0.062, 0] });
}
export function cushion(k: Kit, w: number, h: number, d: number, color: string, place: Place = {}) { k.soft(w, h, d, h * 0.48, color, place); }

export function cat(k: Kit, color: string, place: Place) {
  k.at(place, () => {
    k.ball(0.2, color, { p: [0, 0.12, 0], s: [1.45, 0.72, 1.05] });
    k.ball(0.115, color, { p: [0.23, 0.13, 0.1] });
    for (const z of [0.045, 0.155]) k.add(new THREE.ConeGeometry(0.04, 0.08, 4), color, { p: [0.23, 0.24, z] });
    k.ring(0.2, 0.034, color, { p: [-0.03, 0.05, 0.03], r: [Math.PI / 2, 0, -0.6] }, Math.PI * 1.1);
    for (const z of [0.07, 0.14]) k.ball(0.012, '#2b1c17', { p: [0.335, 0.14, z], s: [1, 0.5, 1.4] }, 6);
  });
}
/** A view through a window: sky with whatever is drawn on it. */
export function view(g: THREE.Group, w: number, h: number, p: [number, number, number], draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, r: [number, number, number] = [0, 0, 0], round = false) {
  const m = panel(g, w, h, paint(Math.round(512 * Math.min(1, w / h)), Math.round(512 * Math.min(1, h / w)), draw), { p, r }, { lit: false, round });
  // The view moves as you do, as if it were far behind the glass.
  (m.material as THREE.MeshBasicMaterial).onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRay;').replace('#include <project_vertex>', '#include <project_vertex>\nvRay = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRay;').replace('#include <map_fragment>', `
      vec2 slide = clamp(-vRay.xy / max(0.4, vRay.z) * 0.8 / vec2(${w.toFixed(2)}, ${h.toFixed(2)}), vec2(-0.6), vec2(0.6));
      diffuseColor *= texture2D(map, 0.5 + (vMapUv - 0.5) * 0.76 + slide * 0.2);`);
  };
  return m;
}
export const gradient = (c: CanvasRenderingContext2D, h: number, stops: [number, string][]) => {
  const g = c.createLinearGradient(0, 0, 0, h); stops.forEach(([at, col]) => g.addColorStop(at, col)); return g;
};

// ---- the four sides of a room ----

/** Build against a wall. Inside, x runs along the wall, z comes out into the room, and 0,0,0 is the middle of the wall at floor level. */
export function against(g: THREE.Group, k: Kit, side: 'n' | 'e' | 's' | 'w', draw: (wall: THREE.Group) => void) {
  const spot = { n: [0, -4.6, 0], s: [0, 6.2, Math.PI], w: [-6.2, 0.8, Math.PI / 2], e: [6.2, 0.8, -Math.PI / 2] }[side];
  const wall = new THREE.Group();
  wall.position.set(spot[0], 0, spot[1]); wall.rotation.y = spot[2]; wall.userData.side = side satisfies Side;
  g.add(wall);
  const before = k.side; k.side = side;
  k.at({ p: [spot[0], 0, spot[1]], r: [0, spot[2], 0] }, () => draw(wall));
  k.side = before;
}
export function ceiling(g: THREE.Group, map: THREE.Texture, y = 4.8) {
  const m = panel(g, 12.8, 11.2, map, { p: [0, y, 0.8], r: [Math.PI / 2, 0, 0] });
  m.userData.side = 'top'; m.receiveShadow = false;
  return m;
}
export function doorway(k: Kit, wood: string, frame: string, x = 0, open = 0) {
  k.at({ p: [x, 0, 0] }, () => {
    for (const s of [-1, 1]) k.soft(0.14, 2.42, 0.2, 0.03, frame, { p: [s * 0.62, 1.21, 0.08] }); k.soft(1.44, 0.16, 0.22, 0.03, frame, { p: [0, 2.44, 0.08] });
    k.at({ p: [-0.55, 0, 0.06], r: [0, -open, 0] }, () => {
      k.box(1.1, 2.34, 0.07, wood, { p: [0.55, 1.18, 0] });
      for (const [y, h] of [[1.72, 0.92], [0.62, 0.86]]) for (const dx of [0.3, 0.8]) k.soft(0.38, h, 0.035, 0.015, wood, { p: [dx, y, 0.045], vary: 0.09 });
      k.ball(0.045, '#d9a441', { p: [0.98, 1.12, 0.09] }, 10);
    });
  });
}
export function picture(wall: THREE.Object3D, k: Kit, x: number, y: number, w: number, h: number, frame: string, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, tilt = 0, z = 0.05) {
  k.soft(w + 0.1, h + 0.1, 0.05, 0.015, frame, { p: [x, y, z], r: [0, 0, tilt] });
  panel(wall, w, h, paint(Math.round(260 * Math.min(1, w / h)), Math.round(260 * Math.min(1, h / w)), draw), { p: [x, y, z + 0.03], r: [0, 0, tilt] });
}
export function sofa(k: Kit, w: number, color: string, cushions: string[], place: Place = {}) {
  k.at(place, () => {
    k.soft(w, 0.3, 0.9, 0.08, color, { p: [0, 0.27, 0.45] }); k.soft(w, 0.72, 0.26, 0.11, color, { p: [0, 0.62, 0.13] });
    for (const s of [-1, 1]) { k.soft(0.24, 0.5, 0.92, 0.1, color, { p: [s * (w / 2 - 0.05), 0.4, 0.46] }); for (const z of [0.1, 0.8]) k.cyl(0.035, 0.025, 0.13, '#3a2418', { p: [s * (w / 2 - 0.12), 0.06, z] }, 8); }
    const n = Math.max(2, Math.round((w - 0.4) / 0.75)), cw = (w - 0.4) / n;
    for (let i = 0; i < n; i++) k.soft(cw - 0.02, 0.19, 0.74, 0.08, color, { p: [-w / 2 + 0.2 + cw * (i + 0.5), 0.48, 0.52], vary: 0.05 });
    cushions.forEach((c, i) => k.soft(0.44, 0.42, 0.16, 0.075, c, { p: [-w / 2 + 0.45 + ((w - 0.9) * i) / Math.max(1, cushions.length - 1), 0.74, 0.36], r: [-0.28, 0, i % 2 ? 0.14 : -0.12] }));
  });
}
export function floorLamp(g: THREE.Object3D, k: Kit, p: [number, number, number], shade: string, metal = '#3b3230') {
  k.at({ p }, () => { k.cyl(0.17, 0.19, 0.03, metal, { p: [0, 0.015, 0] }); k.cyl(0.015, 0.015, 1.4, metal, { p: [0, 0.72, 0] }, 8); k.glow(new THREE.CylinderGeometry(0.16, 0.26, 0.3, 20, 1, true), shade, { p: [0, 1.5, 0] }); k.glow(new THREE.CylinderGeometry(0.15, 0.25, 0.28, 20), shade, { p: [0, 1.5, 0] }); });
  halo(g, shade, 1.9, [p[0], 1.5, p[2]], 0.45);
}
/** Little lights along a sagging wire. */
export function lights(g: THREE.Object3D, k: Kit, a: [number, number, number], b: [number, number, number], sag: number, n: number, colors = ['#ffe2a0', '#ffd08c', '#fff0cc'], size = 0.034, glow = 0.42) {
  const at = (f: number): [number, number, number] => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * sag, a[2] + (b[2] - a[2]) * f];
  k.line([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(at), 0.008, '#2b2430', 26);
  const out: THREE.Sprite[] = [];
  for (let i = 0; i <= n; i++) { const p = at(i / n); p[1] -= 0.03; k.bulb(size, colors[i % colors.length], p); if (glow && i % 2 === 0) out.push(halo(g, colors[i % colors.length], glow, p, 0.5)); }
  return out;
}
let soft: THREE.Texture | null = null;
/** One soft round smudge, for steam and dust. */
export const puff = () => (soft ??= paint(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }));
/** Warm steam over whatever is hot between the chairs, and dust drifting in the lamplight. */
export function air(g: THREE.Group, y: number, cups: number[], dust = '#ffe2b0', specks = 46) {
  const steam = cups.flatMap((slot) => [0, 1, 2].map((i) => {
    const a = ((slot + 0.5) * Math.PI) / 4, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), transparent: true, depthWrite: false, opacity: 0 }));
    s.userData.side = 'mid' satisfies Side; g.add(s);
    return { s, x: -Math.sin(a) * 1.12, z: Math.cos(a) * 1.12, o: i / 3 + slot * 0.13 };
  }));
  const pos = new Float32Array(specks * 3), seed = Array.from({ length: specks }, () => [Math.random() * 7 - 3.5, Math.random() * 2.6 + 0.6, Math.random() * 7 - 3.5, Math.random() * 6]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: dust, size: 0.035, map: puff(), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  motes.frustumCulled = false; motes.userData.side = 'mid' satisfies Side; g.add(motes);
  return (t: number) => {
    for (const p of steam) { const f = (t * 0.28 + p.o) % 1; p.s.position.set(p.x + Math.sin(f * 5 + p.o * 9) * 0.035, y + 0.14 + f * 0.42, p.z); p.s.scale.setScalar(0.06 + f * 0.17); p.s.material.opacity = Math.sin(f * Math.PI) * 0.34; }
    seed.forEach(([x, h, z, o], i) => { pos[i * 3] = x + Math.sin(t * 0.13 + o) * 0.5; pos[i * 3 + 1] = h + Math.sin(t * 0.19 + o * 2) * 0.28; pos[i * 3 + 2] = z + Math.cos(t * 0.11 + o) * 0.5; });
    geo.attributes.position.needsUpdate = true;
  };
}
