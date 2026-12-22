import * as THREE from 'three';
import { Kit, contact, paint, panel, FLAT, type Place } from '../kit.ts';

export const TABLE_R = 1.3;
export const SEAT_R = 1.8;

export interface BuiltRoom {
  tableHeight: number;
  seatHeight: number;
  /** People sit cross-legged instead of on chairs. */
  floor: boolean;
  background: string;
  /** Where people come in, then any point they must walk round. */
  door: [number, number][];
  /** Light falling on the table; the only one that casts shadows. */
  key: { color: string; power: number; from: [number, number, number] };
  sky: [string, string, number];
  exposure?: number;
  tick?: (t: number, dt: number) => void;
}
export type BuildRoom = (scene: THREE.Group) => BuiltRoom;

/** Chair 0 is nearest the viewer; the rest go clockwise. */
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
export function shadows(g: THREE.Group) { contact(g, 5.6, 5.6, [0, 0.022, 0], 0.55); }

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
  return panel(g, w, h, paint(Math.round(512 * Math.min(1, w / h)), Math.round(512 * Math.min(1, h / w)), draw), { p, r }, { lit: false, round });
}
export const gradient = (c: CanvasRenderingContext2D, h: number, stops: [number, string][]) => {
  const g = c.createLinearGradient(0, 0, 0, h); stops.forEach(([at, col]) => g.addColorStop(at, col)); return g;
};
