import * as THREE from 'three';
import { Kit, paint, panel } from '../kit.ts';
import { ELDERS, HeadKit } from '../mascots.ts';

type V3 = [number, number, number];

/** Someone who lives here and sits still: body, head and arms, with the hips at 0,0,0 and the face to +z. */
export function sitter(who: keyof typeof ELDERS, hands: [V3, V3]) {
  const d = ELDERS[who], wide = d.wide ?? 1, root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), arms = new THREE.Group(), k = new Kit(body, 5, false), of = d.stuff;
  k.turned([[0, -0.085], [0.11, -0.075], [0.192, -0.015], [0.23, 0.08], [0.226, 0.17], [0.196, 0.28], [0.156, 0.38], [0.11, 0.455], [0.07, 0.5], [0, 0.52]], d.top, { s: [1.04 * wide, 1, 0.88 * wide], of }, 28);
  for (const x of [-1, 1]) k.ball(0.074, d.sleeve ?? d.top, { p: [x * 0.17 * wide, 0.405, 0.01], of }, 14);
  d.body?.(k); k.finish();
  const h = new HeadKit(head); h.draw(d.head); head.position.y = 0.752; body.add(head);
  const a = new Kit(arms, 5, false);
  hands.forEach((to, i) => {
    const s = i ? -1 : 1, from = new THREE.Vector3(s * 0.17 * wide, 0.405, 0.01), hand = new THREE.Vector3(...to), elbow = from.clone().lerp(hand, 0.5).add(new THREE.Vector3(s * 0.09, -0.1, -0.03));
    a.limb([from.toArray() as V3, elbow.toArray() as V3, from.clone().lerp(hand, 0.93).toArray() as V3], 0.068, 0.052, d.sleeve ?? d.top, 14, of); a.ball(0.066, d.paw, { p: to, s: [1, 0.72, 1.1], of: 'plain' }, 14);
    if (who === 'grandma') for (const f of [0.8, 0.87]) { const p = from.clone().lerp(hand, f); a.at({ p: p.toArray() as V3 }, () => { const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), hand.clone().sub(elbow).normalize()), 'YXZ'); a.ring(0.062, 0.009, f > 0.85 ? '#e8b23c' : '#3f8a6a', { r: [q.x, q.y, q.z], of: 'glaze' }); }); }
  });
  a.finish(); root.add(body, arms);
  return { root, body, head, arms, eyes: h.eyes, happy: h.happy };
}
/** Looks down at what they are doing, and every so often up at the game, and smiles. */
export function glance(s: ReturnType<typeof sitter>, t: number, every: number, down: number, turn = 0) {
  const f = (t % every) / every, up = THREE.MathUtils.smoothstep(f, 0.56, 0.62) * (1 - THREE.MathUtils.smoothstep(f, 0.94, 1));
  s.head.rotation.set(down * (1 - up) + 0.06 * up + Math.sin(t * 0.9) * 0.012, turn * (1 - up), Math.sin(t * 0.5) * 0.03 + up * 0.07);
  const happy = f > 0.7 && f < 0.9; s.happy.visible = happy; s.eyes.visible = !happy; s.eyes.scale.y = t % 4.3 < 0.13 ? 0.12 : 1;
  s.body.scale.y = 1 + Math.sin(t * 1.5) * 0.006;
}

/** Grandma in her rocking chair, with a scarf that is never quite finished. The rockers stand on the floor. */
export function grandma() {
  const g = new THREE.Group(), k = new Kit(g, 9, false), wood = '#8a5230';
  for (const s of [-1, 1]) {
    k.limb([[s * 0.36, 0.13, 0.72], [s * 0.36, 0.035, 0.36], [s * 0.36, 0.022, 0], [s * 0.36, 0.06, -0.42], [s * 0.36, 0.17, -0.78]], 0.032, 0.03, wood, 9);
    for (const [z, h] of [[0.3, 0.66], [-0.3, 0.5]] as const) k.cyl(0.026, 0.026, h, wood, { p: [s * 0.36, 0.04 + h / 2, z] }, 10);
    k.soft(0.1, 0.045, 0.76, 0.02, wood, { p: [s * 0.36, 0.71, 0.04] }); k.limb([[s * 0.36, 0.4, -0.28], [s * 0.34, 0.95, -0.4], [s * 0.31, 1.52, -0.56]], 0.03, 0.026, wood, 9); k.ball(0.042, wood, { p: [s * 0.31, 1.55, -0.565], of: 'wood' }, 10);
  }
  k.soft(0.74, 0.05, 0.7, 0.02, wood, { p: [0, 0.42, 0] }); for (const [y, h] of [[1.42, 0.17], [1.0, 0.05]] as const) k.soft(0.62, h, 0.035, 0.014, wood, { p: [0, y, -0.4 - (y - 0.95) * 0.28], r: [-0.26, 0, 0] }); for (let i = 0; i < 6; i++) k.cyl(0.013, 0.013, 0.95, wood, { p: [-0.225 + i * 0.09, 0.9, -0.375], r: [-0.25, 0, 0] }, 7);
  // patchwork cushions
  k.soft(0.68, 0.11, 0.62, 0.052, '#3f7f6a', { p: [0, 0.49, 0.01] }); k.soft(0.58, 0.62, 0.1, 0.045, '#e8c070', { p: [0, 0.92, -0.32], r: [-0.24, 0, 0] }); for (let i = 0; i < 9; i++) k.soft(0.165, 0.165, 0.02, 0.009, ['#c9574a', '#f3ead6', '#4f8f8a'][(i + Math.floor(i / 3)) % 3], { p: [(i % 3 - 1) * 0.175, 0.75 + Math.floor(i / 3) * 0.17, -0.225 - Math.floor(i / 3) * 0.042], r: [-0.24, 0, 0], of: 'cloth' });
  const S = 1.16, me = sitter('grandma', [[0.1, 0.23, 0.35], [-0.1, 0.23, 0.35]]); me.root.position.set(0, 0.62, -0.02); me.root.scale.setScalar(S); g.add(me.root);
  // the sari over her knees, down to her slippers
  k.at({ p: [0, 0.6, 0], s: S }, () => {
    k.limb([[0, 0.0, -0.02], [0, 0.03, 0.22], [0, -0.02, 0.37], [0, -0.2, 0.43], [0, -0.4, 0.44]], 0.215, 0.23, '#b0334a', 20, 'cloth'); k.ring(0.222, 0.018, '#e8b23c', { p: [0, -0.385, 0.44], r: [Math.PI / 2, 0, 0], of: 'cloth' }); for (const x of [-0.09, 0.09]) k.soft(0.12, 0.07, 0.24, 0.033, '#8a5636', { p: [x, -0.43, 0.56] });
    for (let i = 0; i < 7; i++) k.pill(0.014, 0.28, '#c23d54', { p: [-0.13 + i * 0.043, -0.2, 0.625 - Math.abs(i - 3) * 0.018] });
  });
  // knitting
  const w = new Kit(me.arms, 5, false); for (const s of [-1, 1]) w.at({ p: [s * 0.05, 0.3, 0.4], r: [0.5, 0, s * 0.95] }, () => { w.cyl(0.007, 0.007, 0.36, '#d9c7a3', { of: 'plain' }, 6); w.ball(0.017, '#c9574a', { p: [0, 0.18, 0], of: 'glaze' }, 8); });
  for (let i = 0; i < 9; i++) w.soft(0.19, 0.055, 0.03, 0.013, ['#f0a63c', '#3f8a8a', '#f3ead6'][i % 3], { p: [Math.sin(i * 0.5) * 0.008, 0.245 - i * 0.036, 0.415 + (i < 4 ? i * 0.02 : 0.075 + (i - 4) * 0.012)], r: [i < 5 ? -0.5 : -0.1, 0, 0], of: 'cloth' });
  w.finish(); k.finish();
  return { root: g, tick(t: number) { g.rotation.x = Math.sin(t * 1.25) * 0.045; glance(me, t + 3, 17, 0.36); me.arms.position.y = Math.abs(Math.sin(t * 5)) * 0.007; me.arms.rotation.z = Math.sin(t * 5) * 0.012; } };
}

/** Grandpa with the morning paper, which he has been reading since breakfast. */
export function grandpa() {
  const g = new THREE.Group(), k = new Kit(g, 9, false), green = '#3f6f63', wood = '#7a4a2c';
  // a deep old armchair with crochet on its back
  for (const x of [-0.42, 0.42]) for (const z of [-0.3, 0.42]) k.cyl(0.035, 0.024, 0.16, wood, { p: [x, 0.08, z] }, 9);
  k.soft(1.0, 0.3, 0.94, 0.09, green, { p: [0, 0.29, 0.05] }); k.soft(0.7, 0.17, 0.74, 0.08, '#4a7d70', { p: [0, 0.48, 0.12] }); k.soft(0.98, 1.05, 0.26, 0.12, green, { p: [0, 0.92, -0.38], r: [-0.14, 0, 0] }); for (const s of [-1, 1]) { k.soft(0.24, 0.5, 0.92, 0.11, green, { p: [s * 0.48, 0.56, 0.06] }); k.soft(0.2, 0.028, 0.34, 0.012, '#fff6e2', { p: [s * 0.48, 0.812, 0.2], of: 'cloth' }); k.ball(0.13, green, { p: [s * 0.4, 1.28, -0.4], s: [0.8, 1, 0.9], of: 'cloth' }, 14); }
  k.soft(0.62, 0.38, 0.03, 0.013, '#fff6e2', { p: [0, 1.27, -0.285], r: [-0.14, 0, 0], of: 'cloth' }); for (let i = 0; i < 9; i++) k.ball(0.032, '#fff6e2', { p: [-0.28 + i * 0.07, 1.085, -0.252], s: [1, 1, 0.4], of: 'cloth' }, 8);
  const S = 1.18, me = sitter('grandpa', [[0.24, 0.22, 0.37], [-0.24, 0.22, 0.37]]); me.root.position.set(0, 0.64, 0.02); me.root.scale.setScalar(S); g.add(me.root);
  k.at({ p: [0, 0.62, 0.02], s: S }, () => { for (const s of [-1, 1]) { k.limb([[s * 0.1, 0.02, 0.02], [s * 0.125, 0.045, 0.24], [s * 0.125, 0.0, 0.4], [s * 0.12, -0.2, 0.45], [s * 0.12, -0.4, 0.44]], 0.1, 0.085, '#fbf7ee', 14, 'cloth'); k.soft(0.12, 0.07, 0.25, 0.033, '#7a4a2c', { p: [s * 0.12, -0.45, 0.52] }); } });
  // the paper: two pages, no real news
  const page = (seed: number) => paint(256, 330, (c, w, h) => { c.fillStyle = '#f4efe2'; c.fillRect(0, 0, w, h); c.fillStyle = '#5c5a58'; if (seed) { c.fillRect(20, 18, w - 40, 22); c.fillRect(20, 48, w - 40, 3); } for (let col = 0; col < 3; col++) for (let y = seed ? 64 : 20; y < h - 16; y += 9) { if (col === 1 && y > 90 && y < 190) continue; c.fillStyle = 'rgba(90,88,86,.62)'; c.fillRect(18 + col * 76, y, 58 + ((y * 7 + col * 13) % 12), 3.4); } c.fillStyle = '#9db6bd'; c.fillRect(92, 96, 72, 88); c.fillStyle = '#e3b45c'; c.beginPath(); c.arc(128, 128, 15, 0, 7); c.fill(); c.fillStyle = '#6f8f78'; c.beginPath(); c.moveTo(92, 184); c.lineTo(118, 146); c.lineTo(138, 168); c.lineTo(150, 154); c.lineTo(164, 184); c.fill(); });
  for (const s of [-1, 1]) { const m = panel(me.arms, 0.27, 0.35, page(s > 0 ? 1 : 0), { p: [s * 0.13, 0.27, 0.4], r: [-0.62, s * 0.24, 0] }); (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; m.castShadow = true; }
  k.finish();
  return { root: g, tick(t: number) { glance(me, t, 21, 0.4, Math.sin(t * 0.35) * 0.1); me.arms.position.y = Math.sin(t * 1.5) * 0.004; } };
}

/** A ball of wool. */
export function wool(k: Kit, color: string, r = 0.1) { k.ball(r, color, { p: [0, r, 0], of: 'cloth' }, 16); for (let i = 0; i < 6; i++) k.ring(r * 1.005, r * 0.07, color, { p: [0, r, 0], r: [i * 0.55, i * 1.1, 0], vary: 0.12, of: 'cloth' }); }
