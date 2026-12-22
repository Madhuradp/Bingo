import * as THREE from 'three';
import { Kit, paint, panel, planks, rug, FLAT } from '../kit.ts';
import { type BuildRoom, cushion, eachSeat, falling, floor, gradient, halo, lamp, mug, onTable, shadows, view } from './common.ts';

/** Log walls, a stone fireplace, a dog asleep in front of it. */
export const cabin: BuildRoom = (g) => {
  const k = new Kit(g, 11), rnd = k.random;
  floor(g, paint(512, 512, planks('#8a5a36', '#3b2113', 8), [7, 7]));
  panel(g, 6.6, 6.6, paint(512, 512, rug([
    { r: 1, fill: '#7d2c28', motif: 'zig', n: 40, ink: '#e7d3b0' }, { r: 0.88, fill: '#e7d3b0' }, { r: 0.85, fill: '#2f4b46', motif: 'petal', n: 26, ink: '#d99b4a' },
    { r: 0.72, fill: '#e7d3b0' }, { r: 0.69, fill: '#7d2c28', motif: 'zig', n: 26, ink: '#d99b4a' }, { r: 0.55, fill: '#5e211f' }]), undefined), { p: [0, 0.012, 0], r: FLAT }, { clear: true, round: true });

  // log walls
  const log = (len: number, p: [number, number, number], ry: number) => k.cyl(0.19, 0.19, len, '#9c6a40', { p, r: [0, ry, Math.PI / 2], vary: 0.07 }, 12);
  for (let i = 0; i < 14; i++) {
    const y = 0.17 + i * 0.345;
    const inWindow = y > 1.05 && y < 2.95;
    if (!inWindow) log(13, [0, y, -4.6], 0);
    else { log(6.6, [-3.1, y, -4.6], 0); log(1.5, [5.75, y, -4.6], 0); }
    log(16, [-6.2, y, 3], Math.PI / 2); log(16, [6.2, y, 3], Math.PI / 2);
  }
  for (const x of [-4.2, 0, 4.2]) k.box(0.3, 0.34, 2.6, '#6b4426', { p: [x, 4.55, -3.4] });

  // window with a snowy night outside
  view(g, 4.9, 2.1, [2.65, 1.98, -4.85], (c, w, h) => {
    c.fillStyle = gradient(c, h, [[0, '#1c3358'], [0.6, '#48739c'], [1, '#a9c5d8']]); c.fillRect(0, 0, w, h);
    c.fillStyle = '#e3edf3'; c.beginPath(); c.arc(w * 0.78, h * 0.2, h * 0.07, 0, 7); c.fill();
    c.fillStyle = '#7fa3bd'; c.beginPath(); c.moveTo(0, h * 0.7); c.lineTo(w * 0.22, h * 0.34); c.lineTo(w * 0.42, h * 0.64); c.lineTo(w * 0.62, h * 0.4); c.lineTo(w, h * 0.7); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    for (let i = 0; i < 15; i++) {
      const x = (i / 14) * w, s = h * (0.24 + ((i * 7) % 5) * 0.045);
      for (let j = 0; j < 3; j++) { c.fillStyle = ['#23423f', '#2a4d49', '#335a54'][j]; const ty = h * 0.86 - s + j * s * 0.24; c.beginPath(); c.moveTo(x, ty); c.lineTo(x + s * (0.15 + j * 0.06), ty + s * 0.42); c.lineTo(x - s * (0.15 + j * 0.06), ty + s * 0.42); c.fill(); c.fillStyle = 'rgba(235,244,250,.75)'; c.beginPath(); c.moveTo(x, ty); c.lineTo(x + s * 0.06, ty + s * 0.16); c.lineTo(x - s * 0.06, ty + s * 0.16); c.fill(); }
    }
    c.fillStyle = '#e8f1f6'; c.beginPath(); c.moveTo(0, h * 0.86); c.quadraticCurveTo(w * 0.4, h * 0.76, w, h * 0.88); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  });
  const snow = falling(g, { n: 90, box: [4.9, 2.2, 0.15], p: [2.65, 2, -4.7], color: '#ffffff', size: [0.035, 0.035], speed: 0.45, sway: 0.1 });
  for (const x of [0.28, 1.85, 3.45, 5.02]) k.box(0.12, 2.1, 0.16, '#5b3820', { p: [x, 1.98, -4.45] });
  for (const y of [0.95, 1.98, 3.02]) k.box(4.86, 0.12, 0.2, '#5b3820', { p: [2.65, y, -4.45] });
  k.soft(5.1, 0.1, 0.44, 0.04, '#eef4f8', { p: [2.65, 1.03, -4.5] });
  // curtains
  for (const [x, s] of [[0.05, 1], [5.2, -1]] as const) for (let i = 0; i < 4; i++) k.pill(0.09, 2.1, '#9c3a32', { p: [x + s * i * 0.13, 1.95, -4.25], r: [0, 0, s * 0.03 * i], vary: 0.05 });
  k.cyl(0.03, 0.03, 5.8, '#2d2320', { p: [2.6, 3.2, -4.25], r: [0, 0, Math.PI / 2] }, 8);

  // fireplace
  k.at({ p: [-2.75, 0, -4.05] }, () => {
    const stone = () => ['#8b8279', '#a1978b', '#746c66', '#968a7b'][Math.floor(rnd() * 4)];
    k.box(2.5, 4.9, 0.7, '#5d5650', { p: [0, 2.45, -0.12] });
    for (let y = 0; y < 13; y++) for (let x = 0; x < 6; x++) {
      const px = -1.08 + x * 0.43 + (y % 2) * 0.1;
      if (Math.abs(px) < 0.72 && y < 3.4) continue;
      k.soft(0.41, 0.34, 0.22, 0.08, stone(), { p: [Math.min(1.12, px), 0.19 + y * 0.37, 0.24], r: [0, 0, (rnd() - 0.5) * 0.06], vary: 0.05 });
    }
    k.box(1.42, 1.22, 0.05, '#1a1210', { p: [0, 0.68, 0.245] });
    k.soft(2.9, 0.2, 0.62, 0.05, '#6b4326', { p: [0, 1.58, 0.34] });
    k.soft(2.8, 0.16, 1.05, 0.05, '#7d756c', { p: [0, 0.08, 0.5] });
    for (const [x, r] of [[-0.2, 0.25], [0.2, -0.25], [0, 0]] as const) k.cyl(0.075, 0.075, 0.8, '#5b3a22', { p: [x * 0.4, 0.27 + (r === 0 ? 0.13 : 0), 0.42], r: [0, r, Math.PI / 2] }, 9);
    // mantel
    for (const [x, h] of [[-1.15, 0.3], [-0.98, 0.2], [1.12, 0.25]] as const) { k.cyl(0.05, 0.05, h, '#f1e4c8', { p: [x, 1.68 + h / 2, 0.36] }, 10); k.glow(new THREE.ConeGeometry(0.022, 0.08, 6), '#ffd27a', { p: [x, 1.73 + h, 0.36] }); }
    for (let i = 0; i < 22; i++) { const x = -1.3 + (i / 21) * 2.6; k.ball(0.07, '#3d5b3c', { p: [x, 1.71 + rnd() * 0.05, 0.56], vary: 0.1 }, 6); if (i % 4 === 1) k.ball(0.038, '#c43a31', { p: [x, 1.77, 0.61] }, 7); }
    k.soft(0.95, 0.7, 0.05, 0.02, '#5b3820', { p: [0, 2.6, 0.38] }); k.box(0.82, 0.57, 0.02, '#c8d8d6', { p: [0, 2.6, 0.415] });
    k.add(new THREE.ConeGeometry(0.2, 0.34, 4), '#587b83', { p: [-0.12, 2.5, 0.42], s: [1, 1, 0.05] }); k.add(new THREE.ConeGeometry(0.15, 0.24, 4), '#7b9ca2', { p: [0.16, 2.45, 0.43], s: [1, 1, 0.05] });
    // log basket
    k.at({ p: [1.65, 0, 0.45] }, () => { k.cyl(0.3, 0.25, 0.34, '#a57c4c', { p: [0, 0.17, 0] }, 14); k.ring(0.3, 0.025, '#7d5b34', { p: [0, 0.34, 0], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 5; i++) k.cyl(0.065, 0.065, 0.55, '#7a5030', { p: [(i - 2) * 0.1, 0.42 + (i % 2) * 0.06, 0], r: [0.2, i, 0.15], vary: 0.06 }, 8); });
  });
  // the fire itself
  const flames = [-0.26, -0.05, 0.16, 0.3, 0.05].map((x, i) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 7).translate(0, 0.27, 0), new THREE.MeshBasicMaterial({ color: ['#ff7a24', '#ffb02e', '#ff8a2a', '#ff6a1c', '#ffe08a'][i], toneMapped: false }));
    m.position.set(-2.75 + x, 0.36, -3.6 + (i % 2) * 0.05); g.add(m); return m;
  });
  const fire = lamp(g, '#ff9145', 22, [-2.75, 0.85, -3.0], 11);
  const glow = halo(g, '#ff8b3a', 3.4, [-2.75, 0.75, -3.3], 0.5);

  // bookshelf on the left wall, coats and boots on the right
  k.at({ p: [-5.7, 0, -1.7], r: [0, Math.PI / 2, 0] }, () => {
    k.box(2.3, 3, 0.05, '#4d2f1b', { p: [0, 1.5, -0.18] });
    for (const x of [-1.15, 1.15]) k.box(0.07, 3, 0.4, '#6b4326', { p: [x, 1.5, 0] });
    for (let y = 0; y < 6; y++) { k.box(2.3, 0.06, 0.4, '#6b4326', { p: [0, 0.03 + y * 0.59, 0] }); if (y < 5) k.books([-1.08, 0.06 + y * 0.59, 0.02], y % 2 ? 1.5 : 2.1); }
    k.turned([[0, 0], [0.1, 0], [0.15, 0.12], [0.07, 0.24], [0.09, 0.28], [0, 0.28]], '#3f6d6a', { p: [0.75, 0.65, 0.04] });
  });
  k.at({ p: [5.85, 0, -1.6], r: [0, -Math.PI / 2, 0] }, () => {
    k.soft(1.8, 0.14, 0.08, 0.03, '#5b3820', { p: [0, 2.2, 0.1] });
    for (const [x, c] of [[-0.6, '#3f5d7a'], [0, '#a4552f'], [0.6, '#4d6b45']] as const) { k.soft(0.46, 0.95, 0.2, 0.09, c, { p: [x, 1.7, 0.2] }); k.pill(0.075, 0.6, c, { p: [x - 0.23, 1.72, 0.2], r: [0, 0, -0.12] }); k.pill(0.075, 0.6, c, { p: [x + 0.23, 1.72, 0.2], r: [0, 0, 0.12] }); }
    k.soft(1.9, 0.42, 0.45, 0.04, '#6b4326', { p: [0, 0.21, 0.28] });
  });

  // chairs: chunky wood with plaid cushions
  eachSeat(k, (i) => {
    const c = ['#a63f36', '#36594f'][i % 2];
    for (const x of [-0.27, 0.27]) { k.cyl(0.04, 0.034, 0.42, '#6b4326', { p: [x, 0.21, 0.2] }, 9); k.cyl(0.042, 0.036, 1.02, '#6b4326', { p: [x, 0.5, -0.27], r: [-0.08, 0, 0] }, 9); }
    k.soft(0.66, 0.07, 0.6, 0.03, '#7d5130', { p: [0, 0.4, -0.02] });
    cushion(k, 0.58, 0.1, 0.52, c, { p: [0, 0.47, 0] });
    for (const y of [0.68, 0.93]) k.soft(0.6, 0.13, 0.05, 0.02, '#7d5130', { p: [0, y, -0.29], r: [-0.08, 0, 0] });
    if (i % 3 === 0) k.soft(0.62, 0.42, 0.1, 0.05, '#e4d6bc', { p: [0, 0.86, -0.3], r: [-0.08, 0, 0] });
  });
  // table: a thick slice of tree
  k.cyl(1.3, 1.26, 0.11, '#8f5f38', { p: [0, 0.7, 0] }, 48);
  k.cyl(0.2, 0.32, 0.62, '#5b3820', { p: [0, 0.34, 0] }, 12); k.cyl(0.62, 0.7, 0.08, '#5b3820', { p: [0, 0.05, 0] }, 20);
  panel(g, 2.56, 2.56, paint(512, 512, (c) => { c.fillStyle = '#b98550'; c.fillRect(0, 0, 512, 512); for (let r = 250; r > 4; r -= 6 + rnd() * 9) { c.strokeStyle = `rgba(96,56,26,${0.18 + rnd() * 0.24})`; c.lineWidth = 1 + rnd() * 2.5; c.beginPath(); for (let a = 0; a <= 6.3; a += 0.1) { const q = r + Math.sin(a * 3 + r * 0.02) * 4; c.lineTo(256 + Math.cos(a) * q, 256 + Math.sin(a) * q); } c.stroke(); } }), { p: [0, 0.757, 0], r: FLAT }, { round: true });
  [[0, '#b5463b'], [2, '#e7dcc6'], [3, '#3d6a66'], [5, '#d99b4a'], [6, '#e7dcc6']].forEach(([s, c]) => onTable(k, s as number, 0.757, () => mug(k, c as string)));
  onTable(k, 4, 0.757, () => { k.cyl(0.17, 0.13, 0.03, '#e7dcc6', { p: [0, 0.015, 0] }); for (let i = 0; i < 6; i++) k.cyl(0.05, 0.05, 0.02, '#a8703b', { p: [Math.sin(i) * 0.08, 0.04 + (i % 2) * 0.02, Math.cos(i) * 0.08], vary: 0.08 }, 10); });

  // the dog
  k.at({ p: [-4.15, 0, -2.35], r: [0, -0.25, 0], s: 1.45 }, () => {
    k.soft(1.15, 0.1, 0.8, 0.05, '#3e5e58', { p: [0, 0.05, 0] });
    k.ball(0.24, '#c58a4c', { p: [0, 0.2, 0], s: [1.45, 0.7, 1.05] }); k.ball(0.15, '#c58a4c', { p: [0.34, 0.2, 0.14] }); k.ball(0.075, '#ead2ad', { p: [0.46, 0.165, 0.19] }); k.ball(0.028, '#2a1b16', { p: [0.525, 0.18, 0.21] }, 7);
    for (const z of [0.02, 0.26]) k.ball(0.07, '#9a6532', { p: [0.31, 0.24, z], s: [0.9, 1.3, 0.5] }, 8);
    k.pill(0.035, 0.2, '#c58a4c', { p: [-0.36, 0.16, 0.18], r: [0, 0.6, 1.5] });
  });
  // hanging lantern over the table
  k.cyl(0.012, 0.012, 1.5, '#2d2320', { p: [0, 3.8, -0.4] }, 6); k.cyl(0.05, 0.3, 0.2, '#2f3b39', { p: [0, 3.02, -0.4] }, 18); k.bulb(0.1, '#ffe2a6', [0, 2.9, -0.4]);
  halo(g, '#ffce85', 1.7, [0, 2.88, -0.35], 0.5);
  shadows(g);
  k.finish();

  return {
    tableHeight: 0.757, seatHeight: 0.53, floor: false, background: '#2a1a12', door: [[5.3, 1.2], [3.2, 0.4]],
    key: { color: '#ffd7a0', power: 34, from: [0.4, 4.2, 0.6] }, sky: ['#ffdcb0', '#5a3420', 1.5],
    tick(t) {
      snow(t);
      flames.forEach((f, i) => f.scale.set(1 + Math.sin(t * 9 + i * 2) * 0.12, 0.85 + Math.sin(t * (11 + i) + i) * 0.22 + Math.sin(t * 23 + i * 5) * 0.08, 1));
      const f = 1 + Math.sin(t * 11) * 0.06 + Math.sin(t * 17.3) * 0.05;
      fire.intensity = 22 * f; glow.scale.setScalar(3.4 * (0.97 + f * 0.03));
    },
  };
};
