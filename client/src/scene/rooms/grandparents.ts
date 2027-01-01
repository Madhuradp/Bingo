import * as THREE from 'three';
import { Kit, paint, panel, rng, rug, FLAT, contact } from '../kit.ts';
import { against, air, cat, ceiling, type BuildRoom, cushion, doorway, eachSeat, floor, gradient, halo, lamp, onTable, picture, view } from './common.ts';
import { shafts } from '../particles.ts';
import { plates } from '../table.ts';
import { basket, hangingPlant, shelf, trims } from './extras.ts';
import { grandma, grandpa, wool } from './family.ts';

const BUTTER = '#f1e2bd', GREEN = '#3f7f6a', TEAK = '#7a4a2c', CREAM = '#fff6e2', BRASS = '#d9a441';

/** An old photograph: two or three heads and shoulders, brown with age. */
const oldPhoto = (people: [number, number, string][], ground = '#d9bf94') => (c: CanvasRenderingContext2D, w: number, h: number) => {
  c.fillStyle = gradient(c, h, [[0, ground], [1, '#a98458']]); c.fillRect(0, 0, w, h);
  for (const [x, s, top] of people) { const r = w * 0.13 * s, y = h * (0.62 - s * 0.2); c.fillStyle = top; c.beginPath(); c.ellipse(x * w, y + r * 2.9, r * 1.75, r * 2.1, 0, Math.PI, 0); c.lineTo(x * w + r * 1.75, h); c.lineTo(x * w - r * 1.75, h); c.fill(); c.fillStyle = '#4a3020'; c.beginPath(); c.arc(x * w, y - r * 0.14, r * 1.1, 0, 7); c.fill(); c.fillStyle = '#d9ab7c'; c.beginPath(); c.ellipse(x * w, y + r * 0.12, r * 0.88, r, 0, 0, 7); c.fill(); c.fillStyle = '#4a3020'; for (const e of [-0.34, 0.34]) { c.beginPath(); c.arc(x * w + e * r, y + r * 0.08, r * 0.1, 0, 7); c.fill(); } c.strokeStyle = '#8a4a34'; c.lineWidth = r * 0.09; c.beginPath(); c.arc(x * w, y + r * 0.36, r * 0.27, 0.3, Math.PI - 0.3); c.stroke(); }
};

/** Summer holidays: everyone on the floor with the cards, Grandma and Grandpa in their chairs. */
export const grandparents: BuildRoom = (g) => {
  const k = new Kit(g, 151), rnd = k.random;
  // red oxide floor, polished by sixty years of feet, with a yellow line round it
  floor(g, paint(1024, 1024, (c, w) => { c.fillStyle = '#a14534'; c.fillRect(0, 0, w, w); const r = rng(8); for (let i = 0; i < 150; i++) { const x = r() * w, y = r() * w, s = 40 + r() * 130, q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, i % 2 ? 'rgba(196,96,70,.13)' : 'rgba(96,34,28,.12)'); q.addColorStop(1, 'rgba(120,50,40,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); } c.strokeStyle = 'rgba(70,22,18,.35)'; c.lineWidth = 3; c.strokeRect(0, 0, w, w); }, [7, 7]));
  k.side = 'mid'; for (const [w, d, x, z] of [[11.4, 0.07, 0, -3.95], [11.4, 0.07, 0, 5.55], [0.07, 9.5, -5.68, 0.8], [0.07, 9.5, 5.68, 0.8]] as const) k.box(w, 0.006, d, '#e9b95a', { p: [x, 0.004, z], of: 'plain' }); k.side = null;
  panel(g, 6.6, 6.6, paint(1024, 1024, rug([{ r: 1, fill: CREAM }, { r: 0.985, fill: '#2f6f73', motif: 'zig', n: 52, ink: CREAM }, { r: 0.9, fill: CREAM }, { r: 0.885, fill: '#e2a03c', motif: 'dot', n: 56, ink: '#a3353a' }, { r: 0.8, fill: '#a3353a', motif: 'petal', n: 36, ink: CREAM }, { r: 0.69, fill: CREAM }, { r: 0.675, fill: '#2f6f73', motif: 'petal', n: 30, ink: '#e9b95a' }, { r: 0.56, fill: '#c9743f' }])), { p: [0, 0.012, 0], r: FLAT }, { clear: true, round: true });

  // limewashed walls, green below
  const wall = (long: number) => paint(1024, 512, (c, w, h) => { const r = rng(long); c.fillStyle = BUTTER; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, s = 30 + r() * 100, q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, i % 2 ? 'rgba(255,246,214,.2)' : 'rgba(206,164,96,.12)'); q.addColorStop(1, 'rgba(230,200,140,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); } const m = h / 5; c.fillStyle = '#8fb59a'; c.fillRect(0, h - 1.12 * m, w, h); for (let i = 0; i < 40; i++) { const x = r() * w; c.fillStyle = `rgba(60,110,84,${r() * 0.07})`; c.fillRect(x, h - 1.12 * m, 20 + r() * 60, 1.12 * m); } c.fillStyle = '#a3353a'; c.fillRect(0, h - 1.16 * m, w, 0.05 * m); });
  panel(g, 12.6, 5, wall(12.6), { p: [0, 2.5, -4.6] }); panel(g, 11, 5, wall(11), { p: [-6.25, 2.5, 0.8], r: [0, Math.PI / 2, 0] }); panel(g, 11, 5, wall(11.1), { p: [6.25, 2.5, 0.8], r: [0, -Math.PI / 2, 0] });
  trims(k, ['w', 'e', 's'], g, TEAK, null);
  ceiling(g, paint(512, 512, (c, w, h) => { c.fillStyle = '#f6ead0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { c.fillStyle = '#7a4a2c'; c.fillRect(i * 128, 0, 26, h); c.fillStyle = 'rgba(60,30,14,.35)'; c.fillRect(i * 128 + 26, 0, 8, h); } }, [2.2, 1]), 4.95);

  // the window: green shutters, iron bars, the garden and its mango tree
  view(g, 2.7, 2.2, [0, 2.35, -4.56], (c, w, h) => {
    c.fillStyle = gradient(c, h, [[0, '#8fd0ee'], [0.6, '#dff2ee'], [1, '#fdf4d0']]); c.fillRect(0, 0, w, h); const r = rng(5); c.fillStyle = '#a5cc84'; c.beginPath(); c.ellipse(w * 0.3, h * 0.86, w * 0.6, h * 0.2, 0, 0, 7); c.fill(); c.fillStyle = '#86b766'; c.fillRect(0, h * 0.82, w, h);
    c.fillStyle = '#e9d3a0'; c.beginPath(); c.moveTo(w * 0.4, h); c.quadraticCurveTo(w * 0.42, h * 0.88, w * 0.3, h * 0.82); c.lineTo(w * 0.35, h * 0.82); c.quadraticCurveTo(w * 0.5, h * 0.88, w * 0.55, h); c.fill();
    c.fillStyle = '#7a5236'; c.beginPath(); c.moveTo(w * 0.7, h * 0.88); c.quadraticCurveTo(w * 0.73, h * 0.6, w * 0.66, h * 0.4); c.lineTo(w * 0.76, h * 0.4); c.quadraticCurveTo(w * 0.79, h * 0.65, w * 0.8, h * 0.88); c.fill();
    for (let i = 0; i < 170; i++) { const a = r() * 6.28, d = Math.sqrt(r()), x = w * 0.71 + Math.cos(a) * d * w * 0.3, y = h * 0.3 + Math.sin(a) * d * h * 0.25; c.fillStyle = ['#4f8f45', '#6cab52', '#3f7a3e', '#8cc05f'][i % 4]; c.beginPath(); c.ellipse(x, y, 17, 9, r() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < 9; i++) { const x = w * (0.5 + r() * 0.42), y = h * (0.28 + r() * 0.24); c.strokeStyle = '#4f7a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 16); c.lineTo(x, y); c.stroke(); c.fillStyle = i % 3 ? '#f7b63a' : '#e8913a'; c.beginPath(); c.ellipse(x, y + 8, 8, 11, 0.3, 0, 7); c.fill(); }
    for (let i = 0; i < 40; i++) { c.fillStyle = ['#e8574a', '#fff6e2', '#f0a0b4', '#f3c04a'][i % 4]; c.beginPath(); c.arc(r() * w * 0.62, h * (0.85 + r() * 0.12), 4.5, 0, 7); c.fill(); }
  });
  k.at({ p: [0, 2.35, -4.55] }, () => {
    for (const s of [-1, 1]) { k.soft(0.13, 2.5, 0.18, 0.03, TEAK, { p: [s * 1.42, 0, 0.06] }); k.soft(2.97, 0.13, 0.18, 0.03, TEAK, { p: [0, s * 1.18, 0.06] });
      k.at({ p: [s * 1.5, 0, 0.12], r: [0, -s * 0.42, 0] }, () => { k.box(0.72, 2.34, 0.05, GREEN, { p: [s * 0.36, 0, 0] }); for (let i = 0; i < 17; i++) k.box(0.56, 0.085, 0.03, '#5a9a82', { p: [s * 0.36, -1.0 + i * 0.125, 0.03], r: [0.5, 0, 0] }); }); }
    for (let i = 0; i < 9; i++) k.cyl(0.013, 0.013, 2.3, '#3b3f45', { p: [-1.12 + i * 0.28, 0, 0.04], of: 'metal' }, 6); for (const y of [-0.45, 0.45]) k.box(2.7, 0.03, 0.02, '#3b3f45', { p: [0, y, 0.04], of: 'metal' });
    k.soft(3.2, 0.1, 0.5, 0.03, '#e8d9b8', { p: [0, -1.26, 0.2] });
    // pickles in the sun, and a tulsi plant
    for (const [x, h, c, lid] of [[-0.95, 0.34, '#c9701f', '#a3353a'], [-0.66, 0.27, '#8f9a2c', '#e9b95a'], [-0.4, 0.3, '#b0402a', '#2f6f73']] as const) { k.turned([[0, 0.012], [0.094, 0.012], [0.104, 0.035], [0.104, h * 0.66], [0, h * 0.68]], c, { p: [x, -1.21, 0.24] }, 20); k.blown([[0, 0], [0.1, 0], [0.115, 0.03], [0.115, h * 0.74], [0.084, h * 0.88], [0.084, h * 0.95]], '#eefaf2', { p: [x, -1.21, 0.24] }); k.cyl(0.092, 0.092, 0.05, lid, { p: [x, -1.21 + h, 0.24], of: 'cloth' }, 16); k.add(new THREE.ConeGeometry(0.13, 0.05, 14, 1, true), lid, { p: [x, -1.23 + h, 0.24], of: 'cloth' }); }
    k.plant([0.9, -1.21, 0.24], 0.62, '#b8583a', '#5f9a4a', 20, 0.95); k.plant([0.42, -1.21, 0.22], 0.4, '#2f6f73', '#7fb35a', 14, 0.8);
  });
  // sunlight on the floor under it
  for (const [x, w] of [[-0.72, 1.15], [0.62, 1.15]] as const) panel(g, w, 1.5, paint(64, 64, (c) => { c.filter = 'blur(3px)'; c.fillStyle = 'rgba(255,226,150,.5)'; c.fillRect(6, 4, 52, 56); }), { p: [x + 0.5, 0.03, -3.55], r: [-Math.PI / 2, 0.0, 0] }, { lit: false, clear: true }).userData.side = 'mid';

  k.side = 'n';
  // a pendulum clock
  k.at({ p: [-2.95, 2.5, -4.5] }, () => { k.soft(0.62, 1.35, 0.2, 0.05, TEAK, { p: [0, 0, 0.1] }); k.add(new THREE.CylinderGeometry(0.44, 0.44, 0.2, 3, 1), TEAK, { p: [0, 0.78, 0.1], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.55], of: 'wood' }); for (const x of [-0.27, 0.27]) k.ball(0.05, BRASS, { p: [x, 0.74, 0.12], of: 'metal' }, 10); k.cyl(0.235, 0.235, 0.03, BRASS, { p: [0, 0.32, 0.2], r: [Math.PI / 2, 0, 0], of: 'metal' }, 28); k.cyl(0.205, 0.205, 0.035, CREAM, { p: [0, 0.32, 0.202], r: [Math.PI / 2, 0, 0], of: 'plain' }, 28); for (let i = 0; i < 12; i++) { const a = i * 0.5236; k.box(0.012, i % 3 ? 0.025 : 0.05, 0.006, '#2d2320', { p: [Math.sin(a) * 0.17, 0.32 + Math.cos(a) * 0.17, 0.222], r: [0, 0, -a], of: 'plain' }); } k.box(0.018, 0.1, 0.008, '#2d2320', { p: [0.035, 0.355, 0.225], r: [0, 0, -0.85], of: 'plain' }); k.box(0.012, 0.145, 0.008, '#2d2320', { p: [-0.03, 0.385, 0.227], r: [0, 0, 0.45], of: 'plain' }); k.soft(0.42, 0.6, 0.02, 0.008, '#3a2418', { p: [0, -0.28, 0.2] }); });
  // glass-fronted cabinet with the good plates and the dolls
  k.at({ p: [4.55, 0, -4.2] }, () => {
    k.soft(1.7, 0.85, 0.6, 0.03, TEAK, { p: [0, 0.48, 0] }); for (const s of [-1, 1]) { k.soft(0.72, 0.62, 0.03, 0.012, '#94603a', { p: [s * 0.4, 0.48, 0.31] }); k.ball(0.028, BRASS, { p: [s * 0.08, 0.5, 0.34], of: 'metal' }, 8); k.box(0.07, 1.6, 0.42, TEAK, { p: [s * 0.8, 1.7, -0.06] }); } k.box(1.66, 1.6, 0.03, '#5f8f7a', { p: [0, 1.7, -0.26] }); k.soft(1.8, 0.12, 0.54, 0.03, TEAK, { p: [0, 2.54, -0.04] }); k.add(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 28, 1, false, -Math.PI / 2, Math.PI), TEAK, { p: [0, 2.58, 0.16], r: [-Math.PI / 2, 0, 0], s: [1, 1, 0.42], of: 'wood' });
    for (const y of [0.92, 1.42, 1.95]) k.box(1.56, 0.035, 0.4, '#94603a', { p: [0, y, -0.06] });
    for (const s of [-1, 1]) { k.glass(new THREE.BoxGeometry(0.72, 1.54, 0.012), '#f2fbf8', { p: [s * 0.385, 1.7, 0.2] }); for (const x of [0.02, 0.75]) k.box(0.05, 1.6, 0.04, TEAK, { p: [s * x, 1.7, 0.2] }); }
    for (let i = 0; i < 5; i++) k.at({ p: [-0.6 + i * 0.3, 1.58, -0.18], r: [Math.PI / 2 - 0.14, 0, 0] }, () => { k.cyl(0.125, 0.125, 0.02, CREAM, { of: 'glaze' }, 22); k.ring(0.1, 0.009, ['#3f6fa8', '#a3353a'][i % 2], { p: [0, 0.012, 0], r: [Math.PI / 2, 0, 0], of: 'glaze' }); k.cyl(0.04, 0.04, 0.024, ['#3f6fa8', '#a3353a'][i % 2], { of: 'glaze' }, 12); });
    for (let i = 0; i < 6; i++) k.turned([[0, 0], [0.04, 0], [0.065, 0.07], [0.06, 0.07], [0, 0.02]], ['#d98aa0', CREAM, '#7fb0b8'][i % 3], { p: [-0.6 + i * 0.24, 0.94, 0.02] }, 14);
    for (const [x, c, c2] of [[-0.52, '#c9473f', '#f3c04a'], [-0.1, '#2f7f8a', '#e88aa0'], [0.34, '#8a4f9a', '#f3c04a']] as const) { k.add(new THREE.ConeGeometry(0.12, 0.26, 18), c, { p: [x, 2.1, 0], of: 'cloth' }); k.ball(0.062, '#c98d63', { p: [x, 2.27, 0] }, 12); k.ball(0.066, '#2b1c17', { p: [x, 2.285, -0.014] }, 12); k.ring(0.098, 0.012, c2, { p: [x, 2.02, 0], r: [Math.PI / 2, 0, 0], of: 'cloth' }); k.ball(0.03, c2, { p: [x, 2.35, -0.01] }, 8); }
    k.turned([[0, 0], [0.1, 0], [0.16, 0.12], [0.1, 0.24], [0.13, 0.32], [0, 0.3]], BRASS, { p: [-0.45, 2.6, -0.04] }); k.at({ p: [0.45, 2.6, -0.04] }, () => k.plant([0, 0, 0], 0.55, CREAM, '#5f9a4a', 14, 0.6));
  });
  k.plant([-5.35, 0, -3.95], 1.55, BRASS, '#4f8a45', 16, 0.95);
  k.side = null;
  const bob = new THREE.Group(); bob.position.set(-2.95, 2.4, -4.27); bob.userData.side = 'n'; g.add(bob); { const b = new Kit(bob, 4, false); b.cyl(0.008, 0.008, 0.36, BRASS, { p: [0, -0.18, 0], of: 'metal' }, 6); b.cyl(0.07, 0.07, 0.018, BRASS, { p: [0, -0.38, 0], r: [Math.PI / 2, 0, 0], of: 'metal' }, 20); b.finish(); }

  // behind Grandma: her sewing machine and everyone she loves
  against(g, k, 'w', (w) => {
    k.at({ p: [-1.35, 0, 0.45] }, () => { for (const s of [-1, 1]) { k.line([[s * 0.5, 0.03, 0.24], [s * 0.42, 0.4, 0], [s * 0.5, 0.74, 0.18]], 0.022, '#2b2f36', 10); k.line([[s * 0.5, 0.03, -0.24], [s * 0.42, 0.4, 0], [s * 0.5, 0.74, -0.18]], 0.022, '#2b2f36', 10); } k.ring(0.2, 0.016, '#2b2f36', { p: [0.4, 0.42, 0.04], r: [0, Math.PI / 2, 0], of: 'metal' }); k.box(0.6, 0.025, 0.28, '#2b2f36', { p: [0, 0.12, 0.04], r: [0.14, 0, 0], of: 'metal' }); k.soft(1.25, 0.06, 0.52, 0.02, '#94603a', { p: [0, 0.77, 0] });
      k.soft(0.62, 0.055, 0.22, 0.02, '#22262e', { p: [0, 0.83, 0], of: 'glaze' }); k.soft(0.13, 0.3, 0.13, 0.04, '#22262e', { p: [0.24, 1.0, 0], of: 'glaze' }); k.soft(0.58, 0.11, 0.12, 0.05, '#22262e', { p: [0.02, 1.13, 0], of: 'glaze' }); k.soft(0.1, 0.22, 0.11, 0.035, '#22262e', { p: [-0.23, 1.03, 0], of: 'glaze' }); k.box(0.3, 0.012, 0.004, '#e9b95a', { p: [0.02, 1.13, 0.062] }); k.ring(0.085, 0.017, '#c9d2dc', { p: [0.35, 1.08, 0], r: [0, Math.PI / 2, 0], of: 'metal' }); k.cyl(0.028, 0.028, 0.07, '#c9473f', { p: [0.1, 1.22, 0], of: 'cloth' }, 12); k.soft(0.46, 0.012, 0.42, 0.005, '#e88aa0', { p: [-0.36, 0.815, 0.09], of: 'cloth' }); k.soft(0.44, 0.24, 0.012, 0.005, '#e88aa0', { p: [-0.36, 0.7, 0.295], of: 'cloth' }); });
    const frames: [number, number, number, number, [number, number, string][], string][] = [[-1.4, 2.75, 1.0, 1.24, [[0.33, 1.25, '#6b4a34'], [0.68, 1.15, '#a3434a']], '#dcc398'], [-2.45, 3.05, 0.62, 0.72, [[0.5, 1.7, '#8a6a4a']], '#cbb284'], [-2.42, 2.2, 0.68, 0.56, [[0.25, 0.9, '#7a8a6a'], [0.52, 1.1, '#6b4a34'], [0.78, 0.8, '#a3434a']], '#d9c49c'], [-0.42, 3.1, 0.58, 0.7, [[0.5, 1.6, '#5f7f8a']], '#d9c49c'], [-0.38, 2.24, 0.66, 0.58, [[0.32, 1.1, '#c98a4a'], [0.68, 1.1, '#5f7f8a']], '#cbb284']];
    frames.forEach(([x, y, a, b, p, c], i) => picture(w, k, x, y, a, b, [BRASS, TEAK, '#4a2c1c'][i % 3], oldPhoto(p, c), (i % 2 ? 1 : -1) * 0.018));
    // marigolds round the wedding picture
    for (let i = 0; i <= 24; i++) { const f = i / 24, x = -1.4 + (f - 0.5) * 1.18; k.ball(0.042, ['#f08a24', '#f6bf32'][i % 2], { p: [x, 3.4 - Math.sin(f * Math.PI) * 0.17, 0.12], of: 'cloth' }, 8); } for (const s of [-1, 1]) for (let i = 1; i < 8; i++) k.ball(i === 7 ? 0.052 : 0.04, i === 7 ? '#5f8f4a' : ['#f08a24', '#f6bf32'][i % 2], { p: [-1.4 + s * 0.59, 3.4 - i * 0.075, 0.12], of: 'cloth' }, 8);
    // trunk with quilts
    k.at({ p: [2.6, 0, 0.55] }, () => { k.soft(1.45, 0.58, 0.68, 0.03, '#4f7f8a', { p: [0, 0.3, 0], of: 'metal' }); for (const x of [-0.45, 0.45]) k.box(0.06, 0.6, 0.7, '#33565f', { p: [x, 0.3, 0] }); k.soft(0.16, 0.14, 0.03, 0.01, BRASS, { p: [0, 0.46, 0.35], of: 'metal' }); ['#c9574a', '#e9b95a', '#3f7f6a', '#f3ead6'].forEach((c, i) => k.soft(1.1 - i * 0.05, 0.11, 0.56, 0.05, c, { p: [(i % 2) * 0.05, 0.65 + i * 0.105, 0], r: [0, (i % 2 ? 1 : -1) * 0.04, 0], of: 'cloth' })); });
    hangingPlant(k, [4.2, 4.6, 0.6], 0.95, '#b8583a', '#5f9a4a', 1.05); shelf(k, [2.6, 2.55, 0.05], 1.9, TEAK, 'books');
  });
  // behind Grandpa: his books, the radio, a map
  against(g, k, 'e', (w) => {
    k.at({ p: [2.55, 0, 0.36] }, () => { for (const x of [-0.78, 0.78]) k.box(0.07, 2.5, 0.42, TEAK, { p: [x, 1.25, 0] }); k.box(1.56, 2.5, 0.03, '#5a3420', { p: [0, 1.25, -0.2] }); for (let i = 0; i < 6; i++) { k.box(1.56, 0.05, 0.42, TEAK, { p: [0, 0.06 + i * 0.485, 0] }); if (i < 5) k.books([-0.74, 0.085 + i * 0.485, 0.04], 1.45); } k.soft(0.5, 0.34, 0.26, 0.05, '#c98a4a', { p: [-0.3, 2.68, 0], of: 'wood' }); k.box(0.24, 0.2, 0.01, '#f3e2b8', { p: [-0.38, 2.7, 0.132] }); for (const y of [2.63, 2.74]) k.cyl(0.032, 0.032, 0.025, '#3a2418', { p: [-0.14, y, 0.135], r: [Math.PI / 2, 0, 0] }, 12); k.ball(0.16, '#5f9ab8', { p: [0.4, 2.76, 0], of: 'glaze' }, 18); k.ring(0.185, 0.012, BRASS, { p: [0.4, 2.76, 0], r: [0, 0.4, 0], of: 'metal' }); k.cyl(0.05, 0.09, 0.05, BRASS, { p: [0.4, 2.54, 0], of: 'metal' }, 14); });
    picture(w, k, 0.35, 2.75, 1.25, 0.85, BRASS, (c, cw, ch) => { c.fillStyle = gradient(c, ch, [[0, '#f3d9a0'], [0.55, '#e8b08a'], [0.56, '#7fa8a0'], [1, '#4f7f7a']]); c.fillRect(0, 0, cw, ch); c.fillStyle = '#6f7f8f'; c.beginPath(); c.moveTo(0, ch * 0.56); c.lineTo(cw * 0.25, ch * 0.26); c.lineTo(cw * 0.42, ch * 0.44); c.lineTo(cw * 0.64, ch * 0.2); c.lineTo(cw, ch * 0.56); c.fill(); c.fillStyle = '#7a4a2c'; c.beginPath(); c.ellipse(cw * 0.5, ch * 0.76, cw * 0.14, ch * 0.05, 0, 0, Math.PI); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.moveTo(cw * 0.5, ch * 0.74); c.lineTo(cw * 0.5, ch * 0.42); c.lineTo(cw * 0.62, ch * 0.72); c.fill(); });
    picture(w, k, -0.85, 2.7, 0.62, 0.78, TEAK, oldPhoto([[0.5, 1.7, '#4f6f5a']], '#cbb284'), 0.02); hangingPlant(k, [-3.9, 4.6, 0.6], 0.85, CREAM, '#5f9a4a', 1);
    // an old daybed with bolsters
    k.at({ p: [-3.0, 0, 0.6] }, () => { k.soft(2.3, 0.14, 0.95, 0.04, TEAK, { p: [0, 0.42, 0] }); for (const x of [-1.05, 1.05]) for (const z of [-0.38, 0.38]) k.turned([[0, 0], [0.05, 0], [0.035, 0.1], [0.06, 0.2], [0.035, 0.32], [0.05, 0.4], [0, 0.4]], TEAK, { p: [x, 0, z], of: 'wood' }, 12); k.soft(2.24, 0.18, 0.9, 0.08, CREAM, { p: [0, 0.57, 0] }); for (let i = 0; i < 7; i++) k.soft(0.3, 0.02, 0.9, 0.009, ['#c9574a', '#2f7f8a', '#e9b95a'][i % 3], { p: [-0.93 + i * 0.31, 0.66, 0.012], of: 'cloth' }); for (let i = 0; i < 7; i++) k.soft(0.3, 0.3, 0.02, 0.009, ['#c9574a', '#2f7f8a', '#e9b95a'][i % 3], { p: [-0.93 + i * 0.31, 0.52, 0.465], of: 'cloth' }); for (const x of [-0.92, 0.92]) { k.pill(0.15, 0.55, '#a3353a', { p: [x, 0.82, 0], r: [Math.PI / 2, 0, 0] }); k.ring(0.152, 0.014, '#e9b95a', { p: [x, 0.82, 0.28], of: 'cloth' }); } });
  });
  // the way in, coats and walking sticks, and Grandma's kitchen shelf
  against(g, k, 's', (w) => {
    panel(w, 12.6, 5, wall(12.7), { p: [0, 2.5, 0] }); doorway(k, GREEN, TEAK, 0);
    for (let i = 0; i < 15; i++) { const f = i / 14; k.leaf(0.2, 0.09, '#5f9a4a', { p: [-0.66 + f * 1.32, 2.58 - Math.sin(f * Math.PI * 3) ** 2 * 0.05, 0.2], r: [1.4, 0, 0], vary: 0.12 }); if (i % 2) k.ball(0.045, '#f3a42c', { p: [-0.66 + f * 1.32, 2.57, 0.22], of: 'cloth' }, 8); }
    k.at({ p: [1.5, 0, 0.1] }, () => { k.soft(1.3, 0.12, 0.05, 0.02, TEAK, { p: [0, 1.95, 0.02] }); for (let i = 0; i < 4; i++) k.limb([[-0.45 + i * 0.3, 1.95, 0.04], [-0.45 + i * 0.3, 1.94, 0.13], [-0.45 + i * 0.3, 2.0, 0.16]], 0.013, 0.013, BRASS, 7); k.soft(0.42, 0.95, 0.12, 0.055, '#8a7a5a', { p: [-0.4, 1.48, 0.12] }); k.soft(0.34, 0.7, 0.09, 0.04, '#b0334a', { p: [0.16, 1.6, 0.12] }); k.add(new THREE.SphereGeometry(0.17, 18, 8, 0, 6.29, 0, 1.6), '#6b4a34', { p: [0.46, 1.99, 0.17], r: [1.2, 0, 0], of: 'cloth' }); k.limb([[0.72, 0.02, 0.2], [0.76, 0.6, 0.12], [0.8, 0.95, 0.07], [0.87, 1.0, 0.07], [0.9, 0.9, 0.07]], 0.018, 0.018, '#6b3f24', 8); });
    for (const [x, c] of [[1.05, '#a3353a'], [1.42, '#7a4a2c'], [1.79, '#2f7f8a']] as const) for (const s of [-1, 1]) k.soft(0.12, 0.05, 0.27, 0.022, c, { p: [x + s * 0.075, 0.03, 0.45], r: [0, s * 0.1, 0], of: 'cloth' });
    k.at({ p: [-3.4, 0, 0.45] }, () => { k.soft(2.0, 0.9, 0.6, 0.03, '#8fb59a', { p: [0, 0.46, 0], of: 'wood' }); for (const s of [-1, 1]) { k.soft(0.86, 0.68, 0.03, 0.012, '#a9c9ae', { p: [s * 0.47, 0.46, 0.305] }); k.ball(0.025, BRASS, { p: [s * 0.1, 0.5, 0.33], of: 'metal' }, 8); } k.soft(2.1, 0.06, 0.68, 0.02, TEAK, { p: [0, 0.94, 0] }); k.cyl(0.13, 0.12, 0.3, '#cfd6dc', { p: [-0.7, 1.12, 0], of: 'metal' }, 20); k.cyl(0.135, 0.135, 0.04, '#aeb8c2', { p: [-0.7, 1.28, 0], of: 'metal' }, 20); k.cyl(0.115, 0.105, 0.24, '#cfd6dc', { p: [-0.38, 1.09, 0.03], of: 'metal' }, 20); k.cyl(0.12, 0.12, 0.035, '#aeb8c2', { p: [-0.38, 1.22, 0.03], of: 'metal' }, 20);
      k.turned([[0, 0], [0.14, 0], [0.26, 0.12], [0.25, 0.13], [0.12, 0.02], [0, 0.02]], BRASS, { p: [0.45, 0.97, 0.02] }, 24); for (let i = 0; i < 7; i++) k.ball(0.085, ['#f3b43a', '#f0a02c', '#d9c04a'][i % 3], { p: [0.45 + Math.sin(i * 1.05) * (i ? 0.12 : 0), 1.11 + (i ? 0 : 0.09), 0.02 + Math.cos(i * 1.05) * (i ? 0.12 : 0)], s: [1, 0.85, 1.15], r: [0, i, 0] }, 14); });
    shelf(k, [-3.4, 1.95, 0.06], 2.0, TEAK, 'jars', ['#a3353a', '#e9b95a', '#2f7f8a', CREAM, '#cfd6dc']); shelf(k, [-3.4, 2.65, 0.06], 2.0, TEAK, 'jars', [BRASS, '#b8583a', CREAM, '#8fb59a']);
    k.plant([5.35, 0, 0.75], 1.4, '#b8583a', '#4f8a45', 15, 0.9);
  });

  // the two of them, a little apart so that nearly everyone can see one, whichever chair they have
  const people = ([['post-grandma', [-2.45, 0, -3.35], 0.55, grandma()], ['post-grandpa', [4.5, 0, -0.85], -1.38, grandpa()]] as const).map(([side, p, turn, who]) => {
    const spot = new THREE.Group(); spot.position.set(p[0], p[1], p[2]); spot.rotation.y = turn; spot.add(who.root); contact(spot, 1.7, 1.9, [0, 0.03, 0.05], 0.5);
    spot.userData = { side, centre: new THREE.Vector3(p[0], 1, p[2]), box: new THREE.Box3(new THREE.Vector3(p[0] - 0.6, 0, p[2] - 0.6), new THREE.Vector3(p[0] + 0.6, 2, p[2] + 0.6)) }; g.add(spot); return who;
  });
  k.side = 'post-wool'; k.at({ p: [-3.45, 0, -3.1] }, () => { basket(k, [0, 0, 0], 0.25, 0.24, '#c9995c', ['#f0a63c', '#3f8a8a', '#c9574a']); }); k.at({ p: [-3.5, 0, -1.75] }, () => wool(k, '#3f8a8a', 0.09)); k.line([[-3.5, 0.02, -1.75], [-3.3, 0.015, -2.0], [-3.35, 0.015, -2.25], [-3.1, 0.02, -2.5]], 0.007, '#3f8a8a', 16);
  cat(k, '#e0a05a', { p: [-3.55, 0.0, -1.15], r: [0, 0.5, 0], s: 1.05 });
  k.side = 'post-tea'; k.at({ p: [4.3, 0, -1.95] }, () => { k.cyl(0.33, 0.33, 0.045, TEAK, { p: [0, 0.62, 0] }, 28); k.turned([[0, 0], [0.2, 0], [0.06, 0.06], [0.045, 0.3], [0.08, 0.5], [0.05, 0.6], [0, 0.6]], TEAK, { of: 'wood' }, 16); k.cyl(0.27, 0.27, 0.008, CREAM, { p: [0, 0.648, 0], of: 'cloth' }, 24); for (let i = 0; i < 16; i++) k.ball(0.03, CREAM, { p: [Math.sin(i * 0.3927) * 0.27, 0.648, Math.cos(i * 0.3927) * 0.27], s: [1, 0.25, 1], of: 'cloth' }, 7); k.turned([[0, 0], [0.05, 0], [0.062, 0.1], [0.055, 0.1], [0, 0.03]], '#cfd6dc', { p: [0.12, 0.652, 0.1], of: 'metal' }, 16); k.cyl(0.054, 0.054, 0.004, '#a8683a', { p: [0.12, 0.735, 0.1], of: 'glaze' }, 14); k.soft(0.3, 0.2, 0.13, 0.035, '#a3353a', { p: [-0.06, 0.755, -0.08], r: [0, 0.3, 0], of: 'glaze' }); k.at({ p: [-0.06, 0.755, -0.08], r: [0, 0.3, 0] }, () => { k.cyl(0.062, 0.062, 0.01, '#e9d3a0', { p: [-0.07, 0, 0.068], r: [Math.PI / 2, 0, 0] }, 18); k.box(0.1, 0.03, 0.006, '#fff3c0', { p: [0.075, 0.04, 0.067] }); k.cyl(0.005, 0.005, 0.32, '#c9d2dc', { p: [0.12, 0.25, 0], r: [0, 0, -0.35], of: 'metal' }, 5); }); });
  // toys that nobody has put away
  k.side = null;
  const toys: [string, number, number, number, () => void][] = [
    ['train', 3.25, 3.0, 0.7, () => { [['#c9473f', 0], ['#e9b95a', 0.36], ['#2f7f8a', 0.7]].forEach(([c, x], i) => { k.soft(0.29, 0.12, 0.17, 0.03, c as string, { p: [x as number, 0.12, 0], of: 'glaze' }); for (const dx of [-0.09, 0.09]) for (const z of [-0.09, 0.09]) k.cyl(0.042, 0.042, 0.025, '#3a2418', { p: [(x as number) + dx, 0.045, z], r: [Math.PI / 2, 0, 0], of: 'glaze' }, 14); if (!i) { k.cyl(0.03, 0.03, 0.1, '#3a2418', { p: [-0.08, 0.22, 0] }, 12); k.soft(0.12, 0.13, 0.15, 0.02, '#a3353a', { p: [0.07, 0.23, 0], of: 'glaze' }); } else for (let j = 0; j < 3; j++) k.ball(0.042, ['#8fb59a', '#e88aa0', '#f3ead6'][j], { p: [(x as number) - 0.08 + j * 0.08, 0.2, 0], of: 'glaze' }, 10); }); }],
    ['blocks', -3.2, 3.15, 0.3, () => { for (const [x, y, z, c, r] of [[0, 0, 0, '#c9473f', 0.1], [0.24, 0, 0.05, '#e9b95a', -0.2], [0.11, 0.18, 0.02, '#2f7f8a', 0.25], [-0.32, 0, 0.2, '#8fb59a', 0.6], [0.5, 0, -0.16, '#e88aa0', 0.9]] as const) k.soft(0.18, 0.18, 0.18, 0.022, c, { p: [x, y + 0.09, z], r: [0, r, 0], of: 'glaze' }); }],
    ['tops', 3.35, 0.9, 0, () => { for (const [x, z, c, r] of [[0, 0, '#e88a3a', 0.5], [0.24, 0.17, '#3f8a6a', -0.7]] as const) k.at({ p: [x, 0.07, z], r: [r, 0, r] }, () => { k.turned([[0, -0.09], [0.012, -0.07], [0.085, 0.02], [0.08, 0.06], [0.03, 0.075], [0.02, 0.11], [0, 0.11]], c, {}, 18); k.ring(0.083, 0.008, CREAM, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0], of: 'glaze' }); }); }],
  ];
  for (const [n, x, z, r, draw] of toys) { k.side = `post-${n}`; k.at({ p: [x, 0, z], r: [0, r, 0] }, draw); } k.side = null;

  // fan on the ceiling
  const fan = new THREE.Group(); fan.position.set(0, 4.35, 0.4); fan.userData.side = 'top'; g.add(fan); { const f = new Kit(fan, 4, false); f.cyl(0.03, 0.03, 0.6, '#d9d3c4', { p: [0, 0.3, 0], of: 'metal' }, 8); f.turned([[0, -0.12], [0.12, -0.1], [0.17, 0], [0.12, 0.08], [0, 0.1]], CREAM, {}, 22); for (let i = 0; i < 3; i++) f.at({ r: [0, i * 2.094, 0] }, () => { f.soft(0.2, 0.012, 1.05, 0.006, TEAK, { p: [0, -0.02, 0.72], r: [0, 0, 0.16], of: 'wood' }); f.box(0.05, 0.015, 0.3, BRASS, { p: [0, -0.01, 0.2], of: 'metal' }); }); f.finish(); }

  eachSeat(k, (i) => { // cushions that Grandma covered herself
    const [a, b, c] = [['#c9574a', CREAM, '#e9b95a'], ['#2f7f8a', '#e9b95a', CREAM], ['#e2a03c', '#a3353a', CREAM], ['#6f9a6a', CREAM, '#c9574a']][i % 4];
    cushion(k, 0.96, 0.17, 0.88, a, { p: [0, 0.095, 0] }); k.soft(0.985, 0.03, 0.905, 0.014, b, { p: [0, 0.095, 0], of: 'cloth' });
    for (let j = 0; j < 9; j++) k.soft(0.2, 0.012, 0.18, 0.005, [b, c, a][(j + Math.floor(j / 3)) % 3], { p: [(j % 3 - 1) * 0.21, 0.181, (Math.floor(j / 3) - 1) * 0.19], vary: 0.05, of: 'cloth' });
  });
  // low teak table with a crochet cloth
  k.cyl(1.3, 1.3, 0.085, '#8a5230', { p: [0, 0.395, 0] }, 48); k.cyl(1.12, 1.08, 0.07, '#6b3f24', { p: [0, 0.325, 0] }, 40); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; k.turned([[0, 0], [0.06, 0], [0.085, 0.05], [0.045, 0.12], [0.09, 0.22], [0.07, 0.3], [0, 0.3]], '#8a5230', { p: [Math.sin(a) * 0.96, 0, Math.cos(a) * 0.96], of: 'wood' }, 14); }
  panel(g, 2.56, 2.56, paint(1024, 1024, (c, w) => {
    planksIn(c, w, rnd); c.translate(w / 2, w / 2); const R = w * 0.33;
    for (const [grow, col] of [[0, CREAM], [-0.011, '#2f7f7a']] as const) { c.fillStyle = col; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; c.beginPath(); c.arc(Math.cos(a) * R, Math.sin(a) * R, w * (0.041 + grow), 0, 7); c.fill(); } c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,246,226,.62)'; for (const [q, n, s] of [[1.0, 28, 0.013], [0.88, 40, 0.009], [0.7, 24, 0.014], [0.52, 24, 0.009], [0.34, 12, 0.013]] as const) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 6.283; c.beginPath(); c.ellipse(Math.cos(a) * R * q, Math.sin(a) * R * q, s * w * 1.35, s * w * 0.8, a, 0, 7); c.fill(); } c.strokeStyle = 'rgba(255,246,226,.5)'; c.lineWidth = 3; for (const q of [0.95, 0.79, 0.61, 0.43, 0.24]) { c.beginPath(); c.arc(0, 0, R * q, 0, 7); c.stroke(); }
  }), { p: [0, 0.4385, 0], r: FLAT }, { round: true });
  plates(k, 'grandparents', 0.438);
  onTable(k, 5, 0.438, () => { k.turned([[0, 0], [0.09, 0], [0.12, 0.04], [0.115, 0.17], [0.07, 0.2], [0.075, 0.235], [0, 0.235]], '#cfd6dc', { of: 'metal' }, 22); k.ring(0.08, 0.009, '#aeb8c2', { p: [0.13, 0.12, 0], of: 'metal' }); k.cyl(0.066, 0.066, 0.006, '#fbe3a4', { p: [0, 0.232, 0], of: 'glaze' }, 18); });
  onTable(k, 1, 0.438, () => { k.turned([[0, 0], [0.05, 0], [0.075, 0.06], [0.045, 0.13], [0.06, 0.16], [0, 0.14]], '#2f7f8a', {}, 18); for (let i = 0; i < 6; i++) { const a = i * 1.047, h = 0.24 + (i % 2) * 0.05; k.cyl(0.005, 0.005, 0.14, '#5f9a4a', { p: [Math.sin(a) * 0.03, 0.2, Math.cos(a) * 0.03], of: 'plain' }, 4); k.ball(0.035, ['#e8574a', '#f3c04a', '#fff6e2'][i % 3], { p: [Math.sin(a) * 0.05, h, Math.cos(a) * 0.05], s: [1, 0.7, 1], of: 'fur' }, 10); } });
  lamp(g, '#fff0dc', 10, [-3.9, 3.1, 3.6], 8); lamp(g, '#fff0dc', 10, [3.9, 3.1, 3.6], 8); lamp(g, '#fffaf0', 12, [0, 2.6, -3.4], 7); lamp(g, '#fff0dc', 6, [-1.9, 2.4, -2.3], 4.5); lamp(g, '#fff0dc', 7, [3.5, 2.5, -0.8], 4.5);
  halo(g, '#fff0c4', 4.6, [0, 2.4, -4.2], 0.2).userData.side = 'n';
  shafts(g, { p: [0, 2.35, -4.42], w: 2.6, h: 2.1, reach: [0.9, -2.3, 3.1], color: '#ffe2a0', power: 0.15 }).userData.side = 'n';
  const cozy = air(g, 0.44, [5], '#fff0c0', 60);
  k.finish();
  return {
    tableHeight: 0.4385, seatHeight: 0.25, floor: true, background: '#6b3b2a', door: [[0, 5.5], [0, 3.2]], bounce: 0.9,
    grade: { shadows: '#7f807d', lights: '#878075', vignette: 0.16 }, polish: 0.46,
    key: { color: '#fff6e8', power: 38, from: [-0.5, 4.2, -0.5] }, sky: ['#f2f6fb', '#a56a50', 1.05],
    tick(t) { cozy(t); people.forEach((p) => p.tick(t)); fan.rotation.y = -t * 1.7; bob.rotation.z = Math.sin(t * Math.PI) * 0.2; },
  };
};
function planksIn(c: CanvasRenderingContext2D, w: number, r: () => number) { c.fillStyle = '#9a5f38'; c.fillRect(0, 0, w, w); for (let i = 0; i < 110; i++) { c.strokeStyle = `rgba(70,34,16,${0.07 + r() * 0.15})`; c.lineWidth = 1 + r() * 4; const y = r() * w; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.33, y + 18, w * 0.66, y - 18, w, y + 6); c.stroke(); } }
