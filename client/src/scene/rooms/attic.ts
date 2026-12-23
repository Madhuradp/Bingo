import * as THREE from 'three';
import { Kit, paint, panel, planks, rug, FLAT } from '../kit.ts';
import { against, air, doorway, floorLamp, picture, type BuildRoom, cat, cushion, eachSeat, floor, gradient, halo, lamp, mug, onTable, view } from './common.ts';
import { extras } from './extras.ts';

/** Under the roof at night, with fairy lights and a round window full of moon. */
export const attic: BuildRoom = (g) => {
  const k = new Kit(g, 47), rnd = k.random;
  floor(g, paint(512, 512, planks('#8d6a55', '#3a2630', 8, 9), [7, 7]));
  panel(g, 6.4, 6.4, paint(512, 512, rug([{ r: 1, fill: '#e6cfd6' }, { r: 0.94, fill: '#6b4a7d', motif: 'dot', n: 40, ink: '#f0c56a' }, { r: 0.82, fill: '#e6cfd6' }, { r: 0.79, fill: '#3f4680', motif: 'petal', n: 24, ink: '#e6cfd6' }, { r: 0.65, fill: '#e08c78' }, { r: 0.62, fill: '#3f4680' }])), { p: [0, 0.012, 0], r: FLAT }, { clear: true, round: true });

  // end wall and sloping roof
  panel(g, 13, 7, paint(512, 512, planks('#7d6088', '#2b1c38', 12, 4), [2.5, 1.4]), { p: [0, 3.5, -4.6] });
  const slope = paint(512, 512, planks('#8a6a82', '#2b1c38', 9, 5), [4, 2.2]);
  const roof = 1.02; // angle
  for (const s of [-1, 1]) {
    k.box(0.12, 1.1, 17, '#6b5078', { p: [s * 6.15, 0.55, 3.7] });
    panel(g, 17, 8.2, slope, { p: [s * (6.15 - 4.1 * Math.cos(roof)), 1.1 + 4.1 * Math.sin(roof), 3.7], r: [0, (-s * Math.PI) / 2, 0] }).rotateX((Math.PI / 2 - roof)).userData.side = s < 0 ? 'w' : 'e';
    k.side = s < 0 ? 'w' : 'e';
    for (let i = 0; i < 6; i++) k.box(0.2, 8.4, 0.24, '#4c3246', { p: [s * (6.0 - 4.1 * Math.cos(roof)), 1.02 + 4.1 * Math.sin(roof), -4.3 + i * 2.6], r: [0, 0, s * (Math.PI / 2 - roof)] });
    k.side = null;
  }
  k.side = 'top'; for (let i = 0; i < 5; i++) k.box(5.4, 0.22, 0.24, '#4c3246', { p: [0, 5.0, -1.7 + i * 2.6] }); k.side = null;
  k.box(8.2, 0.26, 0.28, '#4c3246', { p: [0, 4.35, -4.3] });

  // the other end: records, a tent of blankets, a small door
  against(g, k, 's', (wall) => {
    panel(wall, 13, 7, paint(512, 512, planks('#7d6088', '#2b1c38', 12, 14), [2.5, 1.4]), { p: [0, 3.5, 0] });
    doorway(k, '#5c6ab0', '#e2c7ae', 0);
    k.at({ p: [-2.9, 0, 1.0] }, () => { // blanket fort
      for (const s of [-1, 1]) { k.box(1.9, 0.03, 1.55, ['#e6cfd6', '#b06a9a'][s < 0 ? 0 : 1], { p: [s * 0.52, 0.86, 0], r: [0, 0, -s * 1.02] }); k.cyl(0.028, 0.028, 2.2, '#8d6446', { p: [s * 0.55, 0.95, 0.72], r: [0, 0, s * 0.53] }, 7); }
      k.soft(1.6, 0.16, 1.4, 0.07, '#f0c56a', { p: [0, 0.08, 0] }); k.soft(0.5, 0.42, 0.18, 0.08, '#5c6ab0', { p: [-0.3, 0.36, -0.4], r: [-0.3, 0, 0.1] }); k.soft(0.46, 0.4, 0.17, 0.08, '#6fa394', { p: [0.25, 0.35, -0.38], r: [-0.3, 0, -0.15] });
      k.ball(0.14, '#b9814f', { p: [0.36, 0.3, 0.1] }); k.ball(0.11, '#b9814f', { p: [0.36, 0.5, 0.12] }); for (const x of [-0.08, 0.08]) k.ball(0.04, '#b9814f', { p: [0.36 + x, 0.59, 0.11] }, 7); k.ball(0.045, '#e9cfa8', { p: [0.36, 0.48, 0.21] }, 7);
    });
    k.at({ p: [2.7, 0, 0.45] }, () => { // record player and records
      k.soft(1.6, 0.62, 0.6, 0.04, '#e2c7ae', { p: [0, 0.34, 0] }); k.box(1.46, 0.5, 0.02, '#3b2740', { p: [0, 0.34, 0.295] }); for (let i = 0; i < 26; i++) k.box(0.035, 0.44, 0.4, ['#e08c78', '#f0c56a', '#5c6ab0', '#6fa394', '#e6cfd6'][i % 5], { p: [-0.66 + i * 0.053, 0.32, 0.09], r: [0, 0, (rnd() - 0.5) * 0.08], vary: 0.1 });
      k.soft(0.62, 0.12, 0.46, 0.03, '#a55d3a', { p: [-0.32, 0.71, 0] }); k.cyl(0.19, 0.19, 0.015, '#1c1720', { p: [-0.38, 0.78, 0] }, 28); k.cyl(0.06, 0.06, 0.018, '#e08c78', { p: [-0.38, 0.782, 0] }, 16); k.line([[-0.1, 0.8, -0.14], [-0.14, 0.82, 0.02], [-0.24, 0.8, 0.08]], 0.008, '#d9d2c8', 6);
      k.plant([0.45, 0.65, 0], 0.62, '#5c6ab0', '#6fae86', 14, 0.5);
    });
    ([[1.7, 2.2, 0.8, 1.05, '#e08c78'], [2.75, 2.35, 0.75, 0.75, '#5c6ab0'], [3.6, 1.9, 0.55, 0.7, '#6fa394']] as const).forEach(([x, y, w, h, c], n) => picture(wall, k, x, y, w, h, '#e2c7ae', (x2, cw, ch) => { x2.fillStyle = c; x2.fillRect(0, 0, cw, ch); x2.fillStyle = '#fff3cf'; if (n === 0) { x2.beginPath(); x2.arc(cw * 0.5, ch * 0.4, cw * 0.25, 0, 7); x2.fill(); x2.fillStyle = '#3f4680'; x2.beginPath(); x2.moveTo(0, ch); x2.lineTo(cw * 0.35, ch * 0.55); x2.lineTo(cw * 0.6, ch * 0.8); x2.lineTo(cw, ch * 0.6); x2.lineTo(cw, ch); x2.fill(); } else for (let i = 0; i < 14; i++) { x2.beginPath(); x2.arc((i * 71) % cw, (i * 47) % ch, 4 + (i % 3) * 3, 0, 7); x2.fill(); } }, (n - 1) * 0.03));
  });
  floorLamp(g, k, [-4.6, 0, 4.7], '#ffd1a0'); lamp(g, '#ffc387', 11, [-3.2, 2.4, 4.0], 7); lamp(g, '#ffc9a0', 9, [3.2, 2.6, 4.0], 7);
  // boxes, an old TV and a skylight under the slopes
  against(g, k, 'e', () => { for (const [x, y, w, c] of [[2.0, 0, 0.7, '#c39670'], [2.75, 0, 0.6, '#b58a62'], [2.3, 0.5, 0.55, '#d0a67e']] as const) { k.soft(w, 0.5, 0.52, 0.015, c, { p: [x, y + 0.25, 0.75], r: [0, x * 0.3, 0] }); k.box(0.09, 0.505, 0.525, '#e6d3b5', { p: [x, y + 0.25, 0.75], r: [0, x * 0.3, 0] }); } });
  against(g, k, 'w', () => { k.at({ p: [-1.6, 0, 1.0], r: [0, 0.2, 0] }, () => { k.soft(1.0, 0.42, 0.5, 0.03, '#8d6446', { p: [0, 0.21, 0] }); k.soft(0.82, 0.62, 0.5, 0.06, '#d9704f', { p: [0, 0.75, 0] }); k.glow(new THREE.BoxGeometry(0.5, 0.4, 0.02), '#7fc4d8', { p: [-0.1, 0.77, 0.25] }); k.box(0.12, 0.06, 0.022, '#f0c56a', { p: [-0.12, 0.72, 0.255] }); for (const y of [0.88, 0.76]) k.cyl(0.028, 0.028, 0.03, '#2e1c17', { p: [0.3, y, 0.26], r: [Math.PI / 2, 0, 0] }, 8); for (const s of [-1, 1]) k.cyl(0.008, 0.008, 0.5, '#d9d2c8', { p: [s * 0.13, 1.28, 0], r: [0, 0, -s * 0.5] }, 5); }); });
  const cozy = air(g, 0.5, [0, 2, 5, 7], '#e8d0ff');

  // round window
  view(g, 2.7, 2.7, [0, 2.65, -4.55], (c, w, h) => {
    c.fillStyle = gradient(c, h, [[0, '#131a44'], [0.6, '#343f82'], [1, '#8b6fa8']]); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,250,225,${0.35 + rnd() * 0.65})`; c.beginPath(); c.arc(rnd() * w, rnd() * h * 0.8, 0.8 + rnd() * 2, 0, 7); c.fill(); }
    const r = c.createRadialGradient(w * 0.62, h * 0.4, w * 0.1, w * 0.62, h * 0.4, w * 0.42); r.addColorStop(0, 'rgba(255,240,200,.6)'); r.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(w * 0.62, h * 0.4, w * 0.17, 0, 7); c.fill(); c.fillStyle = 'rgba(214,190,140,.5)'; for (const [x, y, s] of [[0.57, 0.36, 0.03], [0.67, 0.44, 0.04], [0.64, 0.31, 0.02]]) { c.beginPath(); c.arc(x * w, y * h, s * w, 0, 7); c.fill(); }
    c.fillStyle = '#1b1c40'; for (let i = 0; i < 7; i++) { const x = (i / 6) * w; c.beginPath(); c.moveTo(x - w * 0.1, h); c.lineTo(x, h * (0.76 + (i % 3) * 0.05)); c.lineTo(x + w * 0.1, h); c.fill(); c.fillRect(x + w * 0.02, h * 0.77, w * 0.025, h * 0.1); } c.fillStyle = '#ffd27a'; for (const x of [0.17, 0.5, 0.83]) c.fillRect(x * w, h * 0.93, 7, 8);
  }, [0, 0, 0], true);
  k.ring(1.38, 0.11, '#e2c7ae', { p: [0, 2.65, -4.48] }); k.box(0.07, 2.7, 0.08, '#e2c7ae', { p: [0, 2.65, -4.47] }); k.box(2.7, 0.07, 0.08, '#e2c7ae', { p: [0, 2.65, -4.47] });
  // window seat
  k.soft(4.2, 0.5, 0.95, 0.05, '#5d4056', { p: [0, 0.25, -4.1] }); cushion(k, 4.1, 0.2, 0.9, '#d98a7a', { p: [0, 0.58, -4.08] });
  ([[-1.6, '#f0c56a', 0.2], [-1.1, '#5c6ab0', -0.15], [1.5, '#e6cfd6', -0.2], [1.0, '#6fa394', 0.12]] as const).forEach(([x, c, r]) => cushion(k, 0.56, 0.54, 0.2, c, { p: [x, 0.92, -4.28], r: [-0.25, 0, r] }));
  cat(k, '#4a4650', { p: [0.15, 0.66, -4.0], r: [0, -1.7, 0], s: 1.25 });

  // fairy lights over the beams
  const twinkles: THREE.Sprite[] = [];
  const string = (a: [number, number, number], b: [number, number, number], sag: number, n: number) => {
    const at = (f: number): [number, number, number] => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * sag, a[2] + (b[2] - a[2]) * f];
    k.line([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(at), 0.008, '#33263a', 30);
    for (let i = 0; i <= n; i++) { const p = at(i / n); k.bulb(0.034, ['#ffe4a6', '#ffd3a0', '#fff0cc'][i % 3], p); if (i % 2 === 0) twinkles.push(halo(g, '#ffd08a', 0.46, p, 0.5)); }
  };
  string([-4.1, 4.4, -4.1], [0, 4.5, -4.1], 0.75, 15); string([0, 4.5, -4.1], [4.1, 4.4, -4.1], 0.75, 15);
  string([-5.2, 2.7, -4], [-3, 4.9, -1.5], 0.45, 11); string([5.2, 2.7, -4], [3, 4.9, -1.5], 0.45, 11); string([-3, 4.9, -1.5], [3, 4.9, -1.5], 0.9, 18);
  string([-5.3, 2.5, 5.6], [-4.9, 3.1, -3.6], 0.5, 18); string([5.3, 2.5, 5.6], [4.9, 3.1, -3.6], 0.5, 18);
  lamp(g, '#ffc387', 13, [-3, 3.4, -2.4], 8); lamp(g, '#ffc387', 13, [3, 3.4, -2.4], 8); lamp(g, '#94a6ff', 9, [0, 2.8, -3.6], 6);

  // left: shelves, books, guitar. right: telescope, trunk, plant
  k.at({ p: [-4.6, 0, -3.9] }, () => {
    k.box(1.7, 0.06, 0.4, '#e2c7ae', { p: [0, 0.05, 0] }); for (const y of [0.52, 1.0, 1.48]) k.box(1.7 - y * 0.35, 0.05, 0.4, '#e2c7ae', { p: [y * 0.17, y, 0] }); for (const x of [-0.8, 0.82]) k.box(0.06, x < 0 ? 0.55 : 1.5, 0.4, '#e2c7ae', { p: [x, x < 0 ? 0.28 : 0.75, 0] });
    const bright = ['#e08c78', '#f0c56a', '#5c6ab0', '#6fa394', '#e6cfd6', '#8a5a94']; k.books([-0.74, 0.08, 0.03], 1.45, [0, 0, 0], bright); k.books([-0.6, 0.55, 0.03], 1.1, [0, 0, 0], bright); k.books([-0.4, 1.03, 0.03], 0.7, [0, 0, 0], bright);
    k.turned([[0, 0], [0.09, 0], [0.13, 0.1], [0.06, 0.2], [0, 0.2]], '#6fa394', { p: [0.5, 1.5, 0] });
  });
  k.at({ p: [-3.35, 0, -3.95], r: [0, 0.25, 0] }, () => k.at({ r: [-0.2, 0, -0.1] }, () => { k.cyl(0.24, 0.24, 0.1, '#d08a45', { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0] }); k.cyl(0.185, 0.185, 0.1, '#d08a45', { p: [0, 0.63, 0], r: [Math.PI / 2, 0, 0] }); k.box(0.26, 0.3, 0.1, '#d08a45', { p: [0, 0.48, 0] }); k.cyl(0.075, 0.075, 0.104, '#2e1c17', { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] }); k.box(0.06, 0.8, 0.04, '#4a2c20', { p: [0, 1.1, 0.045] }); k.soft(0.1, 0.18, 0.045, 0.02, '#4a2c20', { p: [0, 1.56, 0.03] }); }));
  k.at({ p: [3.5, 0, -3.6], r: [0, 0.6, 0] }, () => { for (let i = 0; i < 3; i++) { const a = i * 2.09; k.line([[0, 1.15, 0], [Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42]], 0.022, '#6b4a30', 3); } k.at({ p: [0, 1.25, 0], r: [0.55, 0, 0] }, () => { k.cyl(0.075, 0.06, 0.95, '#d9b15d', { r: [Math.PI / 2, 0, 0] }, 16); k.cyl(0.092, 0.092, 0.12, '#3f4680', { p: [0, 0, 0.48], r: [Math.PI / 2, 0, 0] }, 16); k.cyl(0.04, 0.04, 0.16, '#3f4680', { p: [0, 0, -0.54], r: [Math.PI / 2, 0, 0] }, 12); }); });
  k.at({ p: [4.75, 0, -3.5], r: [0, -0.4, 0] }, () => { k.soft(1.15, 0.5, 0.7, 0.04, '#7d5236', { p: [0, 0.27, 0] }); k.add(new THREE.CylinderGeometry(0.35, 0.35, 1.15, 18, 1, false, 0, Math.PI), '#8d5f3f', { p: [0, 0.52, 0], r: [0, 0, Math.PI / 2] }); for (const x of [-0.4, 0.4]) k.box(0.08, 0.52, 0.73, '#c99a45', { p: [x, 0.27, 0] }); k.soft(0.14, 0.14, 0.05, 0.02, '#c99a45', { p: [0, 0.5, 0.36] }); });
  k.plant([5.45, 0, -2.4], 1.15, '#e08c78', '#5f9a7d', 14, 0.7);
  k.at({ p: [-5.35, 0, -2.4] }, () => { let y = 0; ['#5c6ab0', '#e08c78', '#f0c56a', '#6fa394', '#8a5a94'].forEach((c, i) => { k.soft(0.44 - i * 0.02, 0.075, 0.32, 0.01, c, { p: [0, y + 0.04, 0], r: [0, i * 0.35, 0] }); y += 0.078; }); k.cyl(0.1, 0.16, 0.2, '#f6e3bd', { p: [0, y + 0.3, 0] }); k.cyl(0.02, 0.05, 0.2, '#c99a45', { p: [0, y + 0.1, 0] }); });
  // paper stars and photos on the wall
  for (let i = 0; i < 9; i++) { const x = (i < 5 ? -3.7 + i * 0.42 : 1.9 + (i - 5) * 0.45), y = 2.05 + (i % 2) * 0.36 + (i % 3) * 0.12; k.box(0.3, 0.35, 0.015, '#fbf3e6', { p: [x, y, -4.56], r: [0, 0, (rnd() - 0.5) * 0.24] }); k.box(0.24, 0.23, 0.017, ['#e08c78', '#6fa394', '#5c6ab0', '#f0c56a'][i % 4], { p: [x, y + 0.03, -4.555], vary: 0.1 }); }

  eachSeat(k, (i) => { // bean bags
    const c = ['#e08c78', '#5c6ab0', '#f0c56a', '#6fa394', '#b06a9a', '#4f8fa8', '#d9704f', '#8a72b8'][i];
    k.ball(0.5, c, { p: [0, 0.2, -0.05], s: [1, 0.48, 0.98] }, 20); k.ball(0.4, c, { p: [0, 0.42, -0.34], s: [1.08, 0.86, 0.52] }, 18); k.ball(0.07, c, { p: [0, 0.77, -0.38] }, 8);
    k.ring(0.45, 0.012, '#ffffff', { p: [0, 0.22, -0.04], r: [Math.PI / 2, 0, 0], s: [1.09, 1.07, 1] });
  });
  // table: a big cable drum
  k.cyl(1.3, 1.3, 0.09, '#a87c5a', { p: [0, 0.455, 0] }, 48); k.cyl(0.55, 0.55, 0.38, '#8d6446', { p: [0, 0.23, 0] }, 24); k.cyl(1.05, 1.05, 0.07, '#8d6446', { p: [0, 0.04, 0] }, 40);
  panel(g, 2.54, 2.54, paint(512, 512, planks('#c39670', '#5d3d2b', 7, 12)), { p: [0, 0.5015, 0], r: FLAT }, { round: true });
  [[0, '#e08c78'], [2, '#5c6ab0'], [5, '#f0c56a'], [7, '#6fa394']].forEach(([s, c]) => onTable(k, s as number, 0.5, () => { mug(k, c as string, '#6b3f28'); for (let i = 0; i < 3; i++) k.soft(0.026, 0.02, 0.026, 0.008, '#fff6ec', { p: [Math.sin(i * 2) * 0.022, 0.112, Math.cos(i * 2) * 0.022] }); }));
  onTable(k, 4, 0.5, () => { k.turned([[0, 0], [0.11, 0], [0.18, 0.13], [0.165, 0.13], [0.1, 0.02], [0, 0.02]], '#e6cfd6'); for (let i = 0; i < 24; i++) k.ball(0.036, '#fbeec4', { p: [Math.sin(i * 2.4) * Math.sqrt(i) * 0.03, 0.13 + (1 - i / 24) * 0.05, Math.cos(i * 2.4) * Math.sqrt(i) * 0.03], vary: 0.05 }, 6); });
  extras.attic(g, k);
  k.finish();
  return {
    tableHeight: 0.5015, seatHeight: 0.38, floor: true, background: '#1f1730', door: [[0, 5.5], [0, 3.2]], bounce: 1.0,
    key: { color: '#ffd9ae', power: 34, from: [0.3, 4.4, 0.6] }, sky: ['#c7b4ee', '#4a2f45', 1.0],
    tick(t) { cozy(t); twinkles.forEach((s, i) => { s.material.opacity = 0.65 + Math.sin(t * 1.6 + i * 1.9) * 0.35; }); },
  };
};
