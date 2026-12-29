import * as THREE from 'three';
import type { RoomId } from '../../../../shared/types.ts';
import { Kit, paint, panel, rng } from '../kit.ts';
import { against, halo, picture } from './common.ts';

type V3 = [number, number, number];

/** Where a game's photos hang. `line`: pegged to ropes between two posts, for places without walls. */
export interface PhotoSpot { p: V3; turn: number; line?: boolean; side: 'w' | 'e' | 's' }
export const PHOTO_SPOTS: Record<RoomId, PhotoSpot> = {
  cabin: { p: [-5.97, 2.2, 0.74], turn: Math.PI / 2, side: 'w' },
  baithak: { p: [-6.12, 2.55, 0.5], turn: Math.PI / 2, side: 'w' },
  hostel: { p: [-6.12, 2.1, 4.75], turn: Math.PI / 2, side: 'w' },
  attic: { p: [2.25, 2.72, 6.08], turn: Math.PI, side: 's' },
  tatami: { p: [6.1, 1.86, -0.45], turn: -Math.PI / 2, side: 'e' },
  balcony: { p: [-6.12, 2.2, 4.55], turn: Math.PI / 2, side: 'w' },
  sakura: { p: [-5.3, 1.75, 4.3], turn: Math.PI / 2 + 0.25, line: true, side: 'w' },
  playground: { p: [3.7, 1.75, 5.7], turn: Math.PI + 0.3, line: true, side: 's' },
  beach: { p: [-3.5, 1.75, 5.7], turn: Math.PI - 0.3, line: true, side: 's' },
  rooftop: { p: [4.6, 1.75, -2.5], turn: -Math.PI / 2, line: true, side: 'e' },
  grandparents: { p: [-3.95, 2.3, 6.08], turn: Math.PI, side: 's' },
  camp: { p: [5.5, 1.75, 1.7], turn: -Math.PI / 2 - 0.2, line: true, side: 'e' },
};

// ---- things to fill a place with. All stand or hang at 0,0,0 facing +z. ----

export function hangingPlant(k: Kit, p: V3, drop: number, pot: string, green: string, size = 1) {
  k.at({ p }, () => {
    for (let i = 0; i < 3; i++) { const a = i * 2.09; k.line([[0, 0, 0], [Math.sin(a) * 0.14 * size, -drop, Math.cos(a) * 0.14 * size]], 0.006, '#d9c7a3', 2); }
    k.turned([[0, -0.17], [0.1, -0.15], [0.16, 0], [0.15, 0.02], [0, 0.01]], pot, { p: [0, -drop, 0], s: size });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, l = (0.25 + k.random() * 0.55) * size, r = 0.17 * size, x = Math.sin(a), z = Math.cos(a);
      k.line([[x * 0.05, -drop, z * 0.05], [x * r, -drop + 0.03, z * r], [x * r * 1.35, -drop - l * 0.5, z * r * 1.35], [x * r * 1.25, -drop - l, z * r * 1.25]], 0.006, green, 6);
      for (let j = 0; j < 6; j++) { const f = j / 6; k.leaf(0.12 * size, 0.085 * size, green, { p: [x * r * 1.32, -drop - l * f, z * r * 1.32], r: [0.9, a + (j % 2 ? 0.8 : -0.8), 0], vary: 0.14 }); }
    }
    for (let i = 0; i < 8; i++) k.leaf(0.22 * size, 0.11 * size, green, { p: [0, -drop + 0.02, 0], r: [-0.5, i * 0.8, 0], vary: 0.14 });
  });
}
export function jars(k: Kit, w: number, colors: string[]) { // along x, standing on y = 0
  for (let x = -w / 2 + 0.1, i = 0; x < w / 2 - 0.05; i++) {
    const r = 0.055 + k.random() * 0.045, h = 0.09 + k.random() * 0.12, c = colors[Math.floor(k.random() * colors.length)];
    if (i % 3 === 2) k.cyl(r * 1.9, r * 1.9, 0.02, c, { p: [x + r, r * 1.95, -0.06], r: [Math.PI / 2 - 0.16, 0, 0], of: 'glaze' }, 24);
    else k.turned([[0, 0], [r * 0.7, 0], [r, h * 0.3], [r * 0.95, h * 0.62], [r * 0.5, h * 0.86], [r * 0.62, h], [0, h]], c, { p: [x + r, 0, 0] }, 16);
    x += r * (i % 3 === 2 ? 3.9 : 2.5) + 0.03;
  }
}
export function shelf(k: Kit, p: V3, w: number, wood: string, fill: 'jars' | 'books', colors?: string[]) {
  k.at({ p }, () => {
    k.soft(w, 0.05, 0.26, 0.012, wood, { p: [0, 0, 0.13], of: 'wood' });
    for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) k.soft(0.04, 0.16, 0.2, 0.012, wood, { p: [x, -0.1, 0.1], of: 'wood' });
    k.at({ p: [0, 0.025, 0.14] }, () => fill === 'jars' ? jars(k, w - 0.1, colors!) : k.books([-w / 2 + 0.08, 0, 0], w - 0.2));
  });
}
export function clock(k: Kit, p: V3, r: number, rim: string) {
  k.at({ p }, () => { k.cyl(r, r, 0.05, rim, { r: [Math.PI / 2, 0, 0], of: 'glaze' }, 32); k.cyl(r * 0.87, r * 0.87, 0.01, '#fbf6ea', { p: [0, 0, 0.028], r: [Math.PI / 2, 0, 0], of: 'plain' }, 32); for (let i = 0; i < 12; i++) { const a = i * 0.5236; k.box(0.012, i % 3 ? 0.03 : 0.055, 0.006, '#2d2320', { p: [Math.sin(a) * r * 0.74, Math.cos(a) * r * 0.74, 0.035], r: [0, 0, -a], of: 'plain' }); } k.box(0.018, r * 0.5, 0.008, '#2d2320', { p: [r * 0.18, r * 0.12, 0.038], r: [0, 0, -0.95], of: 'plain' }); k.box(0.012, r * 0.68, 0.008, '#2d2320', { p: [-0.02, r * 0.28, 0.04], r: [0, 0, 0.1], of: 'plain' }); k.ball(0.018, '#c43a31', { p: [0, 0, 0.042], of: 'plain' }, 8); });
}
function sconce(wall: THREE.Group, k: Kit, p: V3, metal: string, light: string) {
  k.at({ p }, () => { k.cyl(0.07, 0.07, 0.03, metal, { p: [0, 0, 0.015], r: [Math.PI / 2, 0, 0], of: 'metal' }, 18); k.limb([[0, 0, 0.02], [0, -0.04, 0.12], [0, 0.03, 0.18]], 0.014, 0.012, metal, 8); k.turned([[0, 0], [0.05, 0.01], [0.075, 0.07], [0.07, 0.07], [0.045, 0.02], [0, 0.02]], metal, { p: [0, 0.03, 0.18] }); k.glow(new THREE.SphereGeometry(0.052, 14, 10), light, { p: [0, 0.12, 0.18], s: [1, 1.3, 1] }); });
  halo(wall, light, 1.5, [p[0], p[1] + 0.12, p[2] + 0.2], 0.5);
}
export function basket(k: Kit, p: V3, r: number, h: number, color: string, fill: string[]) {
  k.at({ p }, () => { k.cyl(r, r * 0.82, h, color, { p: [0, h / 2, 0], of: 'cloth' }, 22); for (const y of [0.25, 0.6, 1]) k.ring(r * (0.84 + y * 0.17), 0.016, color, { p: [0, h * y, 0], r: [Math.PI / 2, 0, 0], of: 'cloth' }); fill.forEach((c, i) => k.ball(r * 0.52, c, { p: [Math.sin(i * 2.2) * r * 0.42, h + r * 0.06, Math.cos(i * 2.2) * r * 0.42], s: [1, 0.72, 1], of: 'cloth' }, 14)); });
}
export function trims(k: Kit, sides: ('w' | 'e' | 's')[], g: THREE.Group, foot: string | null, top: string | null, out = 0.03) {
  for (const s of sides) against(g, k, s, () => {
    const w = s === 's' ? 12.4 : 10.8;
    if (foot) { k.box(w, 0.2, 0.06, foot, { p: [0, 0.1, out], of: 'wood' }); k.box(w, 0.035, 0.09, foot, { p: [0, 0.215, out], of: 'wood' }); }
    if (top) { k.box(w, 0.16, 0.12, top, { p: [0, 4.7, out + 0.03], of: 'plain' }); k.box(w, 0.06, 0.2, top, { p: [0, 4.77, out + 0.06], of: 'plain' }); }
  });
}
function crates(k: Kit, p: V3, colors: string[]) { k.at({ p }, () => colors.forEach((c, i) => k.at({ p: [(i % 2) * 0.62 - 0.3, Math.floor(i / 2) * 0.42, 0], r: [0, (i - 1) * 0.12, 0] }, () => { k.box(0.56, 0.4, 0.42, c, { p: [0, 0.2, 0], vary: 0.05 }); k.box(0.57, 0.05, 0.43, '#e8d3a8', { p: [0, 0.22, 0], of: 'plain' }); }))); }
function lampPost(g: THREE.Group, k: Kit, p: V3, h: number, metal: string, light: string) { k.at({ p }, () => { k.cyl(0.035, 0.055, h, metal, { p: [0, h / 2, 0], of: 'metal' }, 12); k.cyl(0.13, 0.16, 0.12, metal, { p: [0, 0.06, 0], of: 'metal' }, 14); k.glow(new THREE.SphereGeometry(0.13, 16, 12), light, { p: [0, h + 0.1, 0] }); k.cyl(0.04, 0.17, 0.08, metal, { p: [0, h + 0.24, 0], of: 'metal' }, 16); }); halo(g, light, 1.9, [p[0], h + 0.1, p[2]], 0.45); }
function bird(k: Kit, p: V3, turn: number, c: string, breast: string) { k.at({ p, r: [0, turn, 0] }, () => { k.ball(0.075, c, { p: [0, 0.09, 0], s: [0.9, 0.9, 1.35], of: 'fur' }, 14); k.ball(0.06, breast, { p: [0, 0.075, 0.04], of: 'fur' }, 12); k.ball(0.048, c, { p: [0, 0.175, 0.07], of: 'fur' }, 12); k.add(new THREE.ConeGeometry(0.014, 0.04, 6), '#e8a23c', { p: [0, 0.17, 0.13], r: [1.57, 0, 0] }); k.soft(0.05, 0.012, 0.12, 0.005, c, { p: [0, 0.1, -0.13], r: [0.2, 0, 0], of: 'fur' }); for (const s of [-1, 1]) { k.ball(0.008, '#1b1210', { p: [s * 0.03, 0.19, 0.105] }, 6); k.cyl(0.005, 0.005, 0.05, '#c9803c', { p: [s * 0.025, 0.02, 0], of: 'plain' }, 4); } }); }
function flowers(k: Kit, p: V3, w: number, d: number, colors: string[], n: number) { k.at({ p }, () => { for (let i = 0; i < n; i++) { const x = (k.random() - 0.5) * w, z = (k.random() - 0.5) * d, h = 0.16 + k.random() * 0.16, c = colors[i % colors.length]; k.cyl(0.005, 0.006, h, '#4f8a43', { p: [x, h / 2, z], of: 'plain' }, 4); for (const q of [0, 2.1, 4.2]) k.leaf(0.13, 0.055, '#5b9a4a', { p: [x, 0.01, z], r: [-0.6, i + q, 0], vary: 0.1 }); for (let j = 0; j < 5; j++) k.ball(0.033, c, { p: [x + Math.sin(j * 1.257) * 0.036, h, z + Math.cos(j * 1.257) * 0.036], s: [1, 0.5, 1], of: 'fur' }, 7); k.ball(0.02, '#ffd35c', { p: [x, h + 0.014, z] }, 7); } }); }

/** The last two places have everything in their own files. */
export const extras: Record<Exclude<RoomId, 'grandparents' | 'camp'>, (g: THREE.Group, k: Kit) => void> = {
  cabin(g, k) {
    const crockery = ['#b5463b', '#3d6a66', '#e7dcc6', '#d99b4a', '#55748c'];
    against(g, k, 'w', (wall) => { shelf(k, [-0.6, 3.52, 0.2], 6.4, '#7a4f2e', 'jars', crockery); k.at({ p: [-4.25, 0, 0.6] }, () => { basket(k, [0, 0, 0], 0.34, 0.5, '#b58a55', ['#a63f36', '#e4d6bc', '#36594f', '#d99b4a']); }); sconce(wall, k, [-3.6, 2.35, 0.2], '#d9a441', '#ffdf9e'); for (const s of [-1, 1]) k.at({ p: [-4.4 + s * 0.17, 2.2, 0.24], r: [0, 0, s * 0.2] }, () => { k.ring(0.17, 0.016, '#8a5a34', { s: [0.85, 1.9, 1] }); for (let i = -2; i <= 2; i++) k.box(0.27 - Math.abs(i) * 0.04, 0.01, 0.01, '#d9c7a3', { p: [0, i * 0.11, 0] }); }); });
    against(g, k, 'e', (wall) => { shelf(k, [-0.4, 3.35, 0.2], 5.8, '#7a4f2e', 'jars', crockery); sconce(wall, k, [-0.55, 2.3, 0.2], '#d9a441', '#ffdf9e'); k.at({ p: [-0.75, 0, 0.42] }, () => { for (const x of [-0.55, 0.55]) k.box(0.07, 1.05, 0.4, '#5b3820', { p: [x, 0.52, 0] }); k.box(1.16, 0.06, 0.4, '#5b3820', { p: [0, 0.07, 0] }); for (let r = 0; r < 5; r++) for (let i = 0; i < 6 - (r % 2); i++) k.cyl(0.085, 0.085, 0.38, ['#8a5c36', '#a8764a', '#7a4f2e'][(r + i) % 3], { p: [-0.42 + i * 0.17 + (r % 2) * 0.085, 0.19 + r * 0.15, 0], r: [Math.PI / 2, 0, 0], vary: 0.06, of: 'wood' }, 12); }); });
    against(g, k, 's', () => { k.at({ p: [4.7, 0, 0.55] }, () => { k.cyl(0.3, 0.27, 0.72, '#7d5130', { p: [0, 0.36, 0] }, 20); for (const y of [0.14, 0.58]) k.ring(0.302, 0.014, '#3b3230', { p: [0, y, 0], r: [Math.PI / 2, 0, 0], of: 'metal' }); k.plant([0, 0.72, 0], 0.85, '#36594f', '#4b7a4c', 16, 0.85); }); k.at({ p: [-1.35, 0, 0.5] }, () => { k.cyl(0.15, 0.13, 0.55, '#3d6a66', { p: [0, 0.27, 0], of: 'glaze' }, 18); for (const [c, r] of [['#a63f36', 0.12], ['#2f3b50', -0.1]] as const) { k.at({ p: [r * 0.4, 0.3, 0], r: [0, 0, r] }, () => { k.cyl(0.03, 0.055, 0.75, c, { p: [0, 0.3, 0], of: 'cloth' }, 10); k.ring(0.05, 0.012, '#5b3820', { p: [0.05, 0.72, 0] }, Math.PI); }); } }); });
  },
  baithak(g, k) {
    against(g, k, 'w', (wall) => { hangingPlant(k, [-3.9, 4.5, 0.55], 1.1, '#2f8f86', '#4f8f45', 1.1); k.at({ p: [1.2, 0, 0.55] }, () => { for (const [x, s, c] of [[0, 1, '#c9682f'], [0.52, 0.72, '#d9a441'], [-0.46, 0.6, '#2f8f86']] as const) k.turned([[0, 0], [0.17, 0], [0.3, 0.2], [0.29, 0.36], [0.13, 0.5], [0.16, 0.58], [0.12, 0.58], [0, 0.5]], c, { p: [x, 0, 0], s }); }); sconce(wall, k, [3.9, 2.9, 0.1], '#d9a441', '#ffdf9e'); });
    against(g, k, 'e', (wall) => { // string puppets and a big brass urli of petals
      [['#c2377a', '#ffc02e'], ['#2f8f86', '#ff9d2e'], ['#4b3fa0', '#f2d06b']].forEach(([c, t], i) => k.at({ p: [-1.1 + i * 0.5, 2.55 - (i % 2) * 0.14, 0.14] }, () => { for (const s of [-1, 1]) k.line([[s * 0.09, 0.34, 0], [s * 0.05, 1.2, -0.05]], 0.004, '#f4e6c6', 1); k.ball(0.075, '#b57a50', { p: [0, 0.2, 0], of: 'plain' }, 16); k.ring(0.06, 0.034, t, { p: [0, 0.265, 0], r: [Math.PI / 2, 0, 0], of: 'cloth' }); k.add(new THREE.ConeGeometry(0.2, 0.52, 18), c, { p: [0, -0.12, 0], of: 'cloth' }); k.ring(0.185, 0.014, t, { p: [0, -0.35, 0], r: [Math.PI / 2, 0, 0], of: 'cloth' }); for (const s of [-1, 1]) k.pill(0.026, 0.16, c, { p: [s * 0.13, 0.05, 0.01], r: [0, 0, s * 0.8] }); for (const s of [-1, 1]) k.ball(0.01, '#1b1210', { p: [s * 0.027, 0.21, 0.07] }, 6); }));
      k.at({ p: [-2.3, 0, 0.75] }, () => { k.turned([[0, 0.04], [0.2, 0.02], [0.42, 0.14], [0.46, 0.2], [0.42, 0.19], [0.18, 0.08], [0, 0.08]], '#d9a441', {}, 30); k.cyl(0.39, 0.39, 0.01, '#4f9aa8', { p: [0, 0.155, 0], of: 'glaze' }, 28); for (let i = 0; i < 24; i++) { const a = i * 2.4, r = Math.sqrt(i / 24) * 0.35; k.ball(0.036, ['#ff9d2e', '#ffc93f', '#d3202f', '#fff3dc'][i % 4], { p: [Math.sin(a) * r, 0.17, Math.cos(a) * r], s: [1, 0.5, 1], of: 'cloth' }, 9); } });
      hangingPlant(k, [4.4, 4.5, 0.55], 1.0, '#c9682f', '#4f8f45', 1.05); sconce(wall, k, [-4.1, 2.8, 0.1], '#d9a441', '#ffdf9e'); });
    against(g, k, 's', () => { for (const s of [-1, 1]) k.at({ p: [s * 2.02, 0, 0.6] }, () => { k.cyl(0.05, 0.05, 1.05, '#d9a441', { p: [0, 0.55, 0], of: 'metal' }, 14); for (const [y, r] of [[0.05, 0.2], [0.35, 0.075], [0.75, 0.075], [1.08, 0.19]] as const) k.cyl(r, r * 0.8, 0.05, '#d9a441', { p: [0, y, 0], of: 'metal' }, 20); for (let i = 0; i < 5; i++) k.glow(new THREE.ConeGeometry(0.016, 0.07, 6), '#ffd27a', { p: [Math.sin(i * 1.257) * 0.15, 1.15, Math.cos(i * 1.257) * 0.15] }); }); });
  },
  hostel(g, k) {
    trims(k, ['w', 'e', 's'], g, '#c9b48e', '#f4ecdc');
    against(g, k, 'w', () => { k.at({ p: [0.55, 0, 0.4] }, () => { k.soft(0.5, 0.52, 0.42, 0.03, '#a8764a', { p: [0, 0.26, 0], of: 'wood' }); for (const y of [0.15, 0.38]) { k.soft(0.42, 0.19, 0.02, 0.008, '#b98755', { p: [0, y, 0.215], of: 'wood' }); k.ball(0.016, '#d9a441', { p: [0, y, 0.235], of: 'metal' }, 8); } k.cyl(0.05, 0.07, 0.02, '#e8574a', { p: [0, 0.53, 0], of: 'glaze' }, 16); k.cyl(0.008, 0.008, 0.26, '#e8574a', { p: [0, 0.66, 0], of: 'metal' }, 6); k.cyl(0.045, 0.1, 0.12, '#e8574a', { p: [0.02, 0.81, 0.02], r: [0.3, 0, -0.2], of: 'glaze' }, 16); k.bulb(0.034, '#ffe9b0', [0.035, 0.76, 0.04]); }); hangingPlant(k, [3.6, 4.4, 0.5], 0.9, '#f4ecdc', '#5b9a5a', 1); });
    against(g, k, 'e', () => { clock(k, [-0.75, 3.1, 0.06], 0.3, '#e8574a'); k.at({ p: [1.0, 4.05, 0.16] }, () => { k.soft(1.35, 0.42, 0.28, 0.06, '#f7f5ef', { of: 'glaze' }); k.box(1.15, 0.05, 0.02, '#cfcbc0', { p: [0, -0.13, 0.142] }); k.bulb(0.012, '#7fe0a0', [0.55, 0.06, 0.145]); }); k.at({ p: [2.95, 0, 0.55], r: [0, 0.3, 0] }, () => { for (const [y, c] of [[0.2, '#e8b23c'], [0.62, '#4f7ad0']] as const) k.soft(0.16, 0.38, 0.05, 0.02, c, { p: [0.35, y, 0.1], r: [-0.2, 0, 0.1], of: 'glaze' }); }); shelf(k, [2.9, 2.75, 0.02], 1.5, '#b98755', 'jars', ['#e8b23c', '#e8574a', '#f4ecdc', '#4f9a8a', '#d98ab0']); });
    against(g, k, 's', (wall) => { picture(wall, k, 4.1, 3.15, 0.8, 1.05, '#26262b', (c, w, h) => { c.fillStyle = '#f2b84b'; c.fillRect(0, 0, w, h); c.fillStyle = '#26326b'; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.32, 0, 7); c.fill(); c.fillStyle = '#f6efe0'; for (let i = 0; i < 5; i++) c.fillRect(w * 0.16 + i * w * 0.145, h * 0.8 - (i % 3) * 16, w * 0.08, 34 + (i % 3) * 16); }, 0.02); picture(wall, k, 3.05, 3.2, 0.7, 0.9, '#26262b', (c, w, h) => { c.fillStyle = '#d9574a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fbe9cf'; c.lineWidth = 9; for (let i = 1; i < 6; i++) { c.beginPath(); c.arc(w / 2, h, i * 32, Math.PI, 0); c.stroke(); } }, -0.03); k.at({ p: [-1.25, 0, 0.35] }, () => { basket(k, [0, 0, 0], 0.2, 0.42, '#9aa5ad', ['#f6efe0', '#f2d06b', '#f6efe0']); }); });
  },
  attic(g, k) {
    // paper stars and a mobile on threads, books in towers, a trunk
    const r = rng(9);
    for (let i = 0; i < 15; i++) { const a = r() * 6.28, d = 2.6 + r() * 1.9, y = 2.75 + r() * 0.7, x = Math.sin(a) * d * 0.8, z = Math.cos(a) * d * 0.8 + 0.9; k.side = `post-top-${Math.round(Math.atan2(x, z) / 0.785) & 7}`; k.line([[x, y + 0.1, z], [x, 4.6, z]], 0.004, '#cdb7e6', 1); if (i % 2) k.glow(new THREE.OctahedronGeometry(0.075 + r() * 0.05), ['#ffe08a', '#ffc4d8', '#c8d8ff'][i % 3], { p: [x, y, z], s: [1, 1.25, 0.5], r: [0, r() * 3, 0] }); else k.add(new THREE.IcosahedronGeometry(0.085), ['#f2c94c', '#ef8fa8', '#8fb3ff'][i % 3], { p: [x, y, z], of: 'glaze' }); } k.side = null;
    const tower = (p: V3, n: number) => k.at({ p }, () => { for (let i = 0; i < n; i++) k.soft(0.34 + r() * 0.1, 0.055, 0.26, 0.01, ['#8c3b52', '#2f5a76', '#e0b04a', '#5b8a6a', '#d9c7e3'][i % 5], { p: [(r() - 0.5) * 0.06, 0.03 + i * 0.058, 0], r: [0, (r() - 0.5) * 0.7, 0], of: 'cloth' }); });
    tower([-4.7, 0, 3.1], 9); tower([-4.3, 0, 3.45], 5); tower([4.5, 0, 0.7], 7); tower([4.75, 0, 1.15], 4);
    k.at({ p: [-4.6, 0, -0.9], r: [0, Math.PI / 2, 0] }, () => { k.soft(1.15, 0.5, 0.62, 0.03, '#8a5636', { p: [0, 0.26, 0], of: 'wood' }); k.cyl(0.31, 0.31, 1.14, '#96603d', { p: [0, 0.5, 0], r: [0, 0, Math.PI / 2], s: [0.6, 1, 1], of: 'wood' }, 22); for (const x of [-0.42, 0.42]) { k.soft(0.07, 0.53, 0.64, 0.01, '#4a2f22', { p: [x, 0.26, 0], of: 'cloth' }); } k.soft(0.12, 0.14, 0.03, 0.01, '#d9a441', { p: [0, 0.46, 0.32], of: 'metal' }); });
    k.at({ p: [4.45, 0, 4.0] }, () => k.plant([0, 0, 0], 1.25, '#d98ab0', '#4f8f7a', 18, 0.85)); crates(k, [-4.4, 0, 4.7], ['#b08455', '#a3774a', '#bb9060']);
    against(g, k, 's', () => clock(k, [0, 3.35, 0.08], 0.27, '#ef8fa8'));
  },
  tatami(g, k) {
    against(g, k, 'w', (wall) => { k.at({ p: [-3.75, 0, 0.6] }, () => { k.cyl(0.18, 0.15, 0.5, '#3f5d6a', { p: [0, 0.25, 0], of: 'glaze' }, 18); [['#c43a31', 0.1], ['#e7d9b8', -0.12]].forEach(([c, r]) => k.at({ p: [(r as number) * 0.5, 0.35, 0], r: [0, 0, r as number] }, () => { k.cyl(0.02, 0.07, 0.95, c as string, { p: [0, 0.35, 0], of: 'cloth' }, 14); k.cyl(0.014, 0.014, 0.3, '#5b3820', { p: [0, 0.95, 0] }, 8); })); }); sconce(wall, k, [3.6, 2.3, 0.12], '#5b3820', '#ffe9c0'); shelf(k, [-0.9, 2.05, 0.1], 1.5, '#7a5232', 'jars', ['#5f7f86', '#e7dcc6', '#9a4a3a', '#3f5d6a', '#b9a06a']); });
    against(g, k, 'e', (wall) => { k.at({ p: [-3.7, 0, 0.6] }, () => { basket(k, [0, 0, 0], 0.28, 0.4, '#b99a62', ['#e7dcc6', '#c43a31', '#5f7f86']); }); k.at({ p: [3.6, 0, 0.5] }, () => { k.soft(0.9, 0.09, 0.42, 0.02, '#7a5232', { p: [0, 0.75, 0], of: 'wood' }); k.soft(0.9, 0.05, 0.42, 0.02, '#7a5232', { p: [0, 0.32, 0], of: 'wood' }); for (const x of [-0.4, 0.4]) k.box(0.05, 0.75, 0.38, '#6a4529', { p: [x, 0.38, 0] }); k.at({ p: [0, 0.35, 0] }, () => jars(k, 0.75, ['#5f7f86', '#e7dcc6', '#9a4a3a'])); k.plant([0, 0.8, 0], 0.7, '#3f5d6a', '#5b8a4f', 14, 0.8); }); sconce(wall, k, [-4.4, 2.3, 0.12], '#5b3820', '#ffe9c0'); });
    k.side = 'top'; for (const [x, z, c] of [[-2.7, 2.2, '#fff0cf'], [2.7, 2.2, '#ffe3c0'], [-2.7, -1.6, '#ffe3c0'], [2.7, -1.6, '#fff0cf']] as const) { k.line([[x, 3.95, z], [x, 4.7, z]], 0.008, '#3a2a22', 1); k.glow(new THREE.SphereGeometry(0.27, 22, 16), c, { p: [x, 3.75, z], s: [1, 0.82, 1] }); for (let i = -2; i <= 2; i++) k.ring(0.272 * Math.cos(i * 0.42), 0.005, '#c9a878', { p: [x, 3.75 + Math.sin(i * 0.42) * 0.225, z], r: [Math.PI / 2, 0, 0], of: 'plain' }); } k.side = null;
  },
  balcony(g, k) {
    trims(k, ['w', 'e', 's'], g, '#e7dcc6', null);
    against(g, k, 'w', (wall) => { for (const [x, d] of [[-0.6, 0.7], [0.55, 1.0], [1.4, 0.6]] as const) hangingPlant(k, [x, 4.6, 0.6], d, ['#c9682f', '#e7dcc6', '#d9a441'][Math.round(d * 10) % 3], '#5fa05a', 1); sconce(wall, k, [3.35, 2.9, 0.06], '#d9a441', '#ffe2a6'); k.at({ p: [1.5, 0, 0.5] }, () => k.plant([0, 0, 0], 1.3, '#c9682f', '#4f8f4a', 18, 0.9)); });
    against(g, k, 'e', (wall) => { hangingPlant(k, [-1.2, 4.6, 0.6], 0.8, '#e7dcc6', '#5fa05a', 1); hangingPlant(k, [2.8, 4.6, 0.6], 1.0, '#c9682f', '#6aa860', 1); sconce(wall, k, [-3.9, 2.9, 0.06], '#d9a441', '#ffe2a6'); });
    // vines along the edge of the roof, and pigeons sheltering from the rain
    for (let i = 0; i < 40; i++) { const x = -6 + (i / 39) * 12, l = 0.25 + k.random() * 0.75; k.line([[x, 4.45, -4.3], [x + 0.05, 4.45 - l, -4.25]], 0.006, '#4f8a43', 2); for (let j = 0; j < l * 9; j++) k.leaf(0.13, 0.085, '#5fa05a', { p: [x + j * 0.004, 4.45 - j * 0.11, -4.27], r: [0.9, k.random() * 6, 0], vary: 0.14 }); }
    bird(k, [-3.1, 1.14, -4.42], 0.6, '#8a93a5', '#b9b3c9'); bird(k, [-2.75, 1.14, -4.42], -0.4, '#79829a', '#a9b3c9');
  },
  sakura(g, k) {
    flowers(k, [-3.7, 0, -2.3], 1.6, 1.2, ['#ff8fb3', '#ffffff', '#c9a0ff'], 26); flowers(k, [4.2, 0, 1.6], 1.4, 1.8, ['#ffd35c', '#ffffff', '#ff8fb3'], 26); flowers(k, [0.9, 0, 4.7], 1.2, 0.9, ['#9bb4ff', '#ffffff'], 18);
    k.at({ p: [3.9, 0, 3.7], r: [0, -0.8, 0] }, () => { basket(k, [0, 0, 0], 0.27, 0.32, '#b58a55', ['#ffffff', '#ff8fb3', '#ffd9a0']); k.ring(0.26, 0.014, '#8a5a34', { p: [0, 0.32, 0] }, Math.PI); k.cyl(0.09, 0.09, 0.26, '#3d7f9c', { p: [0.5, 0.13, 0.1], of: 'glaze' }, 16); k.cyl(0.06, 0.08, 0.07, '#e7dcc6', { p: [0.5, 0.29, 0.1], of: 'glaze' }, 14); });
    // a parasol, well back from the rug
    k.side = 'post-parasol'; k.at({ p: [-6.1, 0, -1.9], r: [0, 0.4, 0] }, () => { k.cyl(0.025, 0.025, 2.0, '#5b3820', { p: [0, 1, 0] }, 8); k.add(new THREE.ConeGeometry(0.95, 0.36, 24, 1, true), '#d3423a', { p: [0, 2.02, 0], of: 'cloth' }); k.add(new THREE.ConeGeometry(0.93, 0.34, 24, 1), '#b5362c', { p: [0, 2.0, 0], of: 'cloth' }); }); k.side = null;
    for (const [x, z, t, c] of [[2.9, 3.2, 2.6, '#e0a83c'], [3.25, 3.05, 1.2, '#7a94c0'], [-3.1, 3.3, -2, '#d98a5a']] as const) bird(k, [x, 0, z], t, c, '#fff3dc');
    k.side = 'far'; for (let i = 0; i < 10; i++) { const a = 1.9 + i * 0.33, d = 9.5 + (i % 3) * 0.9; k.ball(0.42 + (i % 3) * 0.16, '#8f9a92', { p: [Math.sin(a) * d, 0.1, Math.cos(a) * d], s: [1.3, 0.7, 1], r: [0, i, 0], vary: 0.06 }, 9); } k.side = null;
  },
  playground(g, k) {
    lampPost(g, k, [-4.9, 0, -2.9], 3.0, '#2f4a3c', '#fff0c4'); flowers(k, [-5.0, 0, 5.3], 2.2, 1.1, ['#ff8f5a', '#ffd35c', '#ffffff'], 34); flowers(k, [5.4, 0, 2.4], 1.0, 1.7, ['#c9a0ff', '#ff8fb3', '#ffffff'], 30);
    k.at({ p: [-1.6, 0, 5.4], r: [0, Math.PI - 0.2, 0] }, () => { for (const x of [-0.7, 0.7]) { k.box(0.07, 0.42, 0.5, '#33584a', { p: [x, 0.21, 0], of: 'metal' }); k.box(0.07, 0.55, 0.06, '#33584a', { p: [x, 0.68, -0.24], r: [-0.18, 0, 0], of: 'metal' }); } for (let i = 0; i < 4; i++) k.soft(1.7, 0.045, 0.11, 0.015, '#b5703a', { p: [0, 0.44, -0.18 + i * 0.125] }); for (let i = 0; i < 3; i++) k.soft(1.7, 0.1, 0.04, 0.015, '#b5703a', { p: [0, 0.62 + i * 0.13, -0.23 - i * 0.025], r: [-0.18, 0, 0] }); k.soft(0.34, 0.4, 0.18, 0.07, '#4f7ad0', { p: [-0.45, 0.66, 0], of: 'cloth' }); k.soft(0.24, 0.16, 0.05, 0.03, '#ffd35c', { p: [-0.45, 0.6, 0.1], of: 'cloth' }); k.cyl(0.045, 0.045, 0.2, '#e8574a', { p: [0.3, 0.57, 0], of: 'glaze' }, 14); });
    k.at({ p: [4.3, 0, -2.6], r: [0, -0.9, 0] }, () => { k.soft(0.62, 0.05, 0.16, 0.02, '#e8574a', { p: [0, 0.14, 0], of: 'glaze' }); k.cyl(0.018, 0.018, 0.85, '#c9d2dc', { p: [0.3, 0.55, 0], r: [0, 0, 0.12], of: 'metal' }, 10); k.pill(0.02, 0.32, '#26262b', { p: [0.25, 0.98, 0], r: [Math.PI / 2, 0, 0] }); for (const x of [-0.3, 0.34]) k.cyl(0.085, 0.085, 0.04, '#26262b', { p: [x, 0.085, 0], r: [Math.PI / 2, 0, 0], of: 'plain' }, 18); });
    for (const [x, z, t] of [[2.6, 3.6, 2.4], [2.95, 3.35, 1], [-3.4, 1.6, -1]] as const) bird(k, [x, 0, z], t, '#8a7a6a', '#d9c7a8');
  },
  beach(g, k) {
    k.at({ p: [4.6, 0, 3.9], r: [0, -2.2, 0] }, () => { // a little juice stall
      k.box(1.9, 0.9, 0.55, '#c98f55', { p: [0, 0.45, 0], of: 'wood' }); for (let i = 0; i < 8; i++) k.box(0.02, 0.9, 0.56, '#8a5a34', { p: [-0.83 + i * 0.237, 0.45, 0.004], of: 'plain' }); k.soft(2.1, 0.07, 0.75, 0.02, '#e7d3a8', { p: [0, 0.93, 0], of: 'wood' }); for (const x of [-0.95, 0.95]) for (const z of [-0.3, 0.3]) k.cyl(0.035, 0.035, 2.2, '#a8764a', { p: [x, 1.1, z], of: 'wood' }, 9);
      for (let l = 0; l < 4; l++) for (let i = 0; i < 17; i++) for (const s of [-1, 1]) k.leaf(0.62, 0.17, '#c9a35a', { p: [-1.1 + i * 0.137, 2.75 - l * 0.13, s * l * 0.17], r: [0.5, s > 0 ? 0 : Math.PI, 0], vary: 0.1 });
      ['#e8574a', '#f2b84b', '#5fb0a0'].forEach((c, i) => { k.cyl(0.06, 0.045, 0.17, c, { p: [-0.5 + i * 0.26, 1.05, 0.1], of: 'glaze' }, 16); k.cyl(0.006, 0.006, 0.2, '#ffffff', { p: [-0.48 + i * 0.26, 1.17, 0.1], r: [0, 0, -0.25], of: 'plain' }, 5); }); for (let i = 0; i < 5; i++) k.ball(0.095, '#7a5232', { p: [0.42 + (i % 3) * 0.17, 1.06 + Math.floor(i / 3) * 0.14, 0], of: 'fur' }, 12); for (let i = 0; i < 6; i++) k.bulb(0.034, ['#ffd98a', '#ffb0a0', '#c8f0ff'][i % 3], [-0.9 + i * 0.36, 2.05 - Math.sin((i / 5) * Math.PI) * 0.12, 0.36]); });
    halo(g, '#ffd08a', 2.6, [4.4, 1.8, 3.8], 0.4);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 2.9 + ((i * 7) % 10) * 0.33, x = Math.sin(a) * d, z = Math.cos(a) * d; if (i % 3) k.ball(0.045, ['#ffe3d0', '#f4b9a6', '#e7dcc6'][i % 3], { p: [x, 0.02, z], s: [1.2, 0.5, 1], r: [0, i, 0], of: 'glaze' }, 9); else for (let j = 0; j < 5; j++) k.pill(0.017, 0.06, '#f08a5a', { p: [x + Math.sin(j * 1.257) * 0.045, 0.02, z + Math.cos(j * 1.257) * 0.045], r: [Math.PI / 2, j * 1.257, 0] }); }
    k.at({ p: [-3.2, 0, 2.6] }, () => { k.cyl(0.36, 0.44, 0.24, '#d9b98a', { p: [0, 0.12, 0], of: 'fur' }, 22); for (const [x, z, h] of [[0, 0, 0.42], [0.24, 0.14, 0.26], [-0.23, 0.13, 0.28], [0.05, -0.25, 0.24]] as const) { k.cyl(0.1, 0.12, h, '#e2c496', { p: [x, 0.24 + h / 2, z], of: 'fur' }, 16); k.add(new THREE.ConeGeometry(0.12, 0.14, 16), '#d9b98a', { p: [x, 0.31 + h, z], of: 'fur' }); } k.cyl(0.004, 0.004, 0.2, '#5b3820', { p: [0, 0.88, 0], of: 'plain' }, 4); k.box(0.12, 0.07, 0.005, '#e8574a', { p: [0.06, 0.94, 0], of: 'cloth' }); k.cyl(0.13, 0.1, 0.2, '#3d9ac0', { p: [0.62, 0.1, 0.2], of: 'glaze' }, 16); });
  },
  rooftop(g, k) {
    k.at({ p: [-5.4, 0, -2.2] }, () => { for (let i = 0; i < 5; i++) k.at({ p: [Math.sin(i) * 0.2, 0, -1.5 + i * 0.62] }, () => k.plant([0, 0, 0], 0.75 + (i % 3) * 0.25, ['#c9682f', '#2f8f86', '#d9a441'][i % 3], ['#5fa05a', '#4f8f4a'][i % 2], 14, 0.85)); });
    k.at({ p: [5.6, 0, 2.6], r: [0, -1.2, 0] }, () => { k.cyl(0.03, 0.03, 1.4, '#8a8f98', { p: [0, 0.7, 0], of: 'metal' }, 10); k.add(new THREE.SphereGeometry(0.62, 26, 10, 0, 6.283, 0, 0.85), '#d9dde2', { p: [0, 1.25, -0.28], r: [Math.PI / 2 + 0.5, 0, 0], s: [1, 0.72, 1], of: 'metal' }); k.cyl(0.012, 0.012, 0.6, '#8a8f98', { p: [0, 1.6, 0.3], r: [0.9, 0, 0], of: 'metal' }, 6); k.ball(0.05, '#5b606a', { p: [0, 1.72, 0.52] }, 10); });
    crates(k, [-4.6, 0, 4.9], ['#b08455', '#a3774a', '#bb9060', '#a87c50']); basket(k, [3.6, 0, 3.9], 0.34, 0.3, '#b58a55', ['#e8574a', '#f2b84b', '#c2377a', '#2f8f86']);
    k.at({ p: [3.05, 0, 4.3] }, () => { for (let i = 0; i < 3; i++) k.at({ p: [i * 0.3 - 0.3, 0.12, (i % 2) * 0.2], r: [0, i, 0] }, () => { k.cyl(0.09, 0.09, 0.16, ['#ff5f9a', '#ffd23f', '#5bc0eb'][i], { r: [Math.PI / 2, 0, 0], of: 'cloth' }, 18); for (const z of [-0.1, 0.1]) k.cyl(0.12, 0.12, 0.02, '#8a5636', { p: [0, 0, z], r: [Math.PI / 2, 0, 0] }, 18); k.cyl(0.014, 0.014, 0.5, '#8a5636', { r: [Math.PI / 2, 0, 0] }, 8); }); });
    for (const [x, z, t] of [[-2.0, -4.42, 0.4], [-1.65, -4.42, -0.5], [2.6, -4.42, 0.1]] as const) bird(k, [x, 1.13, z], t, '#8a7f95', '#c0aebd');
  },
};

/** The sign over the photos. Until the first round is over, it also says what will hang there. */
export function photoWall(g: THREE.Group, id: RoomId): THREE.Group {
  const spot = PHOTO_SPOTS[id], wall = new THREE.Group(), k = new Kit(wall, 4, false);
  wall.position.set(spot.p[0], spot.line ? 0 : spot.p[1] - 1.75, spot.p[2]); wall.rotation.y = spot.turn; wall.userData.side = spot.side; wall.userData.line = !!spot.line;
  if (spot.line) {
    for (const x of [-1.22, 1.22]) { k.cyl(0.035, 0.045, 2.75, '#8a5a34', { p: [x, 1.37, 0], of: 'wood' }, 10); k.ball(0.055, '#d9a441', { p: [x, 2.77, 0], of: 'metal' }, 12); k.cyl(0.14, 0.17, 0.08, '#8f8a80', { p: [x, 0.04, 0] }, 14); }
    for (const y of ROWS) k.line([[-1.22, y + 0.3, 0], [0, y + 0.27, 0.01], [1.22, y + 0.3, 0]], 0.008, '#f1e4c8', 10);
  }
  k.soft(1.25, 0.26, 0.045, 0.02, '#8f5f38', { p: [0, 2.78, 0.03], of: 'wood' });
  k.finish();
  panel(wall, 1.2, 0.24, paint(512, 102, (c, w, h) => { c.fillStyle = '#fff3d6'; c.font = '700 66px Kalam, cursive'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Our photos', w / 2, h * 0.56); }), { p: [0, 2.78, 0.056] }, { lit: false, clear: true });
  g.add(wall);
  return wall;
}
/** Middle of each row of photos, above the foot of the wall. */
export const ROWS = [2.3, 1.72, 1.14];
