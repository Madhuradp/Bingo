import * as THREE from 'three';
import { Kit } from './kit.ts';
import type { HeadKit } from './mascots.ts';

// Festive things to wear, from shared/festive.ts. Every one has to look right on every mascot, so each head says where things sit.
type V3 = [number, number, number];

/**
 * For heads that aren't simply round. `cap` and `crown`: how high it goes round the head, and half the width and depth there.
 * `top`: where antlers and party hats stand. Everyone else is worked out from the shape of their head.
 */
interface Fit { cap?: V3; crown?: V3; top?: V3; x?: number; z?: number; size?: number }
const HAIR: Fit = { cap: [0.165, 0.232, 0.224], crown: [0.125, 0.262, 0.256], top: [0, 0.262, 0] };
const FIT: Record<string, Fit> = {
  asha: HAIR, kabir: HAIR, mia: HAIR, tara: HAIR, zoe: HAIR, leo: HAIR, noor: HAIR, wizard: HAIR, chef: HAIR, king: HAIR,
  arjun: { cap: [0.17, 0.24, 0.23], crown: [0.15, 0.292, 0.262], top: [0, 0.315, -0.02], z: -0.015 },
  pirate: { cap: [0.17, 0.222, 0.216], crown: [0.135, 0.252, 0.246], top: [0, 0.26, 0] },
  ninja: { crown: [0.18, 0.2, 0.18] },
  frog: { crown: [0.182, 0.145, 0.125], z: -0.035 },
  astronaut: { cap: [0.235, 0.19, 0.172], crown: [0.17, 0.258, 0.24], top: [0, 0.28, 0] },
  lion: { cap: [0.25, 0.19, 0.15], crown: [0.2, 0.25, 0.19], top: [0, 0.315, 0] },
  sheep: { cap: [0.235, 0.18, 0.165], crown: [0.175, 0.25, 0.225], top: [0, 0.29, 0], z: -0.01 },
  cloud: { cap: [0.24, 0.175, 0.155], crown: [0.16, 0.26, 0.2], top: [0, 0.305, -0.04], z: -0.035 },
  mango: { cap: [0.22, 0.18, 0.176], crown: [0.16, 0.236, 0.236], top: [0, 0.275, 0] },
  samosa: { cap: [0.262, 0.165, 0.2], crown: [0.13, 0.245, 0.2], top: [0, 0.35, 0.01], z: -0.01 },
  icecream: { cap: [0.285, 0.172, 0.16], crown: [0.25, 0.2, 0.185], top: [0, 0.355, -0.02], z: -0.02 },
  cactus: { cap: [0.225, 0.18, 0.172], crown: [0.16, 0.24, 0.232], top: [0, 0.275, 0] },
  momo: { top: [0, 0.245, 0] },
  chai: { cap: [0.225, 0.2, 0.19], crown: [0.2, 0.285, 0.285], top: [0, 0.2, 0] },
  strawberry: { cap: [0.215, 0.185, 0.155], crown: [0.16, 0.255, 0.215], top: [0, 0.262, 0] },
  boba: { cap: [0.26, 0.208, 0.208], crown: [0.205, 0.28, 0.28], top: [0, 0.3, 0] },
  snowman: { top: [0, 0.262, 0] },
};
/** Bots are boxes. */
const BOX: Fit = { cap: [0.2, 0.2, 0.165], crown: [0.185, 0.262, 0.2], top: [0, 0.2, 0] };

const flower = (k: Kit, p: V3, r: number, color: string, heart: string) => k.at({ p, r: [0, Math.atan2(p[0], p[2]), 0] }, () => {
  // a marigold is a pompom: a ring of petals, a smaller one on top, and a darker middle
  k.ball(r * 0.86, color, { s: [1, 1, 0.75], of: 'fur' }, 8);
  for (let i = 0; i < 7; i++) { const a = i * 0.8976; k.ball(r * 0.4, color, { p: [Math.sin(a) * r * 0.82, Math.cos(a) * r * 0.82, r * 0.2], s: [1, 1, 0.8], vary: 0.06, of: 'fur' }, 5); }
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; k.ball(r * 0.36, heart, { p: [Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36, r * 0.64], vary: 0.06, of: 'fur' }, 5); }
});
const holly = (k: Kit, p: V3, s = 1) => k.at({ p, s }, () => {
  for (const a of [-1.25, 1.25]) k.leaf(0.085, 0.052, '#3f8f4c', { r: [-0.35, a, 0], of: 'fur' });
  for (let i = 0; i < 3; i++) k.ball(0.0175, '#e23b41', { p: [Math.sin(i * 2.094) * 0.017, 0.014, Math.cos(i * 2.094) * 0.017], of: 'glaze' }, 10);
});

/** `w` and `d` are the head's half width and depth where the brim sits. */
const AROUND: Record<string, (k: Kit, w: number, d: number) => void> = {
  santa(k, w, d) {
    const r = (w + d) / 2, h = 0.6 + r * 2.2;
    k.at({ s: [w / r, 1, d / r] }, () => k.limb([[0, -0.01, 0], [0, 0.11 * h, -0.005], [0.015, 0.2 * h, -0.015], [0.085, 0.275 * h, -0.02], [0.18, 0.255 * h, 0], [0.235, 0.16 * h, 0.02]], r * 1.02, 0.026, '#e2383f', 18, 'cloth'));
    k.at({ s: [w / r, 1, d / r] }, () => { k.ring(r, 0.036, '#fffaf3', { r: [Math.PI / 2, 0, 0], of: 'fur' }); for (let i = 0; i < 18; i++) { const a = i * 0.349; k.ball(0.04, '#fffaf3', { p: [Math.sin(a) * r * 1.03, (i % 2) * 0.012 - 0.006, Math.cos(a) * r * 1.03], of: 'fur' }, 7); } });
    k.ball(0.054, '#fffaf3', { p: [0.243 * (w / r), 0.13 * h, 0.022], of: 'fur' }, 14);
    for (let i = 0; i < 7; i++) k.ball(0.028, '#fffaf3', { p: [0.243 * (w / r) + Math.sin(i * 2.4) * 0.036, 0.13 * h + Math.cos(i * 2.4) * 0.036, 0.022 + Math.sin(i * 1.7) * 0.032], of: 'fur' }, 7);
  },
  marigold(k, w, d) {
    const n = Math.round((w + d) * 17) * 2;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, big = i % 2; flower(k, [Math.sin(a) * w * 1.02, big ? 0.006 : -0.008, Math.cos(a) * d * 1.02], big ? 0.05 : 0.043, big ? '#ff9226' : '#ffcf45', big ? '#ea6f10' : '#ffa62b'); }
    for (const [a, s] of [[-0.42, -1], [0.42, 1], [-1.15, -1], [1.15, 1]]) k.leaf(0.105, 0.05, '#5fa44c', { p: [Math.sin(a) * w * 1.1, -0.022, Math.cos(a) * d * 1.1], r: [0.32, a + s * 1.2, 0], vary: 0.08, of: 'fur' });
  },
};
const ON_TOP: Record<string, (k: Kit) => void> = {
  antlers(k) {
    const horn = '#a8764a', tip = '#c9986a';
    for (const s of [-1, 1]) k.at({ p: [s * 0.075, -0.01, 0], r: [0.05, 0, -s * 0.3] }, () => {
      k.limb([[0, -0.03, 0], [s * 0.008, 0.07, 0], [s * 0.045, 0.15, 0], [s * 0.04, 0.24, 0]], 0.026, 0.017, horn, 10, 'fur');
      k.limb([[s * 0.012, 0.085, 0], [s * -0.03, 0.135, 0.005], [s * -0.035, 0.175, 0.005]], 0.019, 0.014, horn, 9, 'fur');
      k.limb([[s * 0.04, 0.145, 0], [s * 0.1, 0.165, 0], [s * 0.125, 0.215, 0]], 0.019, 0.014, horn, 9, 'fur');
      for (const [x, y, r] of [[0.04, 0.245, 0.02], [-0.035, 0.18, 0.017], [0.127, 0.22, 0.017]] as const) k.ball(r, tip, { p: [s * x, y, 0.002], of: 'fur' }, 10);
    });
    holly(k, [0, 0.005, 0.05], 1.15);
  },
  party(k) {
    const colors = ['#ff6b8b', '#ffd35c', '#5bc4c0', '#ffd35c', '#ff6b8b', '#8f7be0'], n = colors.length, h = 0.27, r = 0.108;
    colors.forEach((c, i) => { const a = r * (1 - i / n), b = r * (1 - (i + 1) / n); k.add(new THREE.CylinderGeometry(Math.max(0.004, b), a, h / n, 26, 1, i > 0), c, { p: [0, (h * (i + 0.5)) / n, 0], of: 'cloth' }); });
    for (let i = 0; i < 16; i++) { const a = i * 0.3927; k.ball(0.02, i % 2 ? '#ffffff' : '#ffeef3', { p: [Math.sin(a) * r * 1.02, 0.004, Math.cos(a) * r * 1.02], of: 'fur' }, 8); }
    k.ball(0.03, '#ffffff', { p: [0, h + 0.008, 0], of: 'fur' }, 10);
    for (let i = 0; i < 9; i++) k.ball(0.017, ['#ffd35c', '#ff6b8b', '#5bc4c0'][i % 3], { p: [Math.sin(i * 2.4) * 0.026, h + 0.01 + Math.cos(i * 1.3) * 0.022, Math.cos(i * 2.4) * 0.026], of: 'fur' }, 7);
  },
};

/** Puts it on: returns where it sits, and draws it round that point. */
export function dress(k: Kit, wear: string, mascot: string, head: HeadKit): V3 {
  const f = FIT[mascot] ?? (mascot.startsWith('bot') ? BOX : {}), { top } = head.skull;
  if (AROUND[wear]) {
    const cap = wear === 'santa', y = top - (cap ? 0.058 : 0.105), [at, w, d] = (cap ? f.cap : f.crown) ?? [y, ...head.girth(y)];
    k.at({ r: [cap ? -0.14 : -0.2, 0, cap ? -0.12 : 0] }, () => AROUND[wear](k, w, d));
    return [f.x ?? 0, at, f.z ?? 0];
  }
  if (!ON_TOP[wear]) return [0, 0, 0];
  k.at({ r: [-0.08, 0, wear === 'party' ? -0.16 : 0], s: f.size ?? 1 }, () => ON_TOP[wear](k));
  return f.top ?? [0, top - 0.012, 0];
}
