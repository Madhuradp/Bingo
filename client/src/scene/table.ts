import * as THREE from 'three';
import type { RoomId } from '../../../shared/types.ts';
import type { Kit, Place } from './kit.ts';
import { onTable } from './rooms/common.ts';

// What everyone drinks and nibbles while the chits go round. The names are in shared/treats.ts.
type V3 = [number, number, number];
export interface Drink {
  /** Stands on 0,0,0. Whoever drinks it sits on the -z side. */
  draw: (k: Kit, seat: number) => void;
  /** The point that goes to the mouth, height and depth: the near rim, or the end of the straw. */
  lip: [number, number];
  /** How far it tips when they drink, and how wide it is to hold. */
  tilt: number; wide: number;
  hot?: boolean;
}
/** `piece` is what they hold, with its best side to +z. `plate` is where it comes from. */
export interface Snack { piece: (k: Kit) => void; plate: (k: Kit) => void }

/** Small rings and glazed bands, with no more corners than their size needs. */
const hoop = (k: Kit, r: number, tube: number, color: string, place: Place, arc = Math.PI * 2) => k.add(new THREE.TorusGeometry(r, tube, 5, arc < 4 ? 10 : 18, arc), color, { of: 'glaze', ...place });

const CUPS = ['#b5463b', '#3d6a66', '#e7dcc6', '#d99b4a', '#55748c', '#b5463b', '#8a5a7a', '#6f8f5a'];
const mug = (colors: string[], drink: string, extra?: (k: Kit) => void): Drink => ({
  lip: [0.12, -0.06], tilt: 0.85, wide: 0.066, hot: true,
  draw(k, seat) {
    k.turned([[0, 0], [0.05, 0], [0.057, 0.01], [0.062, 0.115], [0.058, 0.121], [0.053, 0.115], [0.05, 0.02], [0, 0.02]], colors[seat % colors.length], {}, 22);
    k.cyl(0.0535, 0.0535, 0.004, drink, { p: [0, 0.103, 0], of: 'glaze' }, 18);
    hoop(k, 0.034, 0.011, colors[seat % colors.length], { p: [0.068, 0.062, 0] });
    extra?.(k);
  },
});
/** A small tea glass: the tea shows through, with clear glass at the foot and the rim. */
const glass = (waist: number): Drink => ({
  lip: [0.108, -0.048], tilt: 0.95, wide: 0.052, hot: true,
  draw(k) {
    k.turned([[0, 0], [0.037, 0], [0.04, 0.006], [0.038, 0.014], [0, 0.014]], '#d8ebe6', {}, 18);
    k.turned([[0, 0.013], [0.038, 0.013], [waist, 0.05], [0.046, 0.086], [0, 0.088]], '#c07c40', {}, 18);
    k.turned([[0.046, 0.085], [0.05, 0.108], [0.0465, 0.109], [0.043, 0.088]], '#d8ebe6', {}, 18);
    // the ridges of a pressed glass, below and above the waist
    for (let i = 0; i < 9; i++) k.at({ r: [0, i * 0.698, 0] }, () => { for (const [y0, r0, y1, r1] of [[0.014, 0.038, 0.05, waist], [0.05, waist, 0.086, 0.046]]) k.box(0.004, Math.hypot(y1 - y0, r1 - r0), 0.003, '#dca56a', { p: [0, (y0 + y1) / 2, (r0 + r1) / 2 + 0.0008], r: [Math.atan2(r1 - r0, y1 - y0), 0, 0], of: 'glaze' }); });
  },
});
const teacup = (colors: string[]): Drink => ({
  lip: [0.1, -0.052], tilt: 0.9, wide: 0.06, hot: true,
  draw(k, seat) {
    const c = colors[seat % colors.length];
    k.turned([[0, 0], [0.036, 0], [0.04, 0.008], [0.055, 0.045], [0.056, 0.1], [0.052, 0.104], [0.048, 0.1], [0.044, 0.02], [0, 0.02]], c, {}, 20);
    k.cyl(0.0485, 0.0465, 0.006, '#a5bf5e', { p: [0, 0.084, 0], of: 'glaze' }, 18);
    hoop(k, 0.0563, 0.0035, '#fff8ea', { p: [0, 0.066, 0], r: [Math.PI / 2, 0, 0] });
  },
});
const straw = (k: Kit, p: V3, lean: number, length: number, color: string) => {
  k.at({ p, r: [-lean, 0, 0] }, () => { k.cyl(0.0075, 0.0075, length, color, { of: 'glaze' }, 8); for (let i = -2; i <= 2; i++) k.cyl(0.0084, 0.0084, length * 0.05, '#ffffff', { p: [0, i * length * 0.18, 0], of: 'plain' }, 8); });
};
const dish = (k: Kit, r: number, color: string, rim?: string) => { k.turned([[0, 0], [r * 0.62, 0], [r, 0.022], [r * 0.97, 0.027], [r * 0.6, 0.01], [0, 0.01]], color, {}, 26); if (rim) k.add(new THREE.TorusGeometry(r * 0.975, 0.0045, 4, 26), rim, { p: [0, 0.0245, 0], r: [Math.PI / 2, 0, 0], of: 'glaze' }); };
/** Heaped up: a ring at the bottom, a few on top. */
const heap = (n: number, r: number, y: number, step: number, put: (p: V3, i: number) => void) => { for (let i = 0; i < n; i++) { const top = i >= Math.ceil(n * 0.68), a = i * 2.4; put([Math.sin(a) * r * (top ? 0.45 : 1), y + (top ? step : 0), Math.cos(a) * r * (top ? 0.45 : 1)], i); } };

const cookie = (k: Kit, n = 8) => { k.at({ r: [Math.PI / 2, 0, 0] }, () => k.turned([[0, -0.009], [0.046, -0.009], [0.055, -0.001], [0.05, 0.007], [0, 0.011]], '#cf9550', { of: 'fur' }, n * 2)); for (const [x, y] of [[0.02, 0.022], [-0.026, 0.014], [0.004, -0.028], [-0.012, 0.036], [0.034, -0.012]] as const) k.ball(0.0085, '#54301f', { p: [x, y, 0.0085], s: [1, 1, 0.6], of: 'glaze' }, n - 2); };
const laddoo = (k: Kit, r = 0.047, bumps = 26) => { k.ball(r, '#f2ac34', { of: 'fur', vary: 0.04 }, 12); for (let i = 0; i < bumps; i++) { const y = 1 - (2 * (i + 0.5)) / bumps, s = Math.sqrt(1 - y * y), a = i * 2.4; k.ball(r * 0.24, i % 5 ? '#f7bc4c' : '#e8902a', { p: [Math.sin(a) * s * r * 0.92, y * r * 0.92, Math.cos(a) * s * r * 0.92], of: 'fur' }, 6); } };
const slice = (k: Kit) => {
  const s = new THREE.Shape(); s.moveTo(0, -0.075); s.lineTo(0.052, 0.045); s.quadraticCurveTo(0, 0.062, -0.052, 0.045); s.closePath();
  k.add(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 2 }), '#f6c562', { p: [0, 0, -0.004], of: 'fur' });
  k.limb([[-0.055, 0.044, 0.002], [0, 0.062, 0.002], [0.055, 0.044, 0.002]], 0.014, 0.014, '#d99a52', 9, 'fur');
  for (const [x, y] of [[-0.02, 0.022], [0.022, 0.012], [0, -0.026]] as const) k.cyl(0.0125, 0.0125, 0.006, '#c93f35', { p: [x, y, 0.008], r: [Math.PI / 2, 0, 0], of: 'glaze' }, 12);
};
const popcorn = (k: Kit, r = 0.02) => { for (let i = 0; i < 6; i++) k.ball(r * (0.85 + (i % 3) * 0.14), i === 4 ? '#f2c85a' : '#fff6da', { p: [Math.sin(i * 1.9) * r * 0.85, Math.cos(i * 1.9) * r * 0.8, Math.sin(i * 2.9) * r * 0.6], vary: 0.03, of: 'fur' }, 7); };
const mikan = (k: Kit, n = 18) => { k.ball(0.052, '#f8942c', { s: [1, 0.86, 1], of: 'glaze' }, n); k.ball(0.007, '#4f7a3a', { p: [0, 0.045, 0], of: 'plain' }, 6); k.leaf(0.05, 0.028, '#5b8f42', { p: [0, 0.046, 0], r: [-0.25, 0.9, 0], of: 'fur' }); };
const pakora = (k: Kit, n = 5) => { k.ball(0.04, '#d08a35', { s: [1.15, 0.85, 0.9], vary: 0.1, of: 'fur' }, 9); for (let i = 0; i < n; i++) k.ball(0.021, i % 2 ? '#dd9c44' : '#c0782a', { p: [Math.sin(i * 1.4) * 0.034, Math.cos(i * 1.4) * 0.024, 0.012 - (i % 2) * 0.018], vary: 0.08, of: 'fur' }, 7); };
const dango = (k: Kit, n = 14) => { k.cyl(0.0045, 0.0045, 0.21, '#d9b48a', { p: [0, -0.03, 0], of: 'plain' }, 6); (['#f9a9bd', '#fffdf6', '#a9c96c'] as const).forEach((c, i) => k.ball(0.031, c, { p: [0, 0.045 - i * 0.052, 0], s: [1, 0.92, 1], of: 'glaze' }, n)); };
const cupcake = (k: Kit, n = 14) => { k.cyl(0.046, 0.034, 0.052, '#7fc4e8', { p: [0, -0.03, 0], of: 'cloth' }, 18); for (let i = 0; i < 10; i++) { const a = i * 0.6283; k.box(0.0055, 0.05, 0.003, '#f6fbff', { p: [Math.sin(a) * 0.041, -0.03, Math.cos(a) * 0.041], r: [0.23, a, 0], of: 'plain' }); } k.ball(0.05, '#ff9dbc', { p: [0, 0.002, 0], s: [1, 0.46, 1], of: 'fur' }, n); k.ball(0.038, '#ffaec8', { p: [0, 0.024, 0], s: [1, 0.5, 1], of: 'fur' }, n); k.ball(0.024, '#ffc0d4', { p: [0, 0.042, 0], s: [1, 0.6, 1], of: 'fur' }, n - 2); k.ball(0.014, '#e2333f', { p: [0, 0.062, 0], of: 'glaze' }, 8); };
const corn = (k: Kit, rows = 11) => k.at({ r: [0, 0, 0.12] }, () => { k.pill(0.026, 0.11, '#f0bd3a', { r: [0, 0, Math.PI / 2], of: 'glaze' }); for (let i = 0; i < rows; i++) { const x = -0.062 + (i * 0.124) / (rows - 1); k.at({ p: [x, 0, 0], r: [0, Math.PI / 2, 0] }, () => k.add(new THREE.TorusGeometry(0.0265 - Math.max(0, x - 0.03) * 0.18, rows > 8 ? 0.0058 : 0.0085, 4, 12), i % 4 === 2 ? '#a8702a' : '#ffd458', { of: 'glaze' })); } for (const s of [-1, 0, 1]) k.at({ p: [-0.062, s * 0.012, 0.004], r: [0, -Math.PI / 2, 0] }, () => k.leaf(0.075, 0.032, '#9dbb62', { r: [s * 0.4, 0, 0], of: 'fur' })); });
const samosa = (k: Kit, fine = true) => {
  const s = new THREE.Shape(); s.moveTo(-0.044, -0.034); s.quadraticCurveTo(0, -0.045, 0.044, -0.034); s.quadraticCurveTo(0.054, -0.028, 0.046, -0.014); s.quadraticCurveTo(0.028, 0.022, 0.009, 0.043); s.quadraticCurveTo(0, 0.052, -0.009, 0.043); s.quadraticCurveTo(-0.028, 0.022, -0.046, -0.014); s.quadraticCurveTo(-0.054, -0.028, -0.044, -0.034);
  k.add(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.011, bevelThickness: 0.015, bevelSegments: fine ? 3 : 2, curveSegments: fine ? 4 : 3 }), '#e9a94f', { p: [0, 0, -0.01], of: 'fur' });
  for (let i = 0; i < 7; i++) k.ball(0.0085, '#d08f3c', { p: [-0.042 + i * 0.014, -0.041 - Math.sin((i / 6) * Math.PI) * 0.005, 0], s: [0.9, 0.9, 2.1], of: 'fur' }, fine ? 6 : 5);
  if (fine) for (const [x, y] of [[-0.014, 0.004], [0.015, -0.012], [0.002, 0.026]] as const) k.ball(0.0032, '#bd7c30', { p: [x, y, 0.0245], of: 'plain' }, 5);
};

const nankhatai = (k: Kit, n = 18) => { k.at({ r: [Math.PI / 2, 0, 0] }, () => k.turned([[0, -0.013], [0.043, -0.013], [0.053, -0.004], [0.049, 0.008], [0.028, 0.018], [0, 0.02]], '#e6b878', { of: 'fur', vary: 0.04 }, n)); for (const r of [0, Math.PI / 2]) k.box(0.05, 0.0035, 0.003, '#bf8646', { p: [0, 0, 0.0195], r: [0, 0, r + 0.4], of: 'plain' }); k.ball(0.011, '#7fa050', { p: [0, 0, 0.02], s: [1.2, 0.8, 0.6], of: 'plain' }, 7); };
const marshmallow = (k: Kit, n = 16) => { k.cyl(0.0045, 0.0045, 0.2, '#a5764a', { p: [0, -0.07, 0], of: 'plain' }, 6); for (const y of [0.034, -0.026]) { k.turned([[0, -0.027], [0.026, -0.027], [0.033, -0.018], [0.034, 0.016], [0.027, 0.027], [0, 0.028]], '#fff4e2', { p: [0, y, 0], of: 'fur' }, n); k.turned([[0.0343, -0.004], [0.0352, 0.013], [0.028, 0.0275], [0, 0.029]], '#efc894', { p: [0, y, 0], of: 'fur' }, n); for (let i = 0; i < 5; i++) k.ball(0.011, i % 2 ? '#c98a4c' : '#dba765', { p: [Math.sin(i * 1.26) * 0.029, y + 0.013 + (i % 2) * 0.006, Math.cos(i * 1.26) * 0.029], s: [1, 0.8, 0.7], r: [0, i * 1.26, 0], of: 'fur' }, 7); } };

const leafMat = (k: Kit, w: number, d: number) => { k.soft(w, 0.012, d, 0.005, '#4f8a45', { p: [0, 0.006, 0], of: 'fur' }); k.box(w * 0.96, 0.004, 0.008, '#7fb069', { p: [0, 0.013, 0], of: 'plain' }); };

export const TABLE: Record<RoomId, { drink: Drink; snack: Snack }> = {
  cabin: { drink: mug(CUPS, '#6a3f28'), snack: { piece: cookie, plate(k) { dish(k, 0.155, '#f1e8d6', '#b5463b'); heap(8, 0.074, 0.024, 0.02, (p, i) => k.at({ p, r: [-Math.PI / 2 + (i % 3 - 1) * 0.12, i * 0.7, 0] }, () => cookie(k, 6))); } } },
  baithak: { drink: glass(0.041), snack: { piece: laddoo, plate(k) { dish(k, 0.155, '#d9a441'); heap(9, 0.082, 0.052, 0.056, (p) => k.at({ p }, () => laddoo(k, 0.043, 0))); } } },
  hostel: { drink: mug(['#d9603f', '#3f8a86', '#4a7cb0', '#f0b03f'], '#4a2c1c'), snack: { piece: slice, plate(k) { k.cyl(0.165, 0.165, 0.014, '#c89a62', { p: [0, 0.007, 0] }, 28); for (let i = 0; i < 6; i++) if (i !== 1) k.at({ r: [0, i * 1.0472, 0] }, () => k.at({ p: [0, 0.02, 0.078], r: [-Math.PI / 2, 0, Math.PI], s: 1.12 }, () => slice(k))); } } },
  attic: {
    drink: mug(['#e08c78', '#5c6ab0', '#f0c56a', '#6fa394'], '#7a4a30', (k) => { for (let i = 0; i < 4; i++) k.soft(0.025, 0.02, 0.025, 0.008, i === 1 ? '#ffc9d6' : '#fff8f0', { p: [Math.sin(i * 1.7) * 0.024, 0.112, Math.cos(i * 1.7) * 0.024], r: [0, i, 0.1], of: 'fur' }); }),
    snack: { piece: (k) => popcorn(k, 0.027), plate(k) { k.turned([[0, 0], [0.09, 0], [0.15, 0.09], [0.143, 0.094], [0.085, 0.015], [0, 0.015]], '#e8606e', {}, 24); for (let i = 0; i < 8; i++) { const a = i * 0.7854; k.limb([[Math.sin(a) * 0.094, 0.006, Math.cos(a) * 0.094], [Math.sin(a) * 0.151, 0.088, Math.cos(a) * 0.151]], 0.0065, 0.009, '#fff6ea', 6, 'glaze'); } for (let i = 0; i < 34; i++) { const r = Math.sqrt(i / 34) * 0.125; k.ball(0.026, i % 6 ? '#fff4d2' : '#f5d06c', { p: [Math.sin(i * 2.4) * r, 0.088 + (1 - i / 34) * 0.05, Math.cos(i * 2.4) * r], vary: 0.05, of: 'fur' }, 6); } } },
  },
  tatami: { drink: teacup(['#4f6d6a', '#e8dcc4', '#3f5d7f', '#b8493f']), snack: { piece: mikan, plate(k) { k.turned([[0, 0], [0.09, 0], [0.155, 0.062], [0.148, 0.066], [0.085, 0.014], [0, 0.014]], '#7a5232', { of: 'wood' }, 24); heap(8, 0.078, 0.056, 0.062, (p, i) => k.at({ p, r: [0, i, 0] }, () => mikan(k, 12))); } } },
  balcony: { drink: glass(0.034), snack: { piece: pakora, plate(k) { dish(k, 0.155, '#f3ead8', '#4c7a9c'); heap(9, 0.07, 0.044, 0.044, (p, i) => k.at({ p, r: [0, i, 0] }, () => pakora(k, 2))); k.turned([[0, 0], [0.03, 0], [0.038, 0.03], [0.034, 0.03], [0, 0.02]], '#f3ead8', { p: [0.104, 0.018, 0.074] }, 14); k.cyl(0.033, 0.03, 0.006, '#5f9a3c', { p: [0.104, 0.043, 0.074], of: 'glaze' }, 14); } } },
  sakura: { drink: teacup(['#4f6d6a', '#f2e4c8', '#b8493f', '#d98aa0']), snack: { piece: dango, plate(k) { dish(k, 0.15, '#f9f2e2', '#e89ab0'); for (let i = 0; i < 4; i++) k.at({ p: [(i - 1.5) * 0.062, 0.042 + (i % 2) * 0.004, 0.012], r: [-Math.PI / 2, (i - 1.5) * 0.06, 0] }, () => dango(k, 10)); } } },
  playground: {
    drink: { lip: [0.262, -0.052], tilt: 0.06, wide: 0.062, draw(k, seat) {
      const c = ['#ffb23c', '#9bd65e', '#ff7f94'][seat % 3];
      k.turned([[0, 0], [0.042, 0], [0.045, 0.012], [0, 0.013]], '#e2f1f3', {}, 18); k.turned([[0, 0.012], [0.044, 0.012], [0.054, 0.122], [0, 0.124]], c, {}, 20); k.turned([[0.054, 0.12], [0.058, 0.152], [0.054, 0.153], [0.05, 0.122]], '#e2f1f3', {}, 20);
      for (const [x, z] of [[-0.02, 0.012], [0.018, 0.022], [0.006, -0.012]] as const) k.soft(0.026, 0.022, 0.026, 0.006, '#f2fbff', { p: [x, 0.126, z], r: [0.2, x * 30, 0.2], of: 'glaze' });
      straw(k, [0, 0.16, -0.02], 0.3, 0.215, '#e8574a'); k.at({ p: [0.05, 0.155, 0.02], r: [0, 1.1, 0] }, () => { k.cyl(0.03, 0.03, 0.008, '#ffd84a', { r: [Math.PI / 2, 0, 0], of: 'glaze' }, 18); k.cyl(0.024, 0.024, 0.01, '#fff2a8', { r: [Math.PI / 2, 0, 0], of: 'glaze' }, 16); });
    } },
    snack: { piece: cupcake, plate(k) { dish(k, 0.155, '#fdf6e0', '#7fc4e8'); for (let i = 0; i < 5; i++) k.at({ p: [Math.sin(i * 1.2566) * 0.083, 0.075, Math.cos(i * 1.2566) * 0.083], r: [0, i, 0] }, () => cupcake(k, 9)); } },
  },
  beach: {
    drink: { lip: [0.33, -0.058], tilt: 0.08, wide: 0.104, draw(k) {
      k.ball(0.1, '#86b45e', { p: [0, 0.086, 0], s: [1, 0.94, 1], of: 'fur' }, 18); k.cyl(0.056, 0.056, 0.012, '#fff8ea', { p: [0, 0.172, 0], of: 'fur' }, 20); k.cyl(0.038, 0.038, 0.014, '#e6f3f2', { p: [0, 0.173, 0], of: 'glaze' }, 18);
      straw(k, [0, 0.24, -0.032], 0.28, 0.19, '#e8684a'); k.at({ p: [0.036, 0.17, 0.02], r: [0.18, 0, -0.32] }, () => { k.cyl(0.0035, 0.0035, 0.15, '#e8d3a8', { p: [0, 0.06, 0], of: 'plain' }, 5); k.add(new THREE.ConeGeometry(0.07, 0.032, 12), '#ffbf4d', { p: [0, 0.13, 0], of: 'cloth' }); k.add(new THREE.ConeGeometry(0.036, 0.018, 12), '#ff6f7d', { p: [0, 0.141, 0], of: 'cloth' }); });
    } },
    snack: { piece: corn, plate(k) { k.soft(0.3, 0.018, 0.2, 0.008, '#8d6239', { p: [0, 0.009, 0], of: 'wood' }); for (let i = 0; i < 4; i++) k.at({ p: [i === 3 ? 0.01 : 0, i === 3 ? 0.09 : 0.047, i === 3 ? 0 : (i - 1) * 0.058], r: [0, (i % 2) * Math.PI, 0] }, () => corn(k, 7)); k.at({ p: [0.12, 0.024, 0.072] }, () => { k.add(new THREE.SphereGeometry(0.03, 12, 6, 0, Math.PI), '#b5d84a', { r: [0, -0.6, 0], of: 'glaze' }); }); } },
  },
  rooftop: {
    drink: { lip: [0.092, -0.05], tilt: 0.95, wide: 0.058, hot: true, draw(k) {
      k.turned([[0, 0], [0.032, 0], [0.036, 0.008], [0.054, 0.08], [0.058, 0.092], [0.052, 0.094], [0.046, 0.08], [0.03, 0.014], [0, 0.014]], '#c2683f', { of: 'plain' }, 20); hoop(k, 0.0445, 0.0035, '#f3d9b4', { p: [0, 0.045, 0], r: [Math.PI / 2, 0, 0], of: 'plain' }); k.cyl(0.049, 0.045, 0.01, '#c8894c', { p: [0, 0.078, 0], of: 'glaze' }, 18);
    } },
    snack: { piece: samosa, plate(k) { dish(k, 0.158, '#d9a441'); leafMat(k, 0.17, 0.17); heap(8, 0.077, 0.064, 0.06, (p, i) => k.at({ p, r: [0, i * 0.9, 0] }, () => samosa(k, false))); k.turned([[0, 0], [0.03, 0], [0.036, 0.03], [0.032, 0.03], [0, 0.02]], '#d9a441', { p: [0.108, 0.018, 0.07] }, 14); k.cyl(0.031, 0.028, 0.006, '#4f9a48', { p: [0.108, 0.043, 0.07], of: 'glaze' }, 14); } },
  },
  grandparents: {
    drink: { lip: [0.122, -0.05], tilt: 0.9, wide: 0.056, hot: true, draw(k) { // warm milk in a steel tumbler
      k.turned([[0, 0], [0.04, 0], [0.043, 0.006], [0.049, 0.112], [0.055, 0.124], [0.0535, 0.127], [0.046, 0.114], [0.04, 0.012], [0, 0.012]], '#cfd6dc', { of: 'metal' }, 22); for (const y of [0.04, 0.052]) hoop(k, 0.0448 + y * 0.03, 0.002, '#aeb8c2', { p: [0, y, 0], r: [Math.PI / 2, 0, 0], of: 'metal' });
      k.cyl(0.0465, 0.0465, 0.005, '#fbe3a4', { p: [0, 0.108, 0], of: 'glaze' }, 18); for (let i = 0; i < 5; i++) k.ball(0.0065, i % 2 ? '#8fae5a' : '#e2a53a', { p: [Math.sin(i * 2.4) * 0.024, 0.111, Math.cos(i * 2.4) * 0.024], s: [1.4, 0.4, 0.7], r: [0, i, 0], of: 'plain' }, 6);
    } },
    snack: { piece: nankhatai, plate(k) { dish(k, 0.155, '#fffaf0', '#3f7f6a'); heap(9, 0.08, 0.034, 0.03, (p, i) => k.at({ p, r: [-Math.PI / 2 + ((i % 3) - 1) * 0.1, i * 0.8, 0] }, () => nankhatai(k, 12))); } },
  },
  camp: {
    drink: { lip: [0.102, -0.058], tilt: 0.9, wide: 0.066, hot: true, draw(k, seat) { // enamel mugs, white with a coloured rim
      const c = ['#d9503f', '#2f6fa8', '#e8a23c', '#3f8a6a'][seat % 4]; k.turned([[0, 0], [0.054, 0], [0.059, 0.006], [0.06, 0.1], [0.056, 0.102], [0.053, 0.014], [0, 0.014]], '#f4f6f8', {}, 22); hoop(k, 0.0592, 0.0045, c, { p: [0, 0.102, 0], r: [Math.PI / 2, 0, 0] }); hoop(k, 0.031, 0.007, '#f4f6f8', { p: [0.066, 0.053, 0] });
      for (let i = 0; i < 9; i++) k.ball(0.0045, c, { p: [Math.sin(i * 2.4) * 0.06, 0.02 + ((i * 7) % 9) * 0.008, Math.cos(i * 2.4) * 0.06], of: 'plain' }, 5); k.cyl(0.055, 0.055, 0.004, '#a8602c', { p: [0, 0.087, 0], of: 'glaze' }, 18);
    } },
    snack: { piece: marshmallow, plate(k) { dish(k, 0.155, '#f4f6f8', '#2f6fa8'); for (let i = 0; i < 6; i++) k.at({ p: [(i % 3 - 1) * 0.072, i < 3 ? 0.052 : 0.112, 0.035 - (i < 3 ? 0 : 0.012)], r: [-Math.PI / 2, 0, (i % 3 - 1) * -0.2], s: 0.92 }, () => marshmallow(k, 10)); } },
  },
};

/** One plate between every two chairs, so everyone has one beside them: on the left from an even chair, on the right from an odd one. */
export function plates(k: Kit, room: RoomId, y: number) { for (const slot of [0, 2, 4, 6]) onTable(k, slot, y, () => TABLE[room].snack.plate(k)); }
/** Where that plate is, seen from a chair: sideways, and how far in. */
export const beside = (seat: number): V3 => [seat % 2 ? -0.4286 : 0.4286, 0, 0.7653];

/** A teapot or kettle, for topping up. */
export function pot(k: Kit, color: string, handle = '#8d6239') {
  k.turned([[0, 0], [0.075, 0], [0.112, 0.045], [0.115, 0.08], [0.09, 0.135], [0.045, 0.155], [0, 0.157]], color, {}, 24); hoop(k, 0.047, 0.006, color, { p: [0, 0.153, 0], r: [Math.PI / 2, 0, 0] }); k.ball(0.018, color, { p: [0, 0.175, 0], of: 'glaze' }, 10);
  k.limb([[0.09, 0.065, 0], [0.15, 0.09, 0], [0.175, 0.145, 0]], 0.026, 0.013, color, 10, 'glaze'); k.ring(0.09, 0.009, handle, { p: [0, 0.145, 0], of: 'plain' }, Math.PI);
}
