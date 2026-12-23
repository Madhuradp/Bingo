import * as THREE from 'three';
import { Kit, paint, panel, rug, FLAT } from '../kit.ts';
import { against, air, ceiling, picture, type BuildRoom, cushion, eachSeat, floor, gradient, halo, lamp, onTable, view } from './common.ts';
import { extras } from './extras.ts';

const arch = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
  // scalloped arch, x,y = bottom centre
  c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * 0.58);
  c.quadraticCurveTo(x - w * 0.5, y - h * 0.76, x - w * 0.3, y - h * 0.76); c.quadraticCurveTo(x - w * 0.28, y - h * 0.9, x - w * 0.1, y - h * 0.9); c.lineTo(x, y - h);
  c.lineTo(x + w * 0.1, y - h * 0.9); c.quadraticCurveTo(x + w * 0.28, y - h * 0.9, x + w * 0.3, y - h * 0.76); c.quadraticCurveTo(x + w * 0.5, y - h * 0.76, x + w / 2, y - h * 0.58); c.lineTo(x + w / 2, y); c.closePath();
};

/** A Rajasthani sitting room: gaddis and bolsters around a low chowki. */
export const baithak: BuildRoom = (g) => {
  const k = new Kit(g, 23);
  // patterned stone floor
  floor(g, paint(256, 256, (c) => {
    c.fillStyle = '#d8b489'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#b0573a'; c.save(); c.translate(128, 128); c.rotate(Math.PI / 4); c.fillRect(-62, -62, 124, 124); c.fillStyle = '#e6cba4'; c.fillRect(-44, -44, 88, 88); c.restore();
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256]]) { c.fillStyle = '#2f5f63'; c.beginPath(); c.arc(x, y, 44, 0, 7); c.fill(); c.fillStyle = '#e6cba4'; c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill(); }
    c.fillStyle = '#b0573a'; for (let i = 0; i < 8; i++) { c.save(); c.translate(128, 128); c.rotate((i * Math.PI) / 4); c.beginPath(); c.ellipse(0, -20, 6, 15, 0, 0, 7); c.fill(); c.restore(); }
    c.strokeStyle = 'rgba(80,40,20,.35)'; c.strokeRect(0, 0, 256, 256);
  }, [24, 24]));
  panel(g, 6.8, 6.8, paint(1024, 1024, rug([
    { r: 1, fill: '#1f3a5f', motif: 'zig', n: 60, ink: '#e9b949' }, { r: 0.9, fill: '#e9b949' }, { r: 0.885, fill: '#a3242f', motif: 'petal', n: 44, ink: '#f4dcae' }, { r: 0.785, fill: '#a3242f', motif: 'dot', n: 60, ink: '#e9b949' },
    { r: 0.69, fill: '#e9b949' }, { r: 0.675, fill: '#1f3a5f', motif: 'petal', n: 32, ink: '#e07f3b' }, { r: 0.56, fill: '#a3242f' }])), { p: [0, 0.012, 0], r: FLAT }, { clear: true, round: true });

  // painted walls with niches
  const wall = (long: number, niches: number[]) => paint(2048, Math.round((2048 * 5) / long), (c, w, h) => {
    const m = w / long, Y = (y: number) => h - y * m;
    c.fillStyle = '#e2a04f'; c.fillRect(0, 0, w, h);
    c.fillStyle = gradient(c, h, [[0, 'rgba(130,50,20,.45)'], [0.6, 'rgba(130,50,20,0)']]); c.fillRect(0, 0, w, h);
    c.fillStyle = '#9d3b2c'; c.fillRect(0, Y(1.05), w, h);                         // lower band
    c.fillStyle = '#f3dcae'; c.fillRect(0, Y(1.17), w, 0.045 * m); c.fillRect(0, Y(1.05), w, 0.03 * m); c.fillRect(0, Y(4.1), w, 0.04 * m);
    for (let x = 0; x < w; x += 0.32 * m) {
      c.fillStyle = '#e9b949'; c.beginPath(); c.ellipse(x + 0.16 * m, Y(0.62), 0.05 * m, 0.1 * m, 0, 0, 7); c.fill();
      c.fillStyle = '#f3dcae'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + (0.16 + s * 0.07) * m, Y(0.55), 0.022 * m, 0.06 * m, s * 0.6, 0, 7); c.fill(); }
      c.fillStyle = '#9d3b2c'; c.beginPath(); c.moveTo(x, Y(4.1)); c.lineTo(x + 0.16 * m, Y(3.86)); c.lineTo(x + 0.32 * m, Y(4.1)); c.fill();
    }
    for (const n of niches) {
      const x = (n + long / 2) * m;
      c.fillStyle = '#f3dcae'; arch(c, x, Y(1.4), 1.22 * m, 1.98 * m); c.fill();
      c.fillStyle = '#7c2d25'; arch(c, x, Y(1.46), 1.02 * m, 1.76 * m); c.fill();
      c.save(); arch(c, x, Y(1.46), 1.02 * m, 1.76 * m); c.clip(); const r = c.createRadialGradient(x, Y(1.75), 0, x, Y(1.75), m); r.addColorStop(0, 'rgba(255,190,90,.95)'); r.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = r; c.fillRect(x - m, Y(3.4), 2 * m, 2.2 * m); c.restore();
      c.strokeStyle = '#2f5f63'; c.lineWidth = 0.035 * m; arch(c, x, Y(1.36), 1.34 * m, 2.1 * m); c.stroke();
    }
  });
  panel(g, 12.6, 5, wall(12.6, [-4.4, -2.5, 2.5, 4.4]), { p: [0, 2.5, -4.6] });
  panel(g, 11, 5, wall(11, [2.2]), { p: [-6.25, 2.5, 0.8], r: [0, Math.PI / 2, 0] });
  panel(g, 11, 5, wall(11, [-2.2]), { p: [6.25, 2.5, 0.8], r: [0, -Math.PI / 2, 0] });

  // the way in, a swing seat, chests and a mirror
  against(g, k, 's', (w) => {
    panel(w, 12.6, 5, wall(12.6, [-4.6, -2.6, 2.6, 4.6]), { p: [0, 2.5, 0] });
    k.at({ p: [0, 0, 0.05] }, () => { // carved double door
      for (const s of [-1, 1]) { k.soft(0.2, 2.9, 0.26, 0.04, '#5a2a14', { p: [s * 0.95, 1.45, 0.06] }); k.box(0.82, 2.6, 0.08, '#7a3f1f', { p: [s * 0.42, 1.32, 0.04] }); for (let y = 0; y < 5; y++) for (const x of [0.24, 0.6]) { k.soft(0.3, 0.42, 0.04, 0.015, '#8d4e28', { p: [s * x, 0.36 + y * 0.49, 0.09] }); k.ball(0.036, '#d9a441', { p: [s * x, 0.36 + y * 0.49, 0.115] }, 7); } k.ring(0.075, 0.014, '#d9a441', { p: [s * 0.12, 1.3, 0.12] }); }
      k.soft(2.3, 0.3, 0.32, 0.05, '#5a2a14', { p: [0, 2.98, 0.08] }); for (let i = 0; i < 21; i++) k.ball(0.06, ['#f08a24', '#f6bf32'][i % 2], { p: [-1 + i * 0.1, 2.76 - Math.abs(Math.sin(i * 0.63)) * 0.12, 0.26] }, 7);
    });
    for (const x of [-4.6, -2.6, 2.6, 4.6]) { k.soft(1.15, 0.07, 0.3, 0.03, '#f0d6a6', { p: [x, 1.43, 0.12] }); k.turned([[0, 0], [0.11, 0], [0.05, 0.05], [0.13, 0.1], [0.09, 0.13], [0, 0.11]], '#d9a441', { p: [x, 1.46, 0.14] }); k.glow(new THREE.ConeGeometry(0.03, 0.12, 6), '#ffd98a', { p: [x, 1.66, 0.14] }); }
    k.at({ p: [3.5, 0, 0.75] }, () => { k.soft(1.5, 0.62, 0.7, 0.05, '#7a3f1f', { p: [0, 0.33, 0] }); k.soft(1.56, 0.12, 0.76, 0.05, '#8d4e28', { p: [0, 0.68, 0] }); for (const x of [-0.5, 0, 0.5]) { k.box(0.07, 0.7, 0.74, '#d9a441', { p: [x, 0.37, 0] }); k.ball(0.04, '#d9a441', { p: [x, 0.5, 0.39] }, 7); } });
    k.plant([-3.6, 0, 0.8], 1.5, '#2f5f63', '#4f7a3a', 14, 0.9); k.plant([5.2, 0, 0.9], 1.7, '#a3242f', '#5d8a45', 14, 0.95);
  });
  against(g, k, 'w', () => { // jhoola: a swing seat on brass chains
    k.at({ p: [-1.9, 0, 1.15] }, () => {
      k.soft(1.9, 0.09, 0.75, 0.04, '#6d3519', { p: [0, 0.5, 0] }); k.soft(1.84, 0.14, 0.7, 0.06, '#1f5f6b', { p: [0, 0.6, 0] }); k.soft(1.84, 0.62, 0.08, 0.03, '#6d3519', { p: [0, 0.85, -0.36] }); for (let i = 0; i < 9; i++) k.cyl(0.02, 0.02, 0.5, '#d9a441', { p: [-0.8 + i * 0.2, 0.83, -0.31] }, 6);
      for (const x of [-0.92, 0.92]) for (const z of [-0.33, 0.33]) for (let i = 0; i < 24; i++) k.ring(0.034, 0.011, '#d9a441', { p: [x, 0.62 + i * 0.17, z * (1 - i * 0.012)], r: [0, i % 2 ? Math.PI / 2 : 0, 0], s: [0.8, 1.9, 1] });
      for (const [x, c] of [[-0.68, '#e9b949'], [-0.3, '#c23b3a'], [0.62, '#e07f3b']] as const) k.soft(0.42, 0.4, 0.16, 0.075, c, { p: [x, 0.86, -0.18], r: [-0.25, 0, x * 0.2] });
    });
    k.at({ p: [-4.3, 0, 0.6] }, () => { k.turned([[0, 0], [0.2, 0], [0.34, 0.3], [0.2, 0.62], [0.24, 0.72], [0, 0.66]], '#a5452f'); for (let i = 0; i < 7; i++) k.leaf(1.1, 0.09, '#c9a15a', { p: [0, 0.68, 0], r: [-1.25 + (i % 3) * 0.12, i * 0.9, 0] }); });
  });
  against(g, k, 'e', (w) => {
    k.ring(0.52, 0.09, '#d9a441', { p: [1.4, 2.1, 0.06] }); for (let i = 0; i < 18; i++) k.ball(0.05, i % 2 ? '#2f8a8a' : '#c23b3a', { p: [1.4 + Math.cos(i * 0.349) * 0.66, 2.1 + Math.sin(i * 0.349) * 0.66, 0.05] }, 7);
    panel(w, 0.98, 0.98, paint(64, 64, (c) => { c.fillStyle = gradient(c, 64, [[0, '#f3d9a8'], [0.5, '#c98f5a'], [1, '#8a4a30']]); c.fillRect(0, 0, 64, 64); }), { p: [1.4, 2.1, 0.07] }, { round: true });
    k.soft(1.7, 0.5, 0.5, 0.04, '#6d3519', { p: [1.4, 0.45, 0.4] }); for (const x of [0.7, 2.1]) k.cyl(0.05, 0.035, 0.22, '#542610', { p: [x, 0.11, 0.4] }, 8); for (let i = 0; i < 4; i++) k.soft(0.36, 0.36, 0.03, 0.01, ['#c23b3a', '#2f5f8a'][i % 2], { p: [0.8 + i * 0.4, 0.45, 0.66] });
    k.at({ p: [1.0, 0.7, 0.4] }, () => { k.ball(0.17, '#d9a441', { p: [0, 0.2, 0], s: [1, 0.9, 1] }); k.cyl(0.05, 0.1, 0.1, '#d9a441', { p: [0, 0.04, 0] }); k.cyl(0.035, 0.05, 0.12, '#d9a441', { p: [0, 0.38, 0] }); }); k.at({ p: [1.8, 0.7, 0.4] }, () => { for (let i = 0; i < 4; i++) k.soft(0.4 - i * 0.03, 0.06, 0.3, 0.012, ['#a3242f', '#1f5f6b', '#e9b949', '#7a2f63'][i], { p: [0, 0.03 + i * 0.062, 0], r: [0, i * 0.2, 0] }); });
    picture(w, k, 3.6, 2.15, 0.9, 1.2, '#7a3f1f', (c, cw, ch) => { c.fillStyle = '#f3dcae'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#2f5f63'; c.beginPath(); c.ellipse(cw * 0.45, ch * 0.62, cw * 0.2, ch * 0.12, 0.2, 0, 7); c.fill(); for (let i = 0; i < 11; i++) { c.save(); c.translate(cw * 0.5, ch * 0.55); c.rotate(-1.3 + i * 0.2); c.fillStyle = ['#2f8a8a', '#1f3a5f'][i % 2]; c.beginPath(); c.ellipse(0, -ch * 0.3, 9, 46, 0, 0, 7); c.fill(); c.fillStyle = '#e9b949'; c.beginPath(); c.arc(0, -ch * 0.42, 7, 0, 7); c.fill(); c.restore(); } });
  });
  ceiling(g, paint(512, 512, (c, w, h) => { c.fillStyle = '#7a3f1f'; c.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = '#a3242f'; c.fillRect(x * 128 + 10, y * 128 + 10, 108, 108); c.fillStyle = '#e9b949'; for (let i = 0; i < 8; i++) { c.save(); c.translate(x * 128 + 64, y * 128 + 64); c.rotate(i * 0.785); c.beginPath(); c.ellipse(0, -26, 7, 17, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#1f5f6b'; c.beginPath(); c.arc(x * 128 + 64, y * 128 + 64, 12, 0, 7); c.fill(); } }, [2.4, 2]), 4.95);
  lamp(g, '#ffbd70', 12, [-3.8, 3.0, 3.6], 8); lamp(g, '#ffbd70', 12, [3.8, 3.0, 3.6], 8);
  const cozy = air(g, 0.44, [0, 2, 3, 5, 7]);

  // jharokha
  view(g, 1.75, 2.35, [0, 2.2, -4.56], (c, w, h) => {
    c.fillStyle = gradient(c, h, [[0, '#33406f'], [0.45, '#a55f7c'], [0.75, '#f2a25c'], [1, '#ffd592']]); c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(w * 0.32, h * 0.7, w * 0.085, 0, 7); c.fill();
    c.fillStyle = '#6d3a4f'; c.fillRect(0, h * 0.84, w, h); for (const [x, s] of [[0.2, 0.12], [0.55, 0.19], [0.85, 0.11]]) { c.beginPath(); c.arc(x * w, h * 0.84, s * w, Math.PI, 0); c.fill(); c.fillRect(x * w - s * w, h * 0.84, 2 * s * w, h); c.fillRect(x * w - 2, h * 0.84 - s * w * 1.6, 4, s * w); }
  });
  k.at({ p: [0, 0, -4.45] }, () => {
    for (const x of [-0.98, 0.98]) { k.cyl(0.075, 0.075, 2.2, '#f0d6a6', { p: [x, 2.15, 0.12] }, 12); for (const y of [1.08, 3.25]) k.ball(0.115, '#f0d6a6', { p: [x, y, 0.12], s: [1, 0.6, 1] }); }
    k.soft(2.4, 0.16, 0.5, 0.05, '#f0d6a6', { p: [0, 0.98, 0.18] }); k.soft(2.1, 0.22, 0.36, 0.05, '#dcb67d', { p: [0, 0.8, 0.12] });
    for (const x of [-0.7, 0, 0.7]) k.add(new THREE.ConeGeometry(0.15, 0.3, 10), '#dcb67d', { p: [x, 0.55, 0.12], r: [Math.PI, 0, 0] });
    k.ring(0.93, 0.075, '#f0d6a6', { p: [0, 3.0, 0.1], s: [1, 0.72, 1] }, Math.PI);
    k.soft(2.7, 0.13, 0.62, 0.05, '#f0d6a6', { p: [0, 3.78, 0.2] }); k.add(new THREE.SphereGeometry(0.62, 20, 8, 0, 7, 0, Math.PI / 2), '#dcb67d', { p: [0, 3.84, 0.1], s: [1.5, 0.75, 0.5] });
    for (let i = 0; i < 9; i++) k.box(0.035, 0.5, 0.035, '#f0d6a6', { p: [-0.8 + i * 0.2, 1.3, 0.12] }); k.soft(1.9, 0.06, 0.09, 0.02, '#f0d6a6', { p: [0, 1.57, 0.12] });
  });
  // niche pots and lamps
  const brass = '#d9a441';
  const niche: [number, number][] = [[-4.4, 0], [-2.5, 1], [2.5, 2], [4.4, 0]];
  niche.forEach(([x, kind]) => k.at({ p: [x, 1.46, -4.38] }, () => {
    k.soft(1.15, 0.07, 0.42, 0.03, '#f0d6a6', { p: [0, -0.03, 0] });
    if (kind === 0) { k.turned([[0, 0], [0.13, 0], [0.05, 0.07], [0.04, 0.35], [0.16, 0.42], [0.18, 0.47], [0, 0.45]], brass); for (let i = 0; i < 3; i++) k.glow(new THREE.ConeGeometry(0.03, 0.11, 6), '#ffd98a', { p: [Math.sin(i * 2.1) * 0.12, 0.53, Math.cos(i * 2.1) * 0.12] }); }
    if (kind === 1) { k.turned([[0, 0], [0.12, 0], [0.26, 0.2], [0.22, 0.4], [0.09, 0.5], [0.13, 0.6], [0.1, 0.6], [0, 0.5]], '#2f5f8a'); k.ring(0.255, 0.02, '#f3dcae', { p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0] }); }
    if (kind === 2) { k.turned([[0, 0], [0.14, 0], [0.24, 0.16], [0.16, 0.34], [0.08, 0.42], [0.15, 0.52], [0, 0.46]], brass); for (let i = 0; i < 5; i++) k.pill(0.012, 0.3, '#5d7c3c', { p: [Math.sin(i * 1.3) * 0.07, 0.62, Math.cos(i * 1.3) * 0.05], r: [0, 0, (i - 2) * 0.17] }); for (let i = 0; i < 5; i++) k.ball(0.075, i % 2 ? '#f08a24' : '#f6bf32', { p: [(i - 2) * 0.12, 0.82 + (i % 2) * 0.1, 0.04] }, 8); }
  }));
  // marigold strings across the wall
  const toran = (x0: number, x1: number, y: number, z: number, drop: number) => { const n = Math.round((x1 - x0) / 0.095); for (let i = 0; i <= n; i++) { const f = i / n; k.ball(0.058, ['#f08a24', '#f6bf32', '#f08a24', '#e8641b'][i % 4], { p: [x0 + (x1 - x0) * f, y - Math.sin(f * Math.PI) * drop, z], s: [1, 0.85, 1] }, 7); } };
  toran(-6.1, -3.45, 4.4, -4.42, 0.42); toran(-3.45, -1.5, 4.4, -4.42, 0.36); toran(1.5, 3.45, 4.4, -4.42, 0.36); toran(3.45, 6.1, 4.4, -4.42, 0.42);
  for (const x of [-3.45, -1.5, 1.5, 3.45]) for (let i = 0; i < 8; i++) k.ball(i === 7 ? 0.075 : 0.055, i === 7 ? '#5d7c3c' : ['#f08a24', '#f6bf32'][i % 2], { p: [x, 4.36 - i * 0.095, -4.4] }, 7);

  // brass lanterns
  const lantern = (x: number, y: number, z: number, s: number) => k.at({ p: [x, y, z], s }, () => {
    k.cyl(0.012, 0.012, 3, '#7d5a24', { p: [0, 1.85, 0] }, 5); k.turned([[0, 0.4], [0.05, 0.36], [0.2, 0.22], [0.24, 0.2], [0.24, 0.17]], brass); k.turned([[0.24, -0.15], [0.2, -0.2], [0.06, -0.3], [0, -0.38]], brass);
    for (let i = 0; i < 8; i++) k.cyl(0.014, 0.014, 0.34, brass, { p: [Math.sin((i * Math.PI) / 4) * 0.225, 0.01, Math.cos((i * Math.PI) / 4) * 0.225] }, 5);
    k.glow(new THREE.CylinderGeometry(0.19, 0.19, 0.31, 16), '#ffca70', { p: [0, 0.01, 0] });
  });
  lantern(0, 2.95, -0.9, 1); lantern(-4.3, 2.95, -2.7, 0.75); lantern(4.3, 2.95, -2.7, 0.75);
  lantern(-3.9, 2.95, 4.3, 0.75); lantern(3.9, 2.95, 4.3, 0.75); halo(g, '#ffb14e', 1.7, [-3.9, 2.95, 4.1], 0.5); halo(g, '#ffb14e', 1.7, [3.9, 2.95, 4.1], 0.5);
  halo(g, '#ffb14e', 2.3, [0, 2.95, -0.6], 0.55); halo(g, '#ffb14e', 1.7, [-4.3, 2.95, -2.5], 0.5); halo(g, '#ffb14e', 1.7, [4.3, 2.95, -2.5], 0.5);
  lamp(g, '#ffab52', 9, [-4.3, 2.7, -2.5], 7); lamp(g, '#ffab52', 9, [4.3, 2.7, -2.5], 7);

  // sitar and tabla
  k.at({ p: [-4.9, 0, -3.5], r: [0, 0.5, 0] }, () => k.at({ r: [-0.16, 0, 0.12] }, () => {
    k.ball(0.32, '#9a5526', { p: [0, 0.34, 0], s: [1, 1.05, 0.72] }); k.cyl(0.29, 0.29, 0.03, '#d9a866', { p: [0, 0.38, 0.19], r: [Math.PI / 2, 0, 0] }); k.soft(0.13, 1.7, 0.07, 0.03, '#7a3f1b', { p: [0, 1.4, 0.06] });
    for (let i = 0; i < 9; i++) k.box(0.15, 0.012, 0.03, brass, { p: [0, 0.85 + i * 0.14, 0.11] }); for (let i = 0; i < 5; i++) k.ball(0.035, '#e8cfa0', { p: [i % 2 ? 0.1 : -0.1, 1.7 + i * 0.1, 0.06] }, 7); k.ball(0.12, '#9a5526', { p: [0, 2.05, -0.09] });
  }));
  k.at({ p: [-3.75, 0, -3.65] }, () => {
    for (const [x, r, h, c] of [[0, 0.24, 0.34, brass], [0.52, 0.17, 0.4, '#7a3f1b']] as const) { k.ring(r * 0.9, 0.07, '#a3242f', { p: [x, 0.06, 0], r: [Math.PI / 2, 0, 0] }); k.turned([[0, 0.05], [r * 0.75, 0.05], [r * 1.12, h * 0.5], [r, h], [0, h]], c, { p: [x, 0, 0] }); k.cyl(r, r, 0.02, '#f0e2c6', { p: [x, h + 0.01, 0] }); k.cyl(r * 0.42, r * 0.42, 0.012, '#2a211e', { p: [x, h + 0.024, 0] }); }
  });
  // big urli with floating flowers
  k.at({ p: [4.2, 0, -3.2] }, () => { k.turned([[0, 0.05], [0.3, 0.02], [0.62, 0.2], [0.68, 0.28], [0.62, 0.28], [0.5, 0.2], [0, 0.16]], brass); k.cyl(0.6, 0.6, 0.01, '#3f7f86', { p: [0, 0.24, 0] }); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = Math.sqrt(i / 13) * 0.5; k.ball(0.065, ['#f08a24', '#f6bf32', '#d64a6a', '#fff0da'][i % 4], { p: [Math.sin(a) * r, 0.265, Math.cos(a) * r], s: [1, 0.55, 1] }, 8); } k.glow(new THREE.ConeGeometry(0.028, 0.1, 6), '#ffd98a', { p: [0, 0.36, 0] }); });
  k.plant([5.4, 0, -3.7], 1.5, brass, '#4f7a3a', 13, 0.85);

  eachSeat(k, (i) => {
    const c = ['#c23b3a', '#1f5f6b', '#e0922f', '#7a2f63'][i % 4], b = ['#e9b949', '#e07f3b', '#1f3a5f', '#e9b949'][i % 4];
    cushion(k, 0.98, 0.15, 0.86, c, { p: [0, 0.085, 0] }); k.soft(1.0, 0.035, 0.88, 0.017, b, { p: [0, 0.085, 0] });
    k.at({ p: [0, 0.3, -0.47], r: [0, 0, Math.PI / 2] }, () => { k.pill(0.15, 0.6, b); for (const y of [-0.3, 0.3]) k.ring(0.152, 0.014, c, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); for (const y of [-0.47, 0.47]) k.ball(0.045, c, { p: [0, y, 0] }, 7); });
  });
  // chowki
  k.cyl(1.3, 1.3, 0.09, '#6d3519', { p: [0, 0.395, 0] }, 48); k.ring(1.29, 0.028, brass, { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0] }); k.cyl(1.1, 1.06, 0.08, '#542610', { p: [0, 0.32, 0] }, 40);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.turned([[0, 0], [0.09, 0], [0.05, 0.08], [0.1, 0.17], [0.05, 0.24], [0.08, 0.3], [0, 0.3]], '#6d3519', { p: [Math.sin(a) * 0.98, 0, Math.cos(a) * 0.98] }, 12); }
  panel(g, 2.5, 2.5, paint(1024, 1024, rug([{ r: 1, fill: '#7f431f' }, { r: 0.97, fill: '#8d4f28', motif: 'petal', n: 40, ink: '#d9a35f' }, { r: 0.86, fill: '#d9a35f' }, { r: 0.85, fill: '#9a5a30' }, { r: 0.42, fill: '#d9a35f' }, { r: 0.41, fill: '#93532b', motif: 'petal', n: 16, ink: '#c98f4d' }, { r: 0.28, fill: '#9a5a30' }])), { p: [0, 0.4405, 0], r: FLAT }, { round: true });
  for (const s of [0, 2, 3, 5, 7]) onTable(k, s, 0.44, () => { k.turned([[0, 0], [0.04, 0], [0.05, 0.1], [0.044, 0.1], [0.036, 0.015], [0, 0.015]], '#cfe3df', {}, 14); k.cyl(0.043, 0.041, 0.07, '#b9793f', { p: [0, 0.045, 0] }, 12); });
  onTable(k, 4, 0.44, () => { k.cyl(0.2, 0.15, 0.035, brass, { p: [0, 0.018, 0] }); for (let i = 0; i < 8; i++) k.ball(0.048, i % 3 ? '#f0b13c' : '#e8dcc8', { p: [Math.sin(i * 2.4) * 0.1, 0.06 + (i > 5 ? 0.05 : 0), Math.cos(i * 2.4) * 0.1], vary: 0.05 }, 9); });
  extras.baithak(g, k);
  k.finish();
  return {
    tableHeight: 0.4405, seatHeight: 0.24, floor: true, background: '#4a1c14', door: [[0, 5.5], [0, 3.2]], bounce: 0.95,
    key: { color: '#ffdfb4', power: 42, from: [0.5, 4.3, 0.4] }, sky: ['#ffd7a3', '#8a4a30', 1.1],
    tick(t) { cozy(t); },
  };
};
