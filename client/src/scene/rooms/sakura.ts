import * as THREE from 'three';
import { Kit, paint, panel, rng, FLAT, type Side } from '../kit.ts';
import { air, type BuildRoom, cushion, eachSeat, falling, gradient, halo, onTable } from './common.ts';
import { extras } from './extras.ts';
import { backTree, blossom, clouds, dome, foliage, greenLeaves, ground, hills, tufts, water } from './outdoors.ts';

/** Hanami: a picnic under an old cherry tree by the river. */
export const sakura: BuildRoom = (g) => {
  const k = new Kit(g, 83), rnd = k.random;
  dome(g, (c, w, h) => {
    const r = rng(9), m = h / 2;
    c.fillStyle = gradient(c, h, [[0, '#6fa8d8'], [0.3, '#a8cfe8'], [0.46, '#fbe3da'], [0.5, '#ffd9cc']]); c.fillRect(0, 0, w, h);
    clouds(c, w, r, 13, m * 0.42, m * 0.84, 'rgba(255,252,250,0.5)', 1.15);
    // a snowy peak to the north
    c.fillStyle = '#9fb4cf'; c.beginPath(); c.moveTo(w * 0.36, m); c.quadraticCurveTo(w * 0.45, m * 0.86, w * 0.485, m * 0.68); c.lineTo(w * 0.515, m * 0.68); c.quadraticCurveTo(w * 0.55, m * 0.86, w * 0.64, m); c.fill(); c.fillStyle = '#fbfdff'; c.beginPath(); c.moveTo(w * 0.462, m * 0.79); c.lineTo(w * 0.485, m * 0.68); c.lineTo(w * 0.515, m * 0.68); c.lineTo(w * 0.538, m * 0.79); c.lineTo(w * 0.523, m * 0.765); c.lineTo(w * 0.51, m * 0.8); c.lineTo(w * 0.495, m * 0.765); c.lineTo(w * 0.48, m * 0.8); c.fill();
    hills(c, w, m, 74, '#a9bcc9', 1.2, h); hills(c, w, m, 50, '#8fae9c', 3.3, h); hills(c, w, m, 27, '#7fa07c', 5.1, h);
    for (let i = 0; i < 420; i++) { const x = r() * w; c.fillStyle = ['rgba(246,190,206,.9)', 'rgba(236,160,184,.9)', 'rgba(126,160,112,.9)'][i % 3]; c.beginPath(); c.arc(x, m - 2 - r() * 11, 5 + r() * 8, 0, 7); c.fill(); }
    for (const x of [0.68]) { c.fillStyle = '#5b3f3a'; for (let i = 0; i < 5; i++) { const s = 34 - i * 4.5, y = m - 16 - i * 21; c.beginPath(); c.moveTo(x * w - s, y); c.quadraticCurveTo(x * w, y - 9, x * w + s, y); c.lineTo(x * w + s * 0.55, y - 9); c.lineTo(x * w - s * 0.55, y - 9); c.fill(); c.fillStyle = i % 2 ? '#5b3f3a' : '#a5452f'; c.fillRect(x * w - s * 0.45, y, s * 0.9, 13); c.fillStyle = '#5b3f3a'; } c.fillRect(x * w - 1.5, m - 138, 3, 32); }
  }, -Math.PI / 2);
  ground(g, paint(512, 512, (c) => { c.fillStyle = '#86ab5c'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { c.fillStyle = ['rgba(116,152,76,.55)', 'rgba(156,186,104,.5)', 'rgba(98,136,70,.5)'][i % 3]; const x = rnd() * 512, y = rnd() * 512; c.fillRect(x, y, 2, 3 + rnd() * 6); } for (let i = 0; i < 300; i++) { c.fillStyle = ['#f7c9d6', '#fbe4ea', '#eeaac0'][i % 3]; c.beginPath(); c.ellipse(rnd() * 512, rnd() * 512, 3.4, 2.2, rnd() * 3, 0, 7); c.fill(); } }, [22, 22]));
  const keepOff = (x: number, z: number) => (Math.abs(x) < 3.8 && Math.abs(z) < 3.8) || z < -8.4 && z > -13.6 || (Math.abs(x + 0.4 * z - 1) < 0.8 && z > 3);
  tufts(g, { n: 1500, from: 3.4, to: 19, light: '#bcd682', dark: '#83a857', keepOff });
  tufts(g, { n: 190, from: 3.8, to: 15, light: '#ffffff', dark: '#ffd0dc', size: 0.2, seed: 31, keepOff, map: paint(64, 64, (c) => { c.strokeStyle = '#6b9148'; c.lineWidth = 3; for (const [x, y] of [[20, 24], [42, 14]]) { c.beginPath(); c.moveTo(32, 64); c.quadraticCurveTo(x, 44, x, y); c.stroke(); c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.05) * 6, y + Math.sin(i * 1.05) * 6, 4.6, 0, 7); c.fill(); } c.fillStyle = '#f2c14a'; c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill(); } }) });
  // river with a red bridge, and stepping stones to it
  const river = water(g, 90, 4.6, [0, 0.03, -11], '#6fa3b8', '#e6f4f6');
  k.side = 'far';
  for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1, x = -24 + i * 0.82; k.ball(0.2 + rnd() * 0.28, '#9a9c97', { p: [x, 0.05, -11 + s * (2.4 + rnd() * 0.4)], s: [1.4, 0.6, 1], vary: 0.09 }, 8); }
  k.at({ p: [2.2, 0, -11] }, () => { for (let i = 0; i < 15; i++) { const f = i / 14, z = 3.1 - f * 6.2, y = 0.12 + Math.sin(f * Math.PI) * 0.85; k.box(1.5, 0.07, 0.46, '#a5452f', { p: [0, y, z], r: [-Math.cos(f * Math.PI) * -0.42, 0, 0], vary: 0.05 }); if (i % 2 === 0) for (const s of [-1, 1]) { k.cyl(0.05, 0.05, 0.75, '#c43a31', { p: [s * 0.74, y + 0.38, z] }, 8); if (i % 4 === 0) k.ball(0.08, '#2f2a28', { p: [s * 0.74, y + 0.8, z], s: [1, 1.2, 1] }, 8); } } for (const s of [-1, 1]) for (const dy of [0.42, 0.72]) k.line(Array.from({ length: 9 }, (_, i) => [s * 0.74, 0.12 + Math.sin((i / 8) * Math.PI) * 0.85 + dy, 3.1 - (i / 8) * 6.2] as [number, number, number]), 0.036, '#c43a31', 20); });
  k.side = null;
  for (let i = 0; i < 9; i++) k.cyl(0.36, 0.38, 0.05, '#a9a9a2', { p: [1 - 0.4 * (3.4 + i * 0.95) + (rnd() - 0.5) * 0.2, 0.012, 3.4 + i * 0.95], s: [1.15, 1, 0.85], r: [0, rnd() * 3, 0], vary: 0.06 }, 9);

  // the old tree: trunk to the north-east, branches reaching over the table
  const bark = '#5a4038', tips: { p: [number, number, number]; r: number }[] = [];
  k.side = 'n';
  k.limb([[2.7, -0.1, -4.1], [2.5, 0.9, -4.0], [2.75, 1.9, -3.8], [2.4, 2.8, -3.5]], 0.5, 0.31, bark, 13); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.limb([[2.7, 0.35, -4.1], [2.7 + Math.sin(a) * 0.55, 0.1, -4.1 + Math.cos(a) * 0.55], [2.7 + Math.sin(a) * 1.0, -0.08, -4.1 + Math.cos(a) * 1.0]], 0.2, 0.05, bark, 7); }
  k.side = null;
  const reach: [number, number, number][][] = [
    [[2.4, 2.75, -3.5], [1.2, 3.6, -2.4], [-0.4, 4.15, -1.2], [-2.2, 4.3, -0.4]], [[2.4, 2.75, -3.5], [3.0, 3.8, -2.0], [3.2, 4.4, 0.0], [2.8, 4.6, 1.9]], [[1.2, 3.6, -2.4], [0.8, 4.4, -0.6], [0.9, 4.75, 1.4]], [[2.4, 2.8, -3.5], [1.0, 3.9, -4.4], [-1.2, 4.3, -4.8], [-3.2, 4.2, -4.4]], [[2.6, 2.8, -3.6], [4.0, 3.8, -4.2], [5.6, 4.3, -4.0]], [[2.5, 2.8, -3.5], [2.6, 4.2, -3.6], [2.2, 5.6, -3.0]], [[3.0, 3.8, -2.0], [4.4, 4.3, -0.8], [5.5, 4.3, 0.9]],
  ];
  reach.forEach((pts, i) => { k.side = i === 3 || i === 5 ? 'n' : i === 4 || i === 6 ? 'e' : 'top'; k.limb(pts, i === 2 ? 0.12 : 0.23, 0.045, bark, 8); pts.slice(1).forEach((p, j) => { for (let n = 0; n < 2; n++) tips.push({ p: [p[0] + (rnd() - 0.5) * 1.5, p[1] + 0.2 + rnd() * 0.6, p[2] + (rnd() - 0.5) * 1.5], r: 0.72 + rnd() * 0.36 + (j === 0 ? 0 : 0.12) }); }); });
  k.side = null;
  const petals = blossom();
  foliage(g, tips, { map: petals, n: 105, size: 0.4, light: '#fff6f8', dark: '#eba6bd', sun: [-0.5, 0.8, 0.45], shadow: true });
  // more cherry trees all the way round
  const grove = [[-9.5, -6.6], [9.8, -6.2], [-11.5, 1.2], [11.8, 1.8], [-8.2, 8.4], [8.4, 8.8], [0.6, 12.2], [-15, -16], [-4, -17], [8, -17], [16, -12], [-16, 9], [15.5, 10], [-6, 17], [7, 18]].flatMap(([x, z]) => backTree(k, [x, 0, z], 4.6 + rnd() * 1.7, bark, rnd));
  foliage(g, grove, { map: petals, n: 34, size: 0.72, light: '#fff3f6', dark: '#eaa4bb', sun: [-0.5, 0.8, 0.45], seed: 14, side: 'far' });
  foliage(g, Array.from({ length: 26 }, (_, i) => { const a = i * 0.98, d = 8.8 + (i % 4) * 1.6; return { p: [Math.sin(a) * d, 0.28, Math.cos(a) * d] as [number, number, number], r: 0.55 + rnd() * 0.35 }; }).filter((c) => !keepOff(c.p[0], c.p[2])), { map: greenLeaves(), n: 120, size: 0.3, light: '#9cc46a', dark: '#4a7040', side: 'far' });

  // stone lantern, bench, paper lanterns on a line
  k.at({ p: [-4.4, 0, -3.3] }, () => { k.cyl(0.28, 0.34, 0.14, '#9b9d99', { p: [0, 0.07, 0] }, 8); k.cyl(0.11, 0.13, 0.7, '#aaaca7', { p: [0, 0.48, 0] }, 8); k.cyl(0.28, 0.17, 0.13, '#9b9d99', { p: [0, 0.88, 0] }, 6); k.box(0.32, 0.27, 0.32, '#aaaca7', { p: [0, 1.07, 0] }); k.glow(new THREE.BoxGeometry(0.17, 0.16, 0.33), '#ffe2a6', { p: [0, 1.07, 0] }); k.add(new THREE.ConeGeometry(0.5, 0.28, 6), '#8c8f8b', { p: [0, 1.33, 0] }); k.ball(0.07, '#8c8f8b', { p: [0, 1.5, 0] }, 7); });
  k.at({ p: [-5.3, 0, 1.8], r: [0, 1.4, 0] }, () => { k.soft(1.9, 0.08, 0.5, 0.03, '#a5764a', { p: [0, 0.46, 0] }); for (const x of [-0.75, 0.75]) k.soft(0.12, 0.44, 0.42, 0.03, '#8d6239', { p: [x, 0.22, 0] }); k.soft(1.1, 0.035, 0.52, 0.015, '#c43a31', { p: [-0.2, 0.52, 0] }); k.soft(0.4, 0.26, 0.26, 0.04, '#d9b48a', { p: [0.55, 0.63, 0] }); });
  k.at({ p: [5.2, 0, 3.0], r: [0, -2.1, 0] }, () => { for (const x of [-0.42, 0.42]) { k.ring(0.36, 0.028, '#26262a', { p: [x * 1.45, 0.38, 0] }); for (let i = 0; i < 6; i++) k.cyl(0.004, 0.004, 0.7, '#d9d9d2', { p: [x * 1.45, 0.38, 0], r: [0, 0, i * 0.52] }, 4); } for (const p of [[[-0.61, 0.38], [-0.14, 0.38]], [[-0.61, 0.38], [-0.2, 0.84]], [[-0.14, 0.38], [-0.24, 0.98]], [[-0.14, 0.38], [0.42, 0.82]], [[0.61, 0.38], [0.4, 1.05]]]) k.line(p.map(([x, y]) => [x, y, 0] as [number, number, number]), 0.02, '#7fb0a8', 3); k.soft(0.26, 0.07, 0.15, 0.03, '#8d6239', { p: [-0.25, 1.01, 0] }); k.line([[0.38, 1.05, -0.25], [0.32, 1.09, 0], [0.38, 1.05, 0.25]], 0.014, '#26262a', 6); k.soft(0.36, 0.25, 0.32, 0.03, '#c79a5c', { p: [0.68, 0.98, 0] }); for (let i = 0; i < 6; i++) k.ball(0.06, ['#f7c9d6', '#fff'][i % 2], { p: [0.58 + (i % 3) * 0.1, 1.15, -0.06 + Math.floor(i / 3) * 0.12] }, 7); });
  const hung: THREE.Group[] = [];
  for (const [side, pts] of [['w', [[-3.2, 4.2, -4.4], [-4.9, 3.15, -1.5], [-5.6, 3.5, 1.8]]], ['n', [[-3.2, 4.2, -4.4], [-0.6, 3.25, -4.7], [2.2, 3.6, -4.0]]], ['e', [[5.6, 4.3, -4.0], [5.7, 3.2, -1.2], [5.5, 4.3, 0.9]]]] as [Side, [number, number, number][]][]) {
    k.side = side; k.line(pts, 0.008, '#4a3a34', 24); k.side = null;
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    for (let i = 1; i < 7; i++) { const p = curve.getPointAt(i / 7), l = new THREE.Group(); l.position.copy(p); l.userData.side = side; const q = new Kit(l, i, false); q.cyl(0.004, 0.004, 0.12, '#4a3a34', { p: [0, -0.06, 0] }, 4); q.glow(new THREE.SphereGeometry(0.15, 14, 10), i % 2 ? '#ffd9d9' : '#ffeec4', { p: [0, -0.29, 0], s: [1, 1.12, 1] }); for (const y of [-0.13, -0.45]) q.cyl(0.08, 0.08, 0.03, '#a5452f', { p: [0, y, 0] }, 12); q.finish(); g.add(l); hung.push(l); }
  }
  if (tips.length) k.side = null;
  k.limb([[-5.7, 0, 1.9], [-5.65, 1.8, 1.85], [-5.6, 3.55, 1.8]], 0.06, 0.05, '#8d6239', 7);

  // picnic cloths and cushions
  panel(g, 7, 7, paint(512, 512, (c) => { c.fillStyle = '#c9483f'; c.beginPath(); c.roundRect(16, 16, 480, 480, 14); c.fill(); c.strokeStyle = '#f4dcae'; c.lineWidth = 7; c.strokeRect(34, 34, 444, 444); c.globalAlpha = 0.2; for (let i = 0; i < 512; i += 5) { c.fillStyle = i % 10 ? '#7a2420' : '#e88a80'; c.fillRect(16, i, 480, 1.6); } }), { p: [0, 0.016, 0], r: [-Math.PI / 2, 0, 0] }, { clear: true });
  eachSeat(k, (i) => { const c = ['#4a6fa5', '#f2e4c8', '#7fa05a', '#e0a63f'][i % 4]; cushion(k, 0.82, 0.16, 0.78, c, { p: [0, 0.1, 0] }); for (const s of [-1, 1]) for (const z of [-1, 1]) k.ball(0.036, '#fdf6e6', { p: [s * 0.4, 0.1, z * 0.38] }, 6); k.ball(0.03, '#fdf6e6', { p: [0, 0.185, 0] }, 7); });
  k.cyl(1.3, 1.3, 0.07, '#8a5638', { p: [0, 0.4, 0] }, 48); k.cyl(1.15, 1.1, 0.06, '#6d4229', { p: [0, 0.34, 0] }, 40); for (let i = 0; i < 4; i++) { const a = i * 1.571; k.soft(0.14, 0.34, 0.14, 0.03, '#6d4229', { p: [Math.sin(a) * 0.9, 0.17, Math.cos(a) * 0.9] }); }
  panel(g, 2.54, 2.54, paint(512, 512, (c) => { c.fillStyle = '#b57a50'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(90,50,26,${0.1 + rnd() * 0.16})`; c.lineWidth = 1 + rnd() * 3; const y = rnd() * 512; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + 15, 340, y - 15, 512, y + 6); c.stroke(); } }), { p: [0, 0.4365, 0], r: FLAT }, { round: true });
  for (const [s, c] of [[0, '#4f6d6a'], [3, '#f2e4c8'], [6, '#b8493f']] as const) onTable(k, s, 0.436, () => { k.turned([[0, 0], [0.04, 0], [0.056, 0.05], [0.055, 0.1], [0.046, 0.1], [0.04, 0.02], [0, 0.02]], c, {}, 14); k.cyl(0.048, 0.044, 0.01, '#9fbe62', { p: [0, 0.082, 0] }, 12); });
  onTable(k, 1, 0.436, () => { k.soft(0.4, 0.07, 0.3, 0.02, '#2a2423', { p: [0, 0.035, 0] }); k.box(0.36, 0.01, 0.26, '#a5322c', { p: [0, 0.068, 0] }); for (let i = 0; i < 6; i++) { k.cyl(0.036, 0.036, 0.05, '#1f2a24', { p: [-0.12 + (i % 3) * 0.085, 0.095, -0.05 + Math.floor(i / 3) * 0.09] }, 12); k.cyl(0.028, 0.028, 0.052, '#fdfbf4', { p: [-0.12 + (i % 3) * 0.085, 0.096, -0.05 + Math.floor(i / 3) * 0.09] }, 12); } k.soft(0.07, 0.04, 0.16, 0.018, '#f08a5a', { p: [0.13, 0.09, 0] }); });
  onTable(k, 4, 0.436, () => { k.cyl(0.18, 0.14, 0.025, '#f7efdc', { p: [0, 0.013, 0] }); for (let i = 0; i < 4; i++) { const a = i * 0.32 - 0.5; k.cyl(0.006, 0.006, 0.3, '#d9b48a', { p: [(i - 1.5) * 0.06, 0.055, 0], r: [Math.PI / 2, a * 0.2, 0] }, 5); ['#f7a8bb', '#fdfbf4', '#a8c46a'].forEach((c, j) => k.ball(0.032, c, { p: [(i - 1.5) * 0.06, 0.058, -0.07 + j * 0.06] }, 10)); } });
  onTable(k, 5, 0.436, () => { k.turned([[0, 0], [0.08, 0], [0.12, 0.08], [0.09, 0.16], [0, 0.18]], '#4f6d6a'); k.ball(0.022, '#4f6d6a', { p: [0, 0.195, 0] }, 7); k.line([[0.1, 0.07, 0], [0.17, 0.11, 0], [0.2, 0.17, 0]], 0.018, '#4f6d6a', 6); k.ring(0.1, 0.009, '#8d6239', { p: [0, 0.17, 0] }, Math.PI); });
  const drift = falling(g, { n: 210, box: [15, 5.6, 15], p: [0, 2.7, 0], color: '#ffd3de', size: [0.062, 0.046], speed: 0.42, sway: 0.42, opacity: 0.95 });
  const cozy = air(g, 0.436, [0, 3, 6], '#fff4e0', 24);
  halo(g, '#ffe2b0', 1.2, [-4.4, 1.1, -3.1], 0.4);
  extras.sakura(g, k);
  k.finish();
  return {
    tableHeight: 0.4365, seatHeight: 0.25, floor: true, background: '#f3d3cc', door: [[-1.4, 7.5], [-0.4, 3.4]], bounce: 0.85, exposure: 0.98,
    key: { color: '#fff0d8', power: 2.9, from: [-8, 14, 8], sun: true }, sky: ['#dfeaf8', '#c9b3a0', 0.95], haze: { color: '#f6dcd6', from: 13, to: 46 },
    tick(t) { river(t); drift(t); cozy(t); hung.forEach((l, i) => { l.rotation.z = Math.sin(t * 0.9 + i) * 0.07; l.rotation.x = Math.sin(t * 0.7 + i * 2) * 0.05; }); },
  };
};
