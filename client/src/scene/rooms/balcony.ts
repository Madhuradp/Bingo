import * as THREE from 'three';
import { Kit, paint, panel, planks, FLAT } from '../kit.ts';
import { against, air, ceiling, picture, type BuildRoom, cat, cushion, eachSeat, falling, floor, gradient, halo, lamp, onTable, view } from './common.ts';
import { extras } from './extras.ts';

/** A covered Mumbai balcony at dusk, with rain coming down past the railing. */
export const balcony: BuildRoom = (g) => {
  const k = new Kit(g, 31), rnd = k.random;
  // old printed cement tiles
  floor(g, paint(256, 256, (c) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      c.save(); c.translate(x * 128 + 64, y * 128 + 64);
      c.fillStyle = '#d9d2bd'; c.fillRect(-64, -64, 128, 128); c.fillStyle = '#3f6b6c'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(-64, -64); c.arc(-64, -64, 44, 0, Math.PI / 2); c.fill(); }
      c.fillStyle = '#b5553d'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.ellipse(0, -24, 9, 21, 0, 0, 7); c.fill(); } c.fillStyle = '#e8bd58'; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill();
      c.strokeStyle = 'rgba(50,50,40,.4)'; c.strokeRect(-64, -64, 128, 128); c.restore();
    }
  }, [15, 12]), 30, 24, 7.6);
  panel(g, 6.2, 6.2, paint(512, 512, (c) => { // braided jute rug
    c.fillStyle = '#c7a267'; c.beginPath(); c.arc(256, 256, 255, 0, 7); c.fill();
    for (let r = 252; r > 0; r -= 9) { c.strokeStyle = r > 205 && r < 235 ? '#33595b' : `rgba(110,78,38,${0.35 + rnd() * 0.25})`; c.lineWidth = r > 205 && r < 235 ? 7 : 3; c.setLineDash([9, 4]); c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); }
  }), { p: [0, 0.012, 0], r: FLAT }, { clear: true, round: true });

  // wet city beyond the railing
  view(g, 26, 9, [0, 3.6, -9.5], (c, w, h) => {
    c.fillStyle = gradient(c, h, [[0, '#2f4460'], [0.42, '#5f7690'], [0.66, '#a99a9f'], [0.78, '#d9ab8c']]); c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(60,76,100,.45)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(rnd() * w, h * (0.05 + rnd() * 0.3), w * (0.09 + rnd() * 0.08), h * 0.07, 0, 0, 7); c.fill(); }
    for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 26; i++) {
      const bw = w * (0.022 + rnd() * 0.03), x = rnd() * w, top = h * (0.44 + layer * 0.12 + rnd() * 0.16);
      c.fillStyle = ['#7f8598', '#56627c', '#36435c'][layer]; c.fillRect(x, top, bw, h);
      if (rnd() < 0.3) c.fillRect(x + bw * 0.4, top - h * 0.03, bw * 0.25, h * 0.03);
      if (layer) for (let wy = top + 5; wy < h; wy += 9) for (let wx = x + 3; wx < x + bw - 3; wx += 6) if (rnd() < 0.27) { c.fillStyle = rnd() < 0.8 ? '#ffd48a' : '#bfe3ee'; c.fillRect(wx, wy, 2.6, 3.4); }
    }
  });
  const rain = [
    falling(g, { n: 230, box: [18, 8, 3], p: [0, 3.5, -7], color: '#dbe9f5', size: [0.013, 0.42], speed: 9, opacity: 0.4, tilt: 0.06 }),
    falling(g, { n: 60, box: [18, 8, 0.6], p: [0, 3.5, -5.2], color: '#eef6fb', size: [0.016, 0.55], speed: 11, opacity: 0.45, tilt: 0.06 }),
  ];

  // railing, pillars, wooden eave
  k.box(14, 0.18, 0.34, '#efe3cb', { p: [0, 0.09, -4.3] }); k.soft(14, 0.11, 0.26, 0.04, '#6d4025', { p: [0, 1.08, -4.3] });
  for (let i = 0; i < 40; i++) { const x = -6.6 + i * 0.338; k.cyl(0.017, 0.017, 0.86, '#26352f', { p: [x, 0.6, -4.3] }, 6); if (i % 2) k.ring(0.1, 0.014, '#26352f', { p: [x + 0.169, 0.82, -4.3] }); else k.ring(0.1, 0.014, '#26352f', { p: [x + 0.169, 0.4, -4.3] }); }
  for (const x of [-5.7, 5.7]) { k.cyl(0.17, 0.2, 4.3, '#efe3cb', { p: [x, 2.15, -4.3] }, 16); k.soft(0.56, 0.24, 0.56, 0.05, '#efe3cb', { p: [x, 0.12, -4.3] }); k.soft(0.5, 0.18, 0.5, 0.05, '#efe3cb', { p: [x, 4.15, -4.3] }); }
  k.soft(14, 0.34, 0.24, 0.04, '#6d4025', { p: [0, 4.4, -4.3] }); for (let i = 0; i < 30; i++) k.add(new THREE.ConeGeometry(0.19, 0.24, 3), '#7d4c2d', { p: [-6.7 + i * 0.46, 4.14, -4.18], r: [Math.PI, 0.52, 0], s: [1, 1, 0.3] });
  k.side = 'top'; for (let i = 0; i < 9; i++) k.box(0.12, 0.16, 10.8, '#5d3620', { p: [-6 + i * 1.5, 4.62, 0.8] }); k.side = null;
  ceiling(g, paint(512, 512, planks('#8a5a3a', '#3b2113', 10, 33), [3, 2.6]), 4.72);
  // the flat behind: a lit doorway, a window, shelves of plants, a bicycle
  against(g, k, 's', (wall) => {
    const lit = (x: number, w: number, y: number, h: number, seed: number) => view(wall, w, h, [x, y + h / 2, -0.06], (c, cw, ch) => { c.fillStyle = gradient(c, ch, [[0, '#f6c983'], [1, '#d98f56']]); c.fillRect(0, 0, cw, ch); c.fillStyle = '#b5653f'; c.fillRect(0, ch * 0.72, cw, ch); c.fillStyle = '#8c4a2c'; c.fillRect(cw * 0.12, ch * 0.5, cw * 0.44, ch * 0.24); c.fillStyle = '#3f7f80'; c.fillRect(cw * 0.1, ch * 0.58, cw * 0.48, ch * 0.16); c.fillStyle = '#fff0c4'; c.beginPath(); c.arc(cw * 0.76, ch * 0.24, cw * 0.09, 0, 7); c.fill(); c.fillStyle = '#efe3cb'; c.fillRect(cw * (0.2 + seed * 0.1), ch * 0.18, cw * 0.2, ch * 0.17); });
    lit(0, 1.7, 0, 2.7, 0); lit(-3.6, 1.7, 1.1, 1.4, 1);
    const teal = '#5aa3a0'; for (const [x, w] of [[-5.45, 1.7], [-1.8, 1.9], [3.6, 5.4]]) k.box(w, 4.7, 0.16, teal, { p: [x, 2.35, 0] }); k.box(1.9, 1.1, 0.16, teal, { p: [-3.6, 0.55, 0] }); k.box(1.9, 2.2, 0.16, teal, { p: [-3.6, 3.6, 0] }); k.box(1.9, 2.0, 0.16, teal, { p: [0, 3.7, 0] });
    for (const [x, w, y, h] of [[0, 1.7, 1.35, 2.7], [-3.6, 1.7, 1.8, 1.4]]) { for (const s of [-1, 1]) k.box(0.12, h, 0.24, '#efe3cb', { p: [x + s * w / 2, y, 0.04] }); k.box(w + 0.24, 0.13, 0.26, '#efe3cb', { p: [x, y + h / 2, 0.04] }); if (y > 1.5) { k.box(w + 0.3, 0.1, 0.34, '#efe3cb', { p: [x, y - h / 2, 0.08] }); for (let i = 1; i < 7; i++) k.cyl(0.014, 0.014, h, '#26352f', { p: [x - w / 2 + (w * i) / 7, y, 0.06] }, 5); } }
    for (const s of [-1, 1]) k.at({ p: [s * 0.86, 0, 0.1], r: [0, -s * 1.9, 0] }, () => { k.box(0.84, 2.6, 0.06, '#8c4a2c', { p: [-s * 0.42, 1.32, 0] }); for (let i = 0; i < 14; i++) k.box(0.66, 0.1, 0.04, '#a55d3a', { p: [-s * 0.42, 0.35 + i * 0.155, 0.04], r: [0.5, 0, 0] }); });
    for (const [y, n] of [[0.5, 5], [1.0, 6], [1.5, 5]]) { k.soft(2.5, 0.05, 0.4, 0.015, '#7a4c2b', { p: [2.9, y, 0.35] }); for (let i = 0; i < n; i++) k.plant([1.9 + (2.1 * i) / (n - 1), y + 0.03, 0.35], 0.42 + rnd() * 0.12, ['#b8573a', '#d9cdb4', '#c9893f'][i % 3], ['#3f7a45', '#5b9350', '#7aa257'][i % 3], 10, 0.4 + rnd() * 0.5); } for (const x of [1.7, 4.1]) k.box(0.05, 1.6, 0.4, '#7a4c2b', { p: [x, 0.8, 0.35] });
    k.at({ p: [-4.7, 0, 0.55], r: [0, 0, 0] }, () => { for (const x of [-0.55, 0.55]) { k.ring(0.33, 0.026, '#26262a', { p: [x, 0.36, 0] }); for (let i = 0; i < 6; i++) k.cyl(0.004, 0.004, 0.64, '#c9c5bb', { p: [x, 0.36, 0], r: [0, 0, i * 0.52] }, 4); } for (const pts of [[[-0.55, 0.36], [-0.12, 0.36]], [[-0.55, 0.36], [-0.2, 0.78]], [[-0.12, 0.36], [-0.22, 0.9]], [[-0.2, 0.78], [0.38, 0.8]], [[-0.12, 0.36], [0.38, 0.78]], [[0.55, 0.36], [0.36, 0.98]]]) k.line(pts.map(([x, y]) => [x, y, 0] as [number, number, number]), 0.02, '#c43a31', 3); k.soft(0.26, 0.06, 0.13, 0.025, '#3a2418', { p: [-0.24, 0.93, 0] }); k.line([[0.36, 0.98, -0.24], [0.3, 1.0, 0], [0.36, 0.98, 0.24]], 0.014, '#26262a', 6); k.soft(0.34, 0.22, 0.3, 0.03, '#c79a5c', { p: [0.62, 0.9, 0] }); });
  });
  lamp(g, '#ffc98a', 14, [0, 2.6, 4.6], 8); lamp(g, '#ffd2a0', 9, [-4.6, 2.7, 1.8], 7); lamp(g, '#ffd2a0', 9, [4.6, 2.7, 1.8], 7);
  against(g, k, 'w', (wall) => { // a bench under pictures and hanging pots
    k.soft(2.3, 0.08, 0.62, 0.03, '#8d6431', { p: [-1.2, 0.44, 0.55] }); k.soft(2.3, 0.5, 0.07, 0.03, '#8d6431', { p: [-1.2, 0.78, 0.26] }); for (const x of [-2.25, -0.15]) for (const z of [0.32, 0.8]) k.box(0.08, 0.44, 0.08, '#7a4c2b', { p: [x, 0.22, z] }); k.soft(2.2, 0.1, 0.56, 0.045, '#e3b04a', { p: [-1.2, 0.52, 0.56] }); k.soft(0.44, 0.4, 0.15, 0.07, '#d9713f', { p: [-1.95, 0.76, 0.42], r: [-0.2, 0, 0.1] }); k.soft(0.44, 0.4, 0.15, 0.07, '#efe3cb', { p: [-0.5, 0.76, 0.42], r: [-0.2, 0, -0.1] });
    ([[-2.0, 2.0, 0.62, 0.8, '#d9713f'], [-1.15, 2.2, 0.72, 0.55, '#e3b04a'], [-0.35, 1.95, 0.5, 0.66, '#8c3f55']] as const).forEach(([x, y, w, h, c], n) => picture(wall, k, x, y, w, h, '#efe3cb', (q, cw, ch) => { q.fillStyle = '#f7edd8'; q.fillRect(0, 0, cw, ch); q.fillStyle = c; q.beginPath(); q.arc(cw / 2, ch * 0.42, cw * 0.24, 0, 7); q.fill(); q.fillStyle = '#2f6a6b'; for (let i = 0; i < 5; i++) { q.save(); q.translate(cw / 2, ch * 0.95); q.rotate((i - 2) * 0.36); q.beginPath(); q.ellipse(0, -ch * 0.24, 9 + n * 2, ch * 0.24, 0, 0, 7); q.fill(); q.restore(); } }, 0, 0.22));
  });
  against(g, k, 'e', () => { // washing on a line, a water pot
    k.line([[-0.2, 2.35, 0.45], [1.4, 2.22, 0.45], [3.2, 2.35, 0.45]], 0.009, '#e8e0cc', 16); ([[0.3, 0.62, 0.8, '#e8e1f2'], [1.05, 0.5, 0.95, '#d9713f'], [1.75, 0.62, 0.7, '#efe3cb'], [2.5, 0.55, 0.9, '#8c3f55']] as const).forEach(([x, w, h, c]) => { k.soft(w, h, 0.03, 0.012, c, { p: [x, 2.24 - h / 2, 0.45], r: [0.03, 0, (x - 1.4) * -0.04] }); for (const s of [-1, 1]) k.box(0.022, 0.08, 0.03, '#c9893f', { p: [x + s * w * 0.35, 2.26, 0.45] }); });
    k.turned([[0, 0], [0.16, 0], [0.3, 0.24], [0.22, 0.46], [0.13, 0.52], [0.17, 0.58], [0, 0.55]], '#b8573a', { p: [0.4, 0, 0.6] }); k.soft(0.95, 0.42, 0.4, 0.03, '#7a4c2b', { p: [2.3, 0.21, 0.45] }); for (const [x, c] of [[2.05, '#c43a31'], [2.3, '#3f5d7f'], [2.55, '#e3b04a']] as const) { k.soft(0.1, 0.07, 0.25, 0.03, c, { p: [x - 0.055, 0.46, 0.45] }); k.soft(0.1, 0.07, 0.25, 0.03, c, { p: [x + 0.055, 0.46, 0.45] }); }
  });
  const cozy = air(g, 0.707, [0, 1, 3, 5, 6], '#ffe9c4', 20);
  // house walls: teal with shutters
  for (const s of [-1, 1]) {
    k.box(0.2, 5, 10.8, '#5aa3a0', { p: [s * 6.4, 2.5, 1.2] }); k.box(0.24, 0.9, 10.8, '#3c7a7a', { p: [s * 6.38, 0.45, 1.2] });
    k.at({ p: [s * 6.24, 0, -1.9], r: [0, (-s * Math.PI) / 2, 0] }, () => { k.box(1.9, 3, 0.1, '#efe3cb', { p: [0, 1.5, 0] }); for (const x of [-0.42, 0.42]) { k.box(0.8, 2.8, 0.08, '#8c4a2c', { p: [x, 1.42, 0.06] }); for (let i = 0; i < 15; i++) k.box(0.64, 0.1, 0.05, '#a55d3a', { p: [x, 0.35 + i * 0.16, 0.11], r: [0.5, 0, 0] }); } });
  }
  // string lights
  const drops: THREE.Vector3[] = [];
  for (const [x0, x1, y, z, sag] of [[-5.7, 0, 3.95, -4.05, 0.5], [0, 5.7, 3.95, -4.05, 0.5], [-6, 0.5, 4.3, -2, 0.85], [0.5, 6, 4.3, -2, 0.75]]) {
    const at = (f: number): [number, number, number] => [x0 + (x1 - x0) * f, y - Math.sin(f * Math.PI) * sag, z];
    k.line([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 0.012, '#2a2622', 30);
    for (let i = 1; i < 10; i++) { const p = at(i / 10); k.cyl(0.024, 0.024, 0.06, '#2a2622', { p: [p[0], p[1] - 0.04, p[2]] }, 6); k.bulb(0.052, '#ffdf9c', [p[0], p[1] - 0.11, p[2]]); drops.push(new THREE.Vector3(p[0], p[1] - 0.11, p[2])); }
  }
  drops.forEach((d, i) => { if (i % 2 === 0) halo(g, '#ffc873', 0.75, [d.x, d.y, d.z + 0.05], 0.4); });
  lamp(g, '#ffc47a', 11, [-3.2, 3.4, -2.6], 8); lamp(g, '#ffc47a', 11, [3.2, 3.4, -2.6], 8);

  // jungle of pots
  const green = ['#3f7a45', '#5b9350', '#2f6a4e', '#7aa257'], pots = ['#b8573a', '#d9cdb4', '#2f6062', '#c9893f', '#a5452f'];
  ([[-5.1, -3.6, 1.7, 0.95], [-4.2, -3.75, 1.05, 0.6], [-3.35, -3.85, 0.85, 0.75], [-5.4, -2.5, 1.2, 0.5], [3.7, -3.8, 0.95, 0.75], [4.5, -3.7, 1.25, 0.6], [5.3, -3.4, 1.85, 0.95], [5.45, -2.3, 1.05, 0.55], [2.95, -3.9, 0.7, 0.5]] as const)
    .forEach(([x, z, s, up], i) => k.plant([x, 0, z], s, pots[i % 5], green[i % 4], 15, up));
  for (const [x, c] of [[-1.9, '#d64a6a'], [-0.9, '#f3b13a'], [0.2, '#e8e1f2'], [1.3, '#d64a6a'], [2.1, '#f08a5a']] as const) { // railing planters
    k.soft(0.72, 0.2, 0.22, 0.05, '#a5452f', { p: [x, 1.2, -4.12] }); for (let i = 0; i < 9; i++) { k.leaf(0.2, 0.09, green[i % 4], { p: [x - 0.28 + i * 0.07, 1.3, -4.1], r: [-0.9 + rnd() * 0.7, i * 1.7, 0] }); if (i % 2) k.ball(0.048, c, { p: [x - 0.28 + i * 0.07, 1.43 + rnd() * 0.08, -4.08 + rnd() * 0.08] }, 7); }
  }
  for (const [x, z] of [[-3.1, -3.6], [2.9, -3.6]] as const) k.at({ p: [x, 3.15, z] }, () => { // hanging ferns
    for (let i = 0; i < 3; i++) k.line([[Math.sin(i * 2.1) * 0.18, 0.1, Math.cos(i * 2.1) * 0.18], [0, 1.2, 0]], 0.007, '#4a3a2a', 3);
    k.turned([[0, -0.1], [0.14, -0.08], [0.21, 0.1], [0, 0.1]], '#d9cdb4'); for (let i = 0; i < 18; i++) k.leaf(0.55 + rnd() * 0.2, 0.09, green[i % 4], { p: [0, 0.1, 0], r: [-0.35 + rnd() * 0.75, i * 2.4, 0], vary: 0.1 });
  });
  cat(k, '#d98b45', { p: [1.75, 0.02, -3.45], r: [0, -2.4, 0], s: 1.35 });

  // cane chairs
  eachSeat(k, (i) => {
    const cane = '#c79a5c', dark = '#9c7139', c = ['#2f6a6b', '#d9713f', '#e3b04a', '#8c3f55'][i % 4];
    k.cyl(0.36, 0.28, 0.34, cane, { p: [0, 0.2, 0] }, 18); for (const y of [0.05, 0.36]) k.ring(y < 0.1 ? 0.29 : 0.365, 0.024, dark, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
    for (let j = 0; j < 13; j++) { const a = Math.PI * (0.98 + (j / 12) * 1.04), h = 0.42 + Math.sin((j / 12) * Math.PI) * 0.24; k.cyl(0.013, 0.013, h, cane, { p: [Math.cos(a) * 0.37, 0.36 + h / 2, Math.sin(a) * 0.37], r: [0, 0, 0] }, 5); }
    k.line(Array.from({ length: 9 }, (_, j) => { const f = j / 8, a = Math.PI * (0.98 + f * 1.04); return [Math.cos(a) * 0.37, 0.78 + Math.sin(f * Math.PI) * 0.24, Math.sin(a) * 0.37] as [number, number, number]; }), 0.028, dark);
    k.ring(0.37, 0.018, dark, { p: [0, 0.58, 0], r: [-Math.PI / 2, 0, 0] }, Math.PI);
    cushion(k, 0.6, 0.12, 0.56, c, { p: [0, 0.42, 0.02] }); cushion(k, 0.46, 0.36, 0.13, i % 2 ? '#efe3cb' : c, { p: [0, 0.68, -0.25], r: [-0.15, 0, 0] });
  });
  // glass and cane table
  k.cyl(0.5, 0.72, 0.62, '#b88a4e', { p: [0, 0.33, 0] }, 24); for (const y of [0.05, 0.35, 0.62]) k.ring(0.74 - y * 0.34, 0.028, '#8d6431', { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
  k.cyl(1.3, 1.3, 0.05, '#7a4c2b', { p: [0, 0.68, 0] }, 48); k.ring(1.3, 0.036, '#b88a4e', { p: [0, 0.68, 0], r: [Math.PI / 2, 0, 0] });
  panel(g, 2.54, 2.54, paint(512, 512, (c) => { c.fillStyle = '#d2a968'; c.fillRect(0, 0, 512, 512); c.lineWidth = 3; for (let i = -512; i < 1024; i += 13) { c.strokeStyle = 'rgba(122,80,34,.42)'; c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 512, 512); c.stroke(); c.strokeStyle = 'rgba(255,226,170,.35)'; c.beginPath(); c.moveTo(i, 512); c.lineTo(i + 512, 0); c.stroke(); } }), { p: [0, 0.7065, 0], r: FLAT }, { round: true });
  for (const s of [0, 1, 3, 5, 6]) onTable(k, s, 0.707, () => { k.turned([[0, 0], [0.042, 0], [0.036, 0.05], [0.05, 0.11], [0.044, 0.11], [0.03, 0.05], [0, 0.012]], '#d5e4df', {}, 14); k.cyl(0.042, 0.034, 0.075, '#b06f38', { p: [0, 0.052, 0] }, 12); });
  onTable(k, 4, 0.707, () => { k.cyl(0.2, 0.16, 0.03, '#efe3cb', { p: [0, 0.015, 0] }); for (let i = 0; i < 9; i++) k.ball(0.055, '#c98535', { p: [Math.sin(i * 2.4) * 0.1, 0.06 + (i > 5 ? 0.05 : 0), Math.cos(i * 2.4) * 0.1], s: [1.1, 0.75, 0.9], vary: 0.12 }, 6); k.cyl(0.045, 0.035, 0.035, '#4c7a37', { p: [0.13, 0.05, 0.1] }, 12); });
  extras.balcony(g, k);
  k.finish();
  return {
    tableHeight: 0.707, seatHeight: 0.49, floor: false, background: '#22303f', door: [[0, 6.4], [0, 3.2]], bounce: 0.9,
    key: { color: '#ffe0b0', power: 30, from: [-0.6, 4.2, 0.8] }, sky: ['#c4d4ea', '#6a5546', 1.2],
    tick(t) { cozy(t); rain.forEach((r) => r(t)); },
  };
};
