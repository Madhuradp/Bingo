import * as THREE from 'three';
import { drift, shafts } from '../particles.ts';
import { Kit, paint, panel, planks, rug, FLAT } from '../kit.ts';
import { against, air, ceiling, doorway, floorLamp, lights, picture, sofa, type BuildRoom, cushion, eachSeat, falling, floor, gradient, halo, lamp, onTable, view } from './common.ts';
import { plates, pot } from '../table.ts';
import { extras } from './extras.ts';

/** Log walls, a stone fireplace, a dog asleep in front of it. */
export const cabin: BuildRoom = (g) => {
  const k = new Kit(g, 11), rnd = k.random;
  floor(g, paint(512, 512, planks('#8a5a36', '#3b2113', 8), [7, 7]));
  panel(g, 6.6, 6.6, paint(512, 512, rug([
    { r: 1, fill: '#7d2c28', motif: 'zig', n: 40, ink: '#e7d3b0' }, { r: 0.88, fill: '#e7d3b0' }, { r: 0.85, fill: '#2f4b46', motif: 'petal', n: 26, ink: '#d99b4a' },
    { r: 0.72, fill: '#e7d3b0' }, { r: 0.69, fill: '#7d2c28', motif: 'zig', n: 26, ink: '#d99b4a' }, { r: 0.55, fill: '#5e211f' }]), undefined), { p: [0, 0.012, 0], r: FLAT }, { clear: true, round: true });

  // log walls
  const log = (len: number, p: [number, number, number], ry: number) => k.cyl(0.19, 0.19, len, '#a8764a', { p, r: [0, ry, Math.PI / 2], vary: 0.07 }, 12);
  for (let i = 0; i < 14; i++) {
    const y = 0.17 + i * 0.345;
    const inWindow = y > 1.05 && y < 2.95;
    if (!inWindow) log(13, [0, y, -4.6], 0);
    else { log(6.6, [-3.1, y, -4.6], 0); log(1.5, [5.75, y, -4.6], 0); }
    log(16, [-6.2, y, 3], Math.PI / 2); log(16, [6.2, y, 3], Math.PI / 2);
  }
  k.side = 'top';
  for (const x of [-4.2, -1.4, 1.4, 4.2]) k.box(0.28, 0.32, 11, '#7a4f2e', { p: [x, 4.6, 0.8] });
  k.side = null;
  ceiling(g, paint(512, 512, planks('#8f6238', '#3b2113', 9, 21), [3, 2.6]));

  // the way in: a door with a wreath, a deep sofa, a tall clock
  against(g, k, 's', (wall) => {
    for (let i = 0; i < 14; i++) { const y = 0.17 + i * 0.345; if (y < 2.4) for (const s of [-1, 1]) k.cyl(0.19, 0.19, 5.7, '#a8764a', { p: [s * 3.5, y, 0], r: [0, 0, Math.PI / 2], vary: 0.07 }, 10); else k.cyl(0.19, 0.19, 12.6, '#a8764a', { p: [0, y, 0], r: [0, 0, Math.PI / 2], vary: 0.07 }, 10); }
    k.at({ p: [0, 0, 0.12] }, () => { doorway(k, '#5f7a63', '#6b4326'); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; k.ball(0.062, '#3d5b3c', { p: [Math.cos(a) * 0.22, 1.75 + Math.sin(a) * 0.22, 0.14], vary: 0.12 }, 6); if (i % 4 === 0) k.ball(0.032, '#c43a31', { p: [Math.cos(a) * 0.22, 1.75 + Math.sin(a) * 0.22, 0.2] }, 6); } k.soft(1.3, 0.03, 0.7, 0.012, '#7a5a3a', { p: [0, 0.02, 0.55] }); });
    sofa(k, 2.9, '#7c4a3a', ['#e4d6bc', '#36594f', '#d99b4a', '#a63f36'], { p: [-3.35, 0, 0.3] });
    k.soft(0.95, 0.06, 1.0, 0.03, '#d9c7a3', { p: [-2.5, 0.62, 0.86], r: [0.08, 0, 0] }); for (let i = 0; i < 4; i++) k.box(0.96, 0.064, 0.05, '#a63f36', { p: [-2.5, 0.622 - (i - 1.5) * 0.02, 0.58 + i * 0.2], r: [0.08, 0, 0] });
    picture(wall, k, -4.1, 2.35, 0.7, 0.9, '#5b3820', (c, w, h) => { c.fillStyle = '#dfe6e0'; c.fillRect(0, 0, w, h); c.fillStyle = '#4b6b62'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(w * (0.1 + i * 0.2), h * 0.25 + (i % 2) * 24); c.lineTo(w * (0.24 + i * 0.2), h * 0.85); c.lineTo(w * (-0.04 + i * 0.2), h * 0.85); c.fill(); } }, 0.02, 0.22);
    picture(wall, k, -2.8, 2.45, 1.1, 0.75, '#5b3820', (c, w, h) => { c.fillStyle = gradient(c, h, [[0, '#f0c98a'], [1, '#c77a4e']]); c.fillRect(0, 0, w, h); c.fillStyle = '#5a4a58'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.3, h * 0.4); c.lineTo(w * 0.55, h * 0.75); c.lineTo(w * 0.75, h * 0.5); c.lineTo(w, h); c.fill(); }, -0.015, 0.22);
    k.at({ p: [2.0, 0, 0.42] }, () => { // clock
      k.soft(0.55, 2.2, 0.36, 0.04, '#6b3f24', { p: [0, 1.1, 0] }); k.soft(0.66, 0.16, 0.44, 0.04, '#5b3820', { p: [0, 0.08, 0] }); k.soft(0.68, 0.14, 0.44, 0.04, '#5b3820', { p: [0, 2.22, 0] }); k.cyl(0.21, 0.21, 0.03, '#f4ead2', { p: [0, 1.82, 0.19], r: [Math.PI / 2, 0, 0] }, 24); k.box(0.016, 0.14, 0.01, '#2d2320', { p: [0, 1.88, 0.21] }); k.box(0.1, 0.016, 0.01, '#2d2320', { p: [0.045, 1.82, 0.21] }); k.box(0.3, 0.95, 0.02, '#2d2320', { p: [0, 0.98, 0.18] }); k.cyl(0.085, 0.085, 0.02, '#d9a441', { p: [0.03, 0.72, 0.2], r: [Math.PI / 2, 0, 0] }, 16); k.cyl(0.008, 0.008, 0.62, '#d9a441', { p: [0.015, 1.05, 0.2], r: [0, 0, -0.04] }, 5);
    });
    for (const [x, r] of [[3.0, 0.09], [3.2, 0.05]]) k.soft(0.1, 2.1, 0.03, 0.014, '#c43a31', { p: [x, 1.05, 0.34], r: [-0.08, 0, r] }); // skis
    for (const [x, c] of [[1.15, '#5b4636'], [1.38, '#5b4636']] as const) { k.soft(0.15, 0.3, 0.17, 0.05, c, { p: [x, 0.15, 0.5] }); k.soft(0.15, 0.11, 0.32, 0.05, c, { p: [x, 0.06, 0.58] }); }
  });
  // fir tree and presents in the corner
  k.at({ p: [4.75, 0, 4.6] }, () => {
    k.cyl(0.09, 0.12, 0.5, '#5b3a22', { p: [0, 0.25, 0] }, 8); k.cyl(0.26, 0.2, 0.3, '#a63f36', { p: [0, 0.15, 0] }, 14);
    for (let l = 0; l < 6; l++) { const r = 1.02 - l * 0.155, y = 0.62 + l * 0.42; k.add(new THREE.ConeGeometry(r, 0.72, 14), '#2f5b43', { p: [0, y, 0], r: [0, l, 0], vary: 0.06 }); for (let i = 0; i < 9 - l; i++) { const a = (i / (9 - l)) * 6.283 + l * 0.7, q: [number, number, number] = [Math.sin(a) * r * 0.9, y - 0.27, Math.cos(a) * r * 0.9]; if (i % 2) k.ball(0.06, ['#d3423a', '#e9b949', '#dfe6ea'][(i + l) % 3], { p: q }, 9); else k.bulb(0.034, ['#ffd98a', '#ffb0a0', '#fff1c9'][(i + l) % 3], q); } }
    k.glow(new THREE.OctahedronGeometry(0.15), '#ffe08a', { p: [0, 3.22, 0], s: [1, 1.3, 0.5] });
    for (const [x, z, w, h, c, r] of [[-0.75, -0.55, 0.42, 0.3, '#d3423a', '#f1e4c8'], [-1.05, 0.05, 0.32, 0.38, '#f1e4c8', '#36594f'], [-0.35, -0.95, 0.36, 0.24, '#36594f', '#e9b949']] as const) { k.soft(w, h, w, 0.015, c, { p: [x, h / 2, z], r: [0, x * 2, 0] }); k.box(w + 0.01, h + 0.01, 0.06, r, { p: [x, h / 2, z], r: [0, x * 2, 0] }); k.box(0.06, h + 0.01, w + 0.01, r, { p: [x, h / 2, z], r: [0, x * 2, 0] }); k.ball(0.055, r, { p: [x, h + 0.03, z], s: [1.7, 0.8, 1] }, 8); }
  });
  halo(g, '#ffd08a', 3.6, [4.6, 1.7, 4.4], 0.28);
  // reading corner by a second window
  against(g, k, 'w', (wall) => {
    view(wall, 1.7, 1.7, [-2.1, 2.05, 0.2], (c, w, h) => { c.fillStyle = gradient(c, h, [[0, '#1a2f52'], [1, '#6f94b4']]); c.fillRect(0, 0, w, h); c.fillStyle = '#e8f1f6'; for (let i = 0; i < 60; i++) c.fillRect(rnd() * w, rnd() * h, 3, 3); c.fillStyle = '#27494a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(w * i * 0.2, h * 0.45 + (i % 3) * 20); c.lineTo(w * (i * 0.2 + 0.14), h); c.lineTo(w * (i * 0.2 - 0.14), h); c.fill(); } });
    for (const x of [-2.98, -2.1, -1.22]) k.box(0.1, 1.86, 0.16, '#5b3820', { p: [x, 2.05, 0.26] }); for (const y of [1.17, 2.05, 2.93]) k.box(1.86, 0.1, 0.16, '#5b3820', { p: [-2.1, y, 0.26] });
    k.at({ p: [-2.3, 0, 1.0], r: [0, 0.35, 0] }, () => { sofa(k, 1.15, '#36594f', ['#e4d6bc'], { p: [0, 0, -0.45] }); });
    k.cyl(0.26, 0.26, 0.04, '#7d5130', { p: [-3.35, 0.55, 0.75] }, 18); k.cyl(0.035, 0.05, 0.54, '#5b3820', { p: [-3.35, 0.27, 0.75] }, 8); k.books([-3.48, 0.57, 0.75], 0.24);
  });
  floorLamp(g, k, [-5.35, 0, 1.75], '#ffd9a0');
  lamp(g, '#ffcf95', 9, [-4.7, 1.9, 2.4], 7); lamp(g, '#ffd9a8', 10, [3.6, 2.6, 4.0], 8);
  against(g, k, 'e', (wall) => {
    picture(wall, k, 1.1, 2.2, 1.5, 1.0, '#5b3820', (c, w, h) => { c.fillStyle = '#f0e4c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8c6a48'; c.lineWidth = 2; for (let r = 1; r < 7; r++) { c.beginPath(); for (let a = 0; a < 6.4; a += 0.2) c.lineTo(w * 0.52 + Math.cos(a) * r * 17 * (1 + Math.sin(a * 3) * 0.16), h * 0.5 + Math.sin(a) * r * 11 * (1 + Math.cos(a * 2) * 0.13)); c.stroke(); } c.fillStyle = '#c43a31'; c.beginPath(); c.arc(w * 0.6, h * 0.4, 6, 0, 7); c.fill(); }, 0, 0.22);
    k.soft(1.7, 0.85, 0.5, 0.04, '#7d5130', { p: [1.1, 0.43, 0.5] }); for (const x of [0.68, 1.52]) for (const y of [0.25, 0.6]) { k.soft(0.74, 0.3, 0.03, 0.01, '#94643c', { p: [x, y, 0.76] }); k.ball(0.028, '#2d2320', { p: [x, y, 0.79] }, 7); }
    k.at({ p: [1.5, 0.86, 0.5] }, () => { k.soft(0.5, 0.26, 0.24, 0.05, '#b5463b', { p: [0, 0.14, 0] }); k.cyl(0.085, 0.085, 0.02, '#2d2320', { p: [-0.12, 0.14, 0.125], r: [Math.PI / 2, 0, 0] }); k.box(0.16, 0.1, 0.02, '#f4ead2', { p: [0.12, 0.17, 0.12] }); }); k.plant([0.7, 0.86, 0.5], 0.6, '#e4d6bc', '#4b7a4c', 12, 0.8);
  });
  lights(g, k, [-6, 4.2, 5.8], [0, 4.3, 5.9], 0.5, 14); lights(g, k, [0, 4.3, 5.9], [6, 4.2, 5.8], 0.5, 14);
  shafts(g, { p: [2.65, 1.98, -4.3], w: 4.5, h: 1.9, reach: [-0.9, -1.8, 2.4], color: '#9fbdf0', power: 0.05 }).userData.side = 'n';
  const cozy = air(g, 0.757, [5]);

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
    for (const [x, h] of [[-1.15, 0.3], [-0.98, 0.2], [1.12, 0.25]] as const) { k.cyl(0.05, 0.05, h, '#f1e4c8', { p: [x, 1.68 + h / 2, 0.36] }, 10); k.flame([x, 1.73 + h - 0.04, 0.36], 0.12); }
    for (let i = 0; i < 22; i++) { const x = -1.3 + (i / 21) * 2.6; k.ball(0.07, '#3d5b3c', { p: [x, 1.71 + rnd() * 0.05, 0.56], vary: 0.1 }, 6); if (i % 4 === 1) k.ball(0.038, '#c43a31', { p: [x, 1.77, 0.61] }, 7); }
    k.soft(0.95, 0.7, 0.05, 0.02, '#5b3820', { p: [0, 2.6, 0.38] }); k.box(0.82, 0.57, 0.02, '#c8d8d6', { p: [0, 2.6, 0.415] });
    k.add(new THREE.ConeGeometry(0.2, 0.34, 4), '#587b83', { p: [-0.12, 2.5, 0.42], s: [1, 1, 0.05] }); k.add(new THREE.ConeGeometry(0.15, 0.24, 4), '#7b9ca2', { p: [0.16, 2.45, 0.43], s: [1, 1, 0.05] });
    k.at({ p: [0.62, 1.68, 0.36] }, () => { // a snow globe
      k.turned([[0, 0], [0.11, 0], [0.115, 0.025], [0.085, 0.06], [0, 0.06]], '#7a4a2c', { of: 'wood' }, 22); k.cyl(0.085, 0.085, 0.02, '#f4f8fb', { p: [0, 0.066, 0], of: 'fur' }, 18); for (let i = 0; i < 3; i++) k.add(new THREE.ConeGeometry(0.045 - i * 0.011, 0.06, 10), '#3f7a5a', { p: [0, 0.1 + i * 0.034, 0], of: 'plain' });
      k.glass(new THREE.SphereGeometry(0.115, 26, 20), '#f2fbff', { p: [0, 0.155, 0] });
    });
    // log basket
    k.at({ p: [1.65, 0, 0.45] }, () => { k.cyl(0.3, 0.25, 0.34, '#a57c4c', { p: [0, 0.17, 0] }, 14); k.ring(0.3, 0.025, '#7d5b34', { p: [0, 0.34, 0], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 5; i++) k.cyl(0.065, 0.065, 0.55, '#7a5030', { p: [(i - 2) * 0.1, 0.42 + (i % 2) * 0.06, 0], r: [0.2, i, 0.15], vary: 0.06 }, 8); });
  });
  // the fire itself
  for (const [x, z, h, w] of [[-0.02, 0, 0.82, 0.3], [-0.27, 0.05, 0.56, 0.21], [0.25, 0.04, 0.62, 0.23], [0.1, 0.1, 0.42, 0.19]]) k.flame([-2.75 + x, 0.32, -3.58 + z], h, w);
  drift(g, 'embers', { n: 26, p: [-2.75, 0.5, -3.55], box: [1.1, 0.9, 0.3], size: 0.03, color: '#ffb45a', power: 3 }).userData.side = 'n';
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
  plates(k, 'cabin', 0.757); onTable(k, 5, 0.757, () => pot(k, '#b5463b'));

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
  extras.cabin(g, k);
  k.finish();

  return {
    tableHeight: 0.757, seatHeight: 0.53, floor: false, background: '#2a1a12', door: [[0, 5.4], [0, 3.2]], bounce: 0.95,
    grade: { shadows: '#75808e', lights: '#8a8073', contrast: 0.12, vignette: 0.17 }, polish: 0.52,
    key: { color: '#ffe3bd', power: 40, from: [0.4, 4.2, 0.6] }, sky: ['#ffdcb0', '#7a5236', 1.25],
    tick(t) {
      snow(t); cozy(t);
      const f = 1 + Math.sin(t * 11) * 0.06 + Math.sin(t * 17.3) * 0.05;
      fire.intensity = 22 * f; glow.scale.setScalar(3.4 * (0.97 + f * 0.03));
    },
  };
};
