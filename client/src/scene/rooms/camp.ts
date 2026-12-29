import * as THREE from 'three';
import { Kit, paint, panel, rng, FLAT, type Side } from '../kit.ts';
import { air, type BuildRoom, eachSeat, gradient, halo, lamp, onTable, puff } from './common.ts';
import { plates, pot } from '../table.ts';
import { clouds, dome, tufts } from './outdoors.ts';

type V3 = [number, number, number];
const TAU = Math.PI * 2;
/** [direction from the camp (0 is north, over the lake), distance, height, width]. The first is the one the sun reaches. */
const PEAKS: [number, number, number, number][] = [
  [-0.13, 60, 9.3, 14.5], [0.17, 52, 5.2, 13], [0.46, 50, 6.8, 15], [-0.44, 51, 5.8, 14], [-0.8, 48, 7.8, 15], [0.85, 47, 7.2, 14], [1.25, 47, 9.4, 15], [1.7, 49, 7.6, 15], [2.15, 47, 9.6, 16], [2.6, 50, 8.0, 15], [3.05, 48, 9.0, 16], [-2.75, 50, 7.8, 15], [-2.3, 47, 9.4, 15], [-1.85, 49, 8.0, 15], [-1.35, 47, 9.8, 15],
];
/** The lake, just beyond the camp. */
const LAKE = { z: -21.5, x: 27, d: 13.8 };
const inLake = (x: number, z: number, more = 0) => (x / (LAKE.x + more)) ** 2 + ((z - LAKE.z) / (LAKE.d + more)) ** 2 < 1;

/** Snowy mountains all the way round, still in blue shadow. Only the highest summit has caught the sun. */
function mountains() {
  const A = 460, R = 19, r = rng(77), spot: THREE.Vector3[] = [];
  const rough = Array.from({ length: 5 }, () => [r() * TAU, r() * TAU, r() * TAU]);
  const ridge = (x: number, z: number) => rough.reduce((s, [a, b], i) => { const f = 0.16 * 1.9 ** i; return s + (1 - Math.abs(Math.sin(x * f * Math.cos(a) + z * f * Math.sin(a) + b)) * 2) * 0.5 ** i; }, 0);
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const a = ((i % A) / A) * TAU + (j % 2) * (Math.PI / A), d = 35 + (j / R) * 32, x = Math.sin(a) * d, z = -Math.cos(a) * d;
    let h = 0;
    for (const [pa, pd, ph, pw] of PEAKS) { const q = Math.hypot(x - Math.sin(pa) * pd, z + Math.cos(pa) * pd) / pw; h = Math.max(h, ph * Math.max(0, 1 - q) ** 1.12); }
    const up = Math.min(1, j / 4);
    spot.push(new THREE.Vector3(x, (h + ridge(x, z) * (0.35 + h * 0.085) + 0.9) * up - 0.25, z));
  }
  const pos: number[] = [], col: number[] = [], c = new THREE.Color(), n = new THREE.Vector3(), e = new THREE.Vector3(), mid = new THREE.Vector3();
  const rock = new THREE.Color('#39426c'), foot = new THREE.Color('#2b3559'), snow = new THREE.Color('#8496cc'), rose = new THREE.Color('#e79aa0'), gold = new THREE.Color('#ffbe5c'), bright = new THREE.Color('#ffe9b0');
  const top = new THREE.Vector3(Math.sin(PEAKS[0][0]) * PEAKS[0][1], 0, -Math.cos(PEAKS[0][0]) * PEAKS[0][1]);
  // four corners at a time, so both halves of a piece of slope have the same colour
  const face = (p: THREE.Vector3, q: THREE.Vector3, s: THREE.Vector3, o: THREE.Vector3) => {
    n.copy(s).sub(p).cross(e.copy(o).sub(q)).normalize(); if (n.y < 0) n.negate(); mid.copy(p).add(q).add(s).add(o).divideScalar(4);
    const jag = Math.sin(mid.x * 0.9) * 0.45 + Math.sin(mid.z * 1.3) * 0.4 + (r() - 0.5) * 0.5, white = THREE.MathUtils.smoothstep(mid.y + jag + (n.y - 0.7) * 3, 1.5, 4.0), east = n.x * 0.75 + n.z * 0.25;
    c.copy(foot).lerp(rock, Math.min(1, mid.y / 3)).lerp(snow, white).multiplyScalar(0.86 + east * 0.34);
    if (Math.hypot(mid.x - top.x, mid.z - top.z) < 11) { const sun = THREE.MathUtils.smoothstep(mid.y + jag * 0.4 + east * 1.3, 5.0, 6.3); if (sun > 0) c.lerp(rose, Math.min(1, sun * 1.6)).lerp(e.set(0, 0, 0) && gold.clone().lerp(bright, Math.max(0, Math.min(1, east * 0.9 + 0.35))), sun); }
    for (const v of [p, q, s, p, s, o]) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  };
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + 1, d = a + A + 1, f = d + 1; face(spot[a], spot[b], spot[f], spot[d]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** A tent with a light on inside. The door is on +z. */
function tent(k: Kit, light: string, mid: string, dark: string, open: string) {
  // two bent poles hold up a dome, so it is made of slices like an orange
  const slices = 12, w = 1.25, h = 1.38;
  for (let i = 0; i < slices; i++) {
    const door = i === 0 || i === slices - 1, color = new THREE.Color(door ? open : [light, mid][Math.floor((i + 1) / 2) % 2]), shade = new THREE.Color(dark);
    // brightest near the lamp on the floor, darker towards the top
    for (let b = 0; b < 5; b++) k.glow(new THREE.SphereGeometry(1, 3, 3, Math.PI / 2 + (i / slices) * TAU, TAU / slices, (b / 5) * (Math.PI / 2), Math.PI / 10), color.clone().lerp(shade, (door ? 0.3 : 0.5) * (1 - b / 4) ** 1.4), { s: [w, h, w] });
  }
  for (const a of [0.52, 1.57, 2.62]) { const arc: V3[] = Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI; return [Math.cos(t) * Math.cos(a) * w * 1.015, Math.sin(t) * h * 1.015, Math.cos(t) * Math.sin(a) * w * 1.015]; }); k.line(arc, 0.018, dark, 24); }
  // the door, rolled to one side
  k.limb([[0.62, 0.04, 1.1], [0.55, 0.62, 1.0], [0.3, 1.06, 0.76]], 0.06, 0.04, dark, 9, 'cloth');
  k.soft(0.7, 0.12, 1.5, 0.05, '#c9574a', { p: [-0.12, 0.09, 0.5] }); k.soft(0.5, 0.16, 0.3, 0.07, '#f2e4c8', { p: [-0.12, 0.2, -0.05] });
  for (let i = 0; i < 6; i++) { const a = 0.52 + i * 1.047; k.line([[Math.cos(a) * w * 0.9, 0.55, Math.sin(a) * w * 0.9], [Math.cos(a) * w * 1.42, 0.02, Math.sin(a) * w * 1.42]], 0.006, '#e8dcc0', 2); k.cyl(0.014, 0.01, 0.14, '#c9d2dc', { p: [Math.cos(a) * w * 1.42, 0.05, Math.sin(a) * w * 1.42], of: 'metal' }, 6); }
}
function backpack(k: Kit, color: string, dark: string, mat: string) {
  k.soft(0.44, 0.62, 0.28, 0.11, color, { p: [0, 0.33, 0] }); k.soft(0.46, 0.17, 0.32, 0.075, dark, { p: [0, 0.67, 0.01] }); k.soft(0.32, 0.27, 0.13, 0.055, dark, { p: [0, 0.24, 0.17] });
  for (const x of [-0.13, 0.13]) { k.soft(0.035, 0.42, 0.02, 0.008, '#2b2f3a', { p: [x, 0.47, 0.148] }); k.soft(0.05, 0.035, 0.02, 0.008, '#d9dde2', { p: [x, 0.5, 0.16], of: 'metal' }); }
  k.at({ p: [0, 0.85, 0] }, () => { k.cyl(0.115, 0.115, 0.56, mat, { r: [0, 0, Math.PI / 2], of: 'cloth' }, 18); for (const x of [-0.281, 0.281]) { k.ring(0.07, 0.012, dark, { p: [x, 0, 0], r: [0, Math.PI / 2, 0], of: 'cloth' }); k.ring(0.03, 0.01, dark, { p: [x, 0, 0], r: [0, Math.PI / 2, 0], of: 'cloth' }); } for (const x of [-0.14, 0.14]) k.ring(0.117, 0.012, '#2b2f3a', { p: [x, 0, 0], r: [0, Math.PI / 2, 0], of: 'cloth' }); });
  k.cyl(0.052, 0.052, 0.22, '#4fa3b8', { p: [0.27, 0.25, 0.02], of: 'metal' }, 14); k.cyl(0.03, 0.03, 0.05, '#2b2f3a', { p: [0.27, 0.38, 0.02] }, 12);
}
function boots(k: Kit, color: string) { for (const s of [-1, 1]) k.at({ p: [s * 0.1, 0, 0], r: [0, s * 0.15, 0] }, () => { k.soft(0.13, 0.05, 0.3, 0.02, '#2b2320', { p: [0, 0.025, 0.03] }); k.soft(0.125, 0.1, 0.28, 0.045, color, { p: [0, 0.09, 0.03], of: 'cloth' }); k.cyl(0.062, 0.066, 0.16, color, { p: [0, 0.19, -0.06], of: 'cloth' }, 14); k.ring(0.06, 0.016, '#e8dcc0', { p: [0, 0.27, -0.06], r: [Math.PI / 2, 0, 0], of: 'cloth' }); for (const y of [0.13, 0.17, 0.21]) k.box(0.07, 0.01, 0.01, '#e8dcc0', { p: [0, y, 0.015 - (y - 0.13) * 0.2] }); }); }
function lantern(k: Kit, color: string) {
  k.cyl(0.1, 0.11, 0.05, color, { p: [0, 0.03, 0], of: 'metal' }, 18); k.glow(new THREE.CylinderGeometry(0.066, 0.075, 0.16, 16), '#ffdf9a', { p: [0, 0.14, 0] }); for (let i = 0; i < 6; i++) k.cyl(0.006, 0.006, 0.18, color, { p: [Math.sin(i * 1.047) * 0.088, 0.14, Math.cos(i * 1.047) * 0.088], of: 'metal' }, 5);
  k.turned([[0.098, 0], [0.1, 0.02], [0.05, 0.07], [0.05, 0.1], [0, 0.11]], color, { p: [0, 0.23, 0], of: 'metal' }, 18); k.ring(0.085, 0.007, '#c9d2dc', { p: [0, 0.31, 0], of: 'metal' }, Math.PI);
}

/** Base camp by a mountain lake, in the last cold dark before sunrise. */
export const camp: BuildRoom = (g) => {
  const k = new Kit(g, 131), rnd = k.random;
  dome(g, (c, w, h) => {
    const r = rng(31), m = h / 2;
    c.fillStyle = gradient(c, m, [[0, '#0d1538'], [0.4, '#1c2a5e'], [0.68, '#3f4a86'], [0.84, '#7c6a9e'], [0.94, '#c48d9e'], [1, '#eeb394']]); c.fillRect(0, 0, w, m);
    // brightest where the sun will come up, to the north-east
    const ex = w * 0.58, sun = c.createRadialGradient(ex, m + 30, 0, ex, m + 30, 430); sun.addColorStop(0, 'rgba(255,206,130,.8)'); sun.addColorStop(0.35, 'rgba(255,170,120,.36)'); sun.addColorStop(1, 'rgba(255,160,130,0)'); c.fillStyle = sun; c.fillRect(0, 0, w, m);
    // and still night on the other side
    for (const ox of [0, w]) { const n = c.createRadialGradient(ox, m, 60, ox, m, w * 0.36); n.addColorStop(0, 'rgba(24,34,84,.72)'); n.addColorStop(1, 'rgba(24,34,84,0)'); c.fillStyle = n; c.fillRect(0, 0, w, m); }
    for (let i = 0; i < 1100; i++) { const y = r() ** 0.9 * m * 0.8, x = r() * w; c.fillStyle = `rgba(235,240,255,${(1 - y / m) * (0.3 + r() * 0.65)})`; c.beginPath(); c.arc(x, y, r() < 0.05 ? 2 : 0.6 + r() * 0.8, 0, 7); c.fill(); }
    // the morning star, and a thin old moon
    const s = c.createRadialGradient(w * 0.43, m * 0.74, 0, w * 0.43, m * 0.74, 9); s.addColorStop(0, '#ffffff'); s.addColorStop(0.2, 'rgba(255,250,230,.75)'); s.addColorStop(1, 'rgba(255,250,230,0)'); c.fillStyle = s; c.fillRect(w * 0.43 - 20, m * 0.74 - 20, 40, 40);
    c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(w * 0.69, m * 0.62, 17, -0.4, Math.PI - 0.4); c.arc(w * 0.69 - 2.6, m * 0.62 - 6, 16.4, Math.PI - 0.62, -0.18, true); c.fill();
    clouds(c, w, r, 11, m * 0.76, m * 0.92, 'rgba(236,150,150,0.055)', 1.5); clouds(c, w, r, 9, m * 0.55, m * 0.75, 'rgba(120,120,190,0.06)', 1.6);
    // upside down below the horizon: what the lake sees
    c.save(); c.translate(0, h); c.scale(1, -1); c.drawImage(c.canvas, 0, 0, w, m, 0, 0, w, m); c.restore();
  }, -Math.PI / 2);
  const range = mountains(), stone = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), far = 'far' satisfies Side;
  const peaks = new THREE.Mesh(range, stone), below = new THREE.Mesh(range, stone); below.scale.y = -1; peaks.userData.side = below.userData.side = far; g.add(peaks, below);
  const [pa, pd] = PEAKS[0], shine = halo(g, '#ffc676', 15, [Math.sin(pa) * (pd - 3), 9.3, -Math.cos(pa) * (pd - 3)], 0.4); shine.userData.side = far; shine.material.fog = false;

  // the ground, with a hole in it where the lake is
  const shore = new THREE.Shape(); shore.moveTo(-60, -60); shore.lineTo(60, -60); shore.lineTo(60, 60); shore.lineTo(-60, 60); shore.closePath();
  const hole = new THREE.Path(); for (let i = 0; i <= 70; i++) { const a = (i / 70) * TAU, q = 1 + Math.sin(a * 5) * 0.018 + Math.sin(a * 9 + 1) * 0.012; hole[i ? 'lineTo' : 'moveTo'](Math.cos(a) * LAKE.x * q, -LAKE.z + Math.sin(a) * LAKE.d * q); } shore.holes.push(hole);
  const turf = paint(512, 512, (c) => { c.fillStyle = '#5f7568'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { c.fillStyle = ['rgba(34,54,52,.34)', 'rgba(150,176,160,.26)', 'rgba(196,212,220,.2)', 'rgba(110,96,74,.2)'][i % 4]; c.fillRect(rnd() * 512, rnd() * 512, 2, 2 + (i % 3)); } for (let i = 0; i < 24; i++) { const x = rnd() * 512, y = rnd() * 512, s = 30 + rnd() * 60, q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(214,226,238,.17)'); q.addColorStop(1, 'rgba(214,226,238,0)'); c.fillStyle = q; c.fillRect(0, 0, 512, 512); } }, [0.18, 0.18]);
  const ground = new THREE.Mesh(new THREE.ShapeGeometry(shore), new THREE.MeshStandardMaterial({ map: turf, bumpMap: turf, bumpScale: 1.4, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.side = 'mid' satisfies Side; g.add(ground);
  const ripple = paint(256, 256, (c) => { const r = rng(4); c.fillStyle = 'rgba(30,48,104,.36)'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 46; i++) { const x = r() * 256, y = r() * 256, l = 20 + r() * 60; c.strokeStyle = i % 3 ? `rgba(20,32,80,${0.08 + r() * 0.16})` : `rgba(214,224,255,${0.06 + r() * 0.16})`; c.lineWidth = 1 + r() * 1.6; for (const ox of [-256, 0, 256]) { c.beginPath(); c.moveTo(x + ox, y); c.quadraticCurveTo(x + ox + l / 2, y - 2, x + ox + l, y); c.stroke(); } } }, [9, 9]);
  const lake = panel(g, 60, 32, ripple, { p: [0, -0.05, LAKE.z], r: FLAT }, { lit: false, clear: true }); lake.userData.side = far; (lake.material as THREE.MeshBasicMaterial).fog = false;
  k.side = far; for (let i = 0; i < 92; i++) { const a = 0.35 + (i / 91) * 2.45, q = 1.0 + (rnd() - 0.5) * 0.05; k.ball(0.14 + rnd() * 0.24, ['#7b8496', '#69728a', '#8d95a6'][i % 3], { p: [Math.cos(a) * LAKE.x * q, 0.02, LAKE.z + Math.sin(a) * LAKE.d * q], s: [1.4, 0.55, 1], r: [0, i, 0], vary: 0.06 }, 8); } k.side = null;
  tufts(g, { n: 900, from: 3.5, to: 24, light: '#8ea79a', dark: '#3d5552', size: 0.23, keepOff: (x, z) => inLake(x, z, 0.8) || Math.hypot(x + 3.5, z + 3.5) < 1.5 });

  // pines with frost on them
  const pine = (x: number, z: number, h: number) => { k.cyl(0.05 * h * 0.5, 0.075 * h * 0.5, h * 0.3, '#4a3a38', { p: [x, h * 0.14, z] }, 7); for (let i = 0; i < 5; i++) { const f = i / 5, s = h * 0.24 * (1 - f * 0.78), y = h * (0.24 + f * 0.62), hh = h * 0.27 * (1 - f * 0.4); k.add(new THREE.ConeGeometry(s, hh, 9), '#2c4a4c', { p: [x, y, z], r: [0, i * 0.9 + x, 0], vary: 0.05 }); k.add(new THREE.ConeGeometry(s * 0.62, hh * 0.5, 9), '#7f9db0', { p: [x, y + hh * 0.262, z], r: [0, i * 0.9 + x, 0], vary: 0.05 }); } };
  k.side = far;
  for (let i = 0; i < 46; i++) { const a = 0.98 + (i / 45) * (TAU - 1.96), d = 12.5 + ((i * 7) % 5) * 2.6 + rnd() * 1.4, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (!inLake(x, z, 1.2)) pine(x, z, 3.4 + rnd() * 3.2); }
  for (let i = 0; i < 15; i++) { const a = rnd() * TAU, d = 9.8 + rnd() * 6, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (!inLake(x, z, 0.6)) k.ball(0.4 + rnd() * 0.5, '#70798e', { p: [x, 0.12, z], s: [1.3, 0.75, 1], r: [0, i, 0], vary: 0.06 }, 9); }
  k.side = null;

  // bonfire, with a kettle hung over it
  const F: V3 = [-3.55, 0, -3.5];
  k.side = 'post-fire';
  k.at({ p: F }, () => {
    for (let i = 0; i < 14; i++) { const a = i * 0.449; k.ball(0.17 + rnd() * 0.06, '#777a86', { p: [Math.sin(a) * 0.84, 0.09, Math.cos(a) * 0.84], s: [1.15, 0.85, 1], vary: 0.09 }, 9); }
    k.cyl(0.72, 0.74, 0.05, '#2b211d', { p: [0, 0.03, 0] }, 20); for (let i = 0; i < 8; i++) { const a = i * 0.785; k.cyl(0.055, 0.08, 1.15, '#5b3a24', { p: [Math.sin(a) * 0.29, 0.42, Math.cos(a) * 0.29], r: [-0.58, a, 0], vary: 0.06 }, 8); }
    for (let i = 0; i < 14; i++) k.glow(new THREE.SphereGeometry(0.055, 6, 5), i % 2 ? '#ff7a2a' : '#ffb347', { p: [Math.sin(i * 2.4) * 0.42, 0.08, Math.cos(i * 2.4) * 0.42], s: [1, 0.6, 1] });
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; k.limb([[Math.sin(a) * 1.02, 0, Math.cos(a) * 1.02], [Math.sin(a) * 0.5, 1.05, Math.cos(a) * 0.5], [Math.sin(a) * -0.05, 2.12, Math.cos(a) * -0.05]], 0.035, 0.024, '#6d4a30', 8); }
    k.line([[0, 1.98, 0], [0, 1.5, 0]], 0.009, '#2b2f3a', 2); k.at({ p: [0, 1.17, 0], s: 1.7 }, () => pot(k, '#4a5468', '#2b2f3a'));
    k.at({ p: [1.12, 0, 0.72], r: [0, 0.6, 0] }, () => { for (let i = 0; i < 7; i++) { const row = i < 4 ? 0 : 1; k.cyl(0.075, 0.075, 0.62, ['#8a5c3a', '#9a6a44', '#7a4f30'][i % 3], { p: [(i - row * 4 - (row ? 1 : 1.5)) * 0.155, 0.08 + row * 0.14, 0], r: [Math.PI / 2, 0, 0], vary: 0.05 }, 9); } });
  });
  // logs to sit on, with a blanket left on one
  for (const [n, x, z, r] of [['a', -5.6, -3.2, 0.12], ['b', -3.5, -5.6, 1.5]] as const) { k.side = `post-log${n}`; k.at({ p: [x, 0.19, z], r: [0, r, 0] }, () => { k.cyl(0.19, 0.21, 1.9, '#6d4d3a', { r: [Math.PI / 2, 0, 0], vary: 0.05 }, 12); for (const e of [-0.955, 0.955]) k.cyl(0.165, 0.165, 0.01, '#c79c70', { p: [0, 0, e], r: [Math.PI / 2, 0, 0] }, 14); if (n === 'a') { for (let i = 0; i < 5; i++) k.add(new THREE.CylinderGeometry(0.222, 0.222, 0.13, 16, 1, true, -1.9, 3.8), ['#c9473f', '#f2e4c8'][i % 2], { p: [0, 0, 0.1 + i * 0.128], r: [Math.PI / 2, 0, 0], of: 'cloth' }); } }); }
  k.side = null;
  const group = new THREE.Group(); group.position.set(...F); group.userData = { side: 'post-fire', centre: new THREE.Vector3(F[0], 0.8, F[2]) }; g.add(group);
  const flames = Array.from({ length: 11 }, (_, i) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.19 - (i % 3) * 0.03, 0.92 - (i % 4) * 0.13, 8).translate(0, 0.44, 0), new THREE.MeshBasicMaterial({ color: ['#ff6a1c', '#ff8f2a', '#ffb53c', '#ffe08a'][i % 4], toneMapped: false, transparent: true, opacity: 0.93, fog: false })); m.position.set(Math.sin(i * 2.4) * 0.25, 0.2, Math.cos(i * 2.4) * 0.25); group.add(m); return m; });
  const glow = halo(group, '#ff8a3a', 5.4, [0.1, 0.9, 0.2], 0.55), fire = lamp(g, '#ff9a4a', 34, [F[0] + 0.35, 1.75, F[2] + 0.5], 15);
  const N = 44, sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 5, 4), new THREE.MeshBasicMaterial({ color: '#ffc46a', toneMapped: false, fog: false }), N); sparks.frustumCulled = false; group.add(sparks);

  // three tents, lit from inside
  for (const [n, x, z, turn, a, b, c, o, s] of [['1', 6.0, -2.9, -1.05, '#f3a24a', '#e8893a', '#8a4a24', '#ffd896', 1.12], ['2', -5.9, 3.3, 2.1, '#e8705a', '#d9584a', '#7a2c2a', '#ffcf9a', 1.05], ['3', 1.3, 7.5, 3.3, '#6fb0c0', '#4f97ac', '#274f66', '#ffe2a8', 1.2]] as const) {
    k.side = n === '3' ? 's' : `post-tent${n}`; k.at({ p: [x, 0, z], r: [0, turn, 0], s }, () => tent(k, a, b, c, o)); k.side = null;
    const h = halo(g, a, 4.2, [x, 0.8, z], 0.3); h.userData = { side: n === '3' ? 's' : `post-tent${n}`, centre: new THREE.Vector3(x, 0.8, z) };
    lamp(g, '#ffc58a', 9, [x + Math.sin(turn) * 1.7, 0.8, z + Math.cos(turn) * 1.7], 5.5);
  }
  // rucksacks, boots, walking poles, a rope: all by the tents
  const things: [string, V3, number, () => void][] = [
    ['bagA', [4.35, 0, -4.1], -0.7, () => { backpack(k, '#3f7f9a', '#2c5a73', '#e8a23c'); k.at({ p: [0.75, 0, 0.1], r: [0, 0.4, 0] }, () => boots(k, '#8a5636')); }],
    ['bagB', [-4.6, 0, 4.9], 2.5, () => { backpack(k, '#c9574a', '#8f3a36', '#5f8f7a'); k.at({ p: [-0.62, 0, 0.2], r: [0, -0.3, 0.02] }, () => backpack(k, '#d9a03c', '#8f6426', '#4f73a8')); }],
    ['poles', [5.7, 0, 4.1], -2.3, () => { for (const s of [-1, 1]) k.at({ p: [s * 0.16, 0, 0], r: [0, 0, s * 0.13] }, () => { k.cyl(0.011, 0.009, 1.2, '#c9d2dc', { p: [0, 0.6, 0], of: 'metal' }, 7); k.cyl(0.02, 0.018, 0.17, '#2b2f3a', { p: [0, 1.25, 0] }, 9); k.cyl(0.05, 0.05, 0.008, '#c9473f', { p: [0, 0.08, 0] }, 12); }); for (let i = 0; i < 6; i++) k.ring(0.2 - (i % 2) * 0.02, 0.022, ['#e8713a', '#f2b84b'][i % 2], { p: [0.55, 0.03 + i * 0.036, 0.1], r: [Math.PI / 2, 0, 0], of: 'cloth' }); k.at({ p: [-0.62, 0, 0.12], r: [0, 0.5, 0] }, () => boots(k, '#5a6a4a')); }],
    ['wood', [3.6, 0, 5.3], 0.5, () => { k.cyl(0.27, 0.3, 0.42, '#6d4d3a', { p: [0, 0.21, 0], vary: 0.04 }, 16); k.cyl(0.255, 0.255, 0.012, '#c79c70', { p: [0, 0.425, 0] }, 18); k.at({ p: [0.02, 0.62, 0], r: [0, 0.4, 0.62] }, () => { k.cyl(0.02, 0.024, 0.62, '#b07a48', { p: [0, 0.12, 0] }, 9); k.soft(0.2, 0.1, 0.045, 0.012, '#9aa6b4', { p: [0.07, -0.16, 0], of: 'metal' }); }); for (let i = 0; i < 4; i++) k.at({ p: [0.62 + (i % 2) * 0.1, 0.07 + (i > 2 ? 0.13 : 0), (i % 3 - 1) * 0.19], r: [0, 0.2 * i, 0] }, () => k.cyl(0.07, 0.07, 0.55, '#8a5c3a', { r: [0, 0, Math.PI / 2], vary: 0.07 }, 8)); }],
  ];
  for (const [n, p, turn, draw] of things) { k.side = `post-${n}`; k.at({ p, r: [0, turn, 0] }, draw); } k.side = null;
  // a signpost on the trail
  k.side = 'post-sign'; k.at({ p: [-5.9, 0, 0.3], r: [0, 1.35, 0] }, () => { k.cyl(0.05, 0.06, 2.0, '#7a5638', { p: [0, 1, 0] }, 9); for (const [y, s, c, t] of [[1.74, 1, '#c98f55', 0.05], [1.42, -1, '#b57c46', -0.04], [1.1, 1, '#c98f55', 0.08]] as const) k.at({ p: [s * 0.24, y, 0.06], r: [0, 0, t] }, () => { k.soft(0.78, 0.2, 0.045, 0.015, c); k.at({ p: [s * 0.4, 0, 0], r: [0, 0, Math.PI / 4] }, () => k.soft(0.142, 0.142, 0.044, 0.012, c)); k.box(0.46, 0.025, 0.05, '#fff3d6', { p: [-s * 0.04, 0.025, 0.002] }); k.box(0.3, 0.02, 0.05, '#fff3d6', { p: [-s * 0.12, -0.035, 0.002] }); }); k.ball(0.11, '#e6eef8', { p: [0, 2.0, 0], s: [1, 0.5, 1] }, 10); }); k.side = null;
  // strings of coloured flags from tall poles
  const flags: { m: THREE.Mesh; o: number }[] = [], cloth = ['#3f7fc0', '#fbfbf6', '#d3423a', '#4f9a58', '#f0b93a'];
  for (const [n, a, b] of [['e', [7.6, 4.3, -5.6], [7.4, 3.9, 5.4]], ['w', [-7.8, 4.1, 5.6], [-7.6, 4.4, -4.6]], ['s', [-6.6, 4.0, 7.6], [6.8, 4.0, 7.9]]] as [Side, V3, V3][]) {
    const at = (f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * 0.75, a[2] + (b[2] - a[2]) * f];
    k.side = n; k.line([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 0.01, '#e8dcc0', 24); for (const e of [a, b]) k.cyl(0.035, 0.05, e[1] + 0.1, '#6d4d3a', { p: [e[0], (e[1] + 0.1) / 2, e[2]] }, 8); k.side = null;
    const pos: number[] = [], col: number[] = [], c = new THREE.Color(), M = 23;
    for (let i = 0; i < M; i++) { const p = at((i + 0.7) / (M + 0.4)), q = at((i + 1.45) / (M + 0.4)); c.set(cloth[i % 5]); const l: V3 = [p[0], p[1] - 0.36, p[2]], r: V3 = [q[0], q[1] - 0.36, q[2]]; for (const v of [p, l, q, q, l, r]) { pos.push(...v); col.push(c.r, c.g, c.b); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, emissive: '#ffffff', emissiveIntensity: 0.02 })); m.userData.side = n; g.add(m); flags.push({ m, o: flags.length * 2 });
  }

  // a woven blanket for everyone, and cushions on cut logs round a slab of tree
  panel(g, 6.0, 6.0, paint(1024, 1024, (c, w) => { c.translate(w / 2, w / 2); const ring = (r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(0, 0, (r * w) / 2, 0, 7); c.fill(); }; ring(1, '#f0e2c4'); ring(0.975, '#8f3240'); ring(0.86, '#e9a94a'); ring(0.845, '#2f4a78'); ring(0.66, '#f0e2c4'); ring(0.645, '#b8493f'); for (const [r, n, col, s] of [[0.917, 44, '#f0c56a', 0.036], [0.752, 30, '#f0e2c4', 0.055], [0.752, 30, '#d9604a', 0.026]] as const) for (let i = 0; i < n; i++) { c.save(); c.rotate((i / n) * TAU); c.translate(0, (-r * w) / 2); c.fillStyle = col; const q = s * w * 0.5; c.beginPath(); c.moveTo(0, -q); c.lineTo(q, 0); c.lineTo(0, q); c.lineTo(-q, 0); c.fill(); c.restore(); } }), { p: [0, 0.014, 0], r: FLAT }, { clear: true, round: true });
  eachSeat(k, (i) => {
    const [a, b] = [['#c9473f', '#f2e4c8'], ['#2f5f8a', '#f2c25a'], ['#d98a2f', '#6d2f3a'], ['#3f7f6a', '#f2e4c8']][i % 4];
    k.cyl(0.3, 0.33, 0.36, '#6d4d3a', { p: [0, 0.18, 0], vary: 0.05 }, 18); k.cyl(0.29, 0.29, 0.012, '#c79c70', { p: [0, 0.362, 0] }, 20);
    k.soft(0.66, 0.11, 0.62, 0.052, a, { p: [0, 0.415, 0] }); for (const x of [-0.17, 0, 0.17]) k.box(0.08, 0.114, 0.53, b, { p: [x, 0.4155, 0], of: 'cloth' }); k.box(0.57, 0.114, 0.08, b, { p: [0, 0.4152, 0], of: 'cloth' });
    k.soft(0.05, 0.27, 0.56, 0.02, a, { p: [i % 2 ? 0.325 : -0.325, 0.29, 0], of: 'cloth' });
  });
  k.cyl(1.3, 1.26, 0.11, '#6a4634', { p: [0, 0.69, 0], vary: 0.02 }, 40); k.cyl(0.42, 0.6, 0.64, '#5d3f30', { p: [0, 0.32, 0] }, 16); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.limb([[Math.sin(a) * 0.42, 0.34, Math.cos(a) * 0.42], [Math.sin(a) * 0.62, 0.1, Math.cos(a) * 0.62], [Math.sin(a) * 0.86, 0.01, Math.cos(a) * 0.86]], 0.12, 0.04, '#5d3f30', 8); }
  panel(g, 2.5, 2.5, paint(1024, 1024, (c, w) => { c.fillStyle = '#c4935f'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); const r = rng(12); for (let i = 0; i < 34; i++) { const q = (i + r() * 0.6) * w * 0.0153; c.strokeStyle = `rgba(104,62,34,${0.16 + r() * 0.3})`; c.lineWidth = 2 + r() * 5; c.beginPath(); for (let a = 0; a <= 64; a++) { const t = (a / 64) * TAU, d = q * (1 + 0.025 * Math.sin(t * 3 + 1) + 0.014 * Math.sin(t * 7)); c[a ? 'lineTo' : 'moveTo'](Math.cos(t) * d, Math.sin(t) * d); } c.stroke(); } for (const a of [0.7, 2.9, 4.6]) { c.strokeStyle = 'rgba(80,44,24,.5)'; c.lineWidth = 4; c.beginPath(); c.moveTo(Math.cos(a) * w * 0.3, Math.sin(a) * w * 0.3); c.lineTo(Math.cos(a + 0.03) * w * 0.5, Math.sin(a + 0.03) * w * 0.5); c.stroke(); } }), { p: [0, 0.7465, 0], r: FLAT }, { round: true });
  plates(k, 'camp', 0.7465);
  for (const [s, c] of [[1, '#c9473f'], [5, '#3f7f6a']] as const) onTable(k, s, 0.7465, () => lantern(k, c));
  const lamps = [1, 5].map((s) => { const a = ((s + 0.5) * Math.PI) / 4; return halo(g, '#ffce85', 0.85, [-Math.sin(a) * 1.12, 0.9, Math.cos(a) * 1.12], 0.45); });
  lamp(g, '#ffcf96', 7, [0, 2.6, 0], 6);
  // mist over the water
  const mist = Array.from({ length: 12 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: '#c9d0ee', transparent: true, opacity: 0.24, depthWrite: false, fog: false })); s.position.set(-22 + i * 4, 0.55 + (i % 3) * 0.25, -13 - ((i * 5) % 7) * 1.9); s.scale.set(13, 1.7, 1); s.userData.side = far; g.add(s); return { s, x: s.position.x }; });
  const cozy = air(g, 0.75, [], '#ffcf8a', 22);
  k.finish();
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  return {
    tableHeight: 0.7465, seatHeight: 0.47, floor: false, background: '#2a3566', door: [[3.4, 9.2], [0.9, 3.3]], bounce: 1.0, exposure: 1.18,
    key: { color: '#c3cdfb', power: 1.75, from: [6, 11, -8], sun: true }, sky: ['#93a4ea', '#a5785e', 1.3], haze: { color: '#59639a', from: 14, to: 58 },
    tick(t) {
      cozy(t); ripple.offset.set(Math.sin(t * 0.05) * 0.1, t * 0.004);
      flames.forEach((f, i) => f.scale.set(1 + Math.sin(t * 9 + i * 2) * 0.14, 0.85 + Math.sin(t * (10 + i) + i) * 0.24 + Math.sin(t * 23 + i * 5) * 0.08, 1 + Math.cos(t * 8 + i) * 0.12));
      const f = 1 + Math.sin(t * 11) * 0.07 + Math.sin(t * 17.3) * 0.05; fire.intensity = 34 * f; glow.scale.setScalar(5.4 * (0.96 + f * 0.04)); lamps.forEach((l, i) => l.scale.setScalar(0.85 * (0.97 + Math.sin(t * 7 + i * 2) * 0.02)));
      for (let i = 0; i < N; i++) { const a = (t * (0.24 + (i % 7) * 0.03) + i * 0.137) % 1; sparks.setMatrixAt(i, m.makeTranslation(Math.sin(i * 2.4 + a * 4) * (0.2 + a * 0.6), 0.5 + a * 3.6, Math.cos(i * 1.9 + a * 3) * (0.2 + a * 0.6)).scale(v.setScalar(1 - a))); } sparks.instanceMatrix.needsUpdate = true;
      mist.forEach(({ s, x }, i) => { s.position.x = x + Math.sin(t * 0.05 + i) * 2.2; s.material.opacity = 0.2 + Math.sin(t * 0.11 + i * 1.7) * 0.07; });
      flags.forEach(({ m: q, o }) => { q.position.y = Math.sin(t * 1.3 + o) * 0.015; });
    },
  };
};
