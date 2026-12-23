import * as THREE from 'three';
import { Kit, paint, panel, rng, FLAT } from '../kit.ts';
import { air, type BuildRoom, eachSeat, gradient, halo, lamp, onTable } from './common.ts';
import { extras } from './extras.ts';
import { backTree, clouds, dome, foliage, greenLeaves, ground, tufts } from './outdoors.ts';

/** The colony playground at golden hour, when everyone should already have gone home. */
export const playground: BuildRoom = (g) => {
  const k = new Kit(g, 97), rnd = k.random;
  const red = '#e0503f', blue = '#3f7fc0', yellow = '#f3b83a', green = '#58a55c';
  dome(g, (c, w, h) => {
    const r = rng(12), m = h / 2;
    c.fillStyle = gradient(c, h, [[0, '#5b86c0'], [0.26, '#9fb6d6'], [0.41, '#ffd9a8'], [0.5, '#ffb877']]); c.fillRect(0, 0, w, h);
    const sx = w * 0.3, glow = c.createRadialGradient(sx, m * 0.9, 0, sx, m * 0.9, 330); glow.addColorStop(0, 'rgba(255,250,220,1)'); glow.addColorStop(0.1, 'rgba(255,236,180,.95)'); glow.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = glow; c.fillRect(0, 0, w, h);
    clouds(c, w, r, 16, m * 0.3, m * 0.8, 'rgba(255,232,208,0.45)', 1.05);
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 27; i++) { // apartment blocks
      const bw = 46 + r() * 56, x = (i / 27) * w + r() * 30, t = m - (layer ? 62 : 104) - r() * (layer ? 50 : 60); c.fillStyle = layer ? ['#c98f6f', '#d6a583', '#b98577', '#c9a08a'][i % 4] : '#dcae94'; for (const ox of [0, -w]) { c.fillRect(x + ox, t, bw, h); if (layer) { for (let y = t + 9; y < m; y += 15) for (let dx = 6; dx < bw - 7; dx += 13) { c.fillStyle = r() < 0.3 ? '#ffe7a8' : 'rgba(92,66,80,.5)'; c.fillRect(x + ox + dx, y, 7, 8); } c.fillStyle = '#8c6a66'; c.fillRect(x + ox + bw * 0.6, t - 9, 13, 9); c.fillStyle = ['#c98f6f', '#d6a583', '#b98577', '#c9a08a'][i % 4]; } }
    }
    for (let i = 0; i < 260; i++) { c.fillStyle = ['#6f8f52', '#5b7d4a', '#86a05a'][i % 3]; c.beginPath(); c.arc(r() * w, m - 3 - r() * 15, 9 + r() * 14, 0, 7); c.fill(); }
  });
  ground(g, paint(512, 512, (c) => { c.fillStyle = '#8fae58'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 5000; i++) { c.fillStyle = ['rgba(120,150,70,.55)', 'rgba(170,190,104,.5)', 'rgba(104,136,64,.5)'][i % 3]; c.fillRect(rnd() * 512, rnd() * 512, 2, 3 + rnd() * 6); } }, [22, 22]));
  // soft play surface with painted games
  const pad = panel(g, 17, 17, paint(1024, 1024, (c, w) => {
    c.fillStyle = '#d9b483'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.49, 0, 7); c.fill(); for (let i = 0; i < 9000; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * w * 0.485; c.fillStyle = ['rgba(160,116,70,.35)', 'rgba(244,222,180,.5)', 'rgba(130,96,64,.25)'][i % 3]; c.fillRect(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, 2.5, 2.5); }
    c.fillStyle = '#4f8f9a'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.19, 0, 7); c.fill(); c.fillStyle = '#f3b83a'; for (let i = 0; i < 16; i++) { c.save(); c.translate(w / 2, w / 2); c.rotate(i * 0.3927); c.beginPath(); c.moveTo(-15, -w * 0.18); c.lineTo(0, -w * 0.212); c.lineTo(15, -w * 0.18); c.fill(); c.restore(); }
    c.save(); c.translate(w * 0.3, w * 0.72); c.rotate(0.6); c.lineWidth = 5; c.strokeStyle = '#fdfeff'; c.font = '700 30px "Baloo 2", sans-serif'; c.textAlign = 'center'; [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5]].forEach(([x, y], i) => { c.strokeRect(x * 46 - 23, -y * 46, 46, 46); c.fillStyle = '#fdfeff'; c.fillText(String(i + 1), x * 46, -y * 46 + 33); }); c.restore();
  }), { p: [0, 0.012, 0], r: FLAT }, { clear: true, round: true }); pad.userData.side = 'mid';
  tufts(g, { n: 1100, from: 8.4, to: 21, light: '#ccd982', dark: '#86a452' });
  const trees = [[-10.5, -7.5], [-12, 2.5], [-9, 10], [2.5, 12.5], [11.5, 8], [13, -2], [9.5, -10], [-2, -13.5], [-16, -13], [16, -13], [17, 7], [-17, 12], [7, 18]].flatMap(([x, z]) => backTree(k, [x, 0, z], 4.8 + rnd() * 2.2, '#6b4d38', rnd));
  const leaves = greenLeaves();
  foliage(g, trees, { map: leaves, n: 32, size: 0.72, light: '#cfdc7a', dark: '#46683a', sun: [-0.8, 0.5, 0.2], side: 'far' });
  foliage(g, Array.from({ length: 58 }, (_, i) => { const a = (i / 58) * 6.283; return { p: [Math.sin(a) * 9.6, 0.38, Math.cos(a) * 9.6] as [number, number, number], r: 0.62 }; }).filter((c) => !(Math.abs(c.p[0]) < 1.3 && c.p[2] > 0)), { map: leaves, n: 80, size: 0.32, light: '#b9cf6a', dark: '#456a3c', sun: [-0.8, 0.5, 0.2], side: 'far', seed: 5 });

  const pole = (a: [number, number, number], b: [number, number, number], c: string, r = 0.045) => k.line([a, b], r, c, 2);
  // swings to the north
  const swings: { seat: THREE.Group; o: number }[] = [];
  k.side = 'n';
  k.at({ p: [-0.6, 0, -5.9] }, () => { for (const x of [-2.1, 2.1]) for (const s of [-1, 1]) pole([x, 2.75, 0], [x + Math.sign(x) * 0.2, 0, s * 0.85], red, 0.055); pole([-2.15, 2.75, 0], [2.15, 2.75, 0], yellow, 0.055); });
  k.side = null;
  for (const [x, c] of [[-1.85, blue], [-0.6, yellow], [0.65, green]] as const) { const s = new THREE.Group(); s.position.set(x, 2.72, -5.9); s.userData.side = 'n'; const q = new Kit(s, 3, false); for (const dx of [-0.24, 0.24]) for (let i = 0; i < 21; i++) q.ring(0.026, 0.008, '#8d949c', { p: [dx, -0.06 - i * 0.105, 0], r: [0, i % 2 ? Math.PI / 2 : 0, 0], s: [0.8, 1.8, 1] }); q.soft(0.6, 0.05, 0.24, 0.024, c, { p: [0, -2.24, 0] }); q.finish(); g.add(s); swings.push({ seat: s, o: x }); }
  // slide tower to the east
  k.at({ p: [5.7, 0, -1.6], r: [0, 0.25, 0] }, () => {
    k.side = 'e';
    for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) k.cyl(0.06, 0.06, 3.1, blue, { p: [x, 1.55, z] }, 10);
    k.soft(1.25, 0.09, 1.25, 0.03, yellow, { p: [0, 1.55, 0] }); k.add(new THREE.ConeGeometry(1.12, 0.75, 4), red, { p: [0, 3.42, 0], r: [0, Math.PI / 4, 0] }); k.ball(0.09, yellow, { p: [0, 3.84, 0] }, 10);
    for (const s of [-1]) { for (const y of [1.85, 2.15]) pole([-0.55, y, s * 0.55], [0.55, y, s * 0.55], yellow, 0.03); } for (const y of [1.85, 2.15]) pole([0.55, y, -0.55], [0.55, y, 0.55], yellow, 0.03);
    for (let i = 0; i < 5; i++) pole([0.42, 0.3 + i * 0.3, -1.15 + i * 0.13], [-0.42, 0.3 + i * 0.3, -1.15 + i * 0.13], yellow, 0.028); for (const x of [-0.42, 0.42]) pole([x, 0, -1.28], [x, 1.9, -0.52], red, 0.034);
    // the slide: a curved trough coming down towards the south
    const N = 22; for (let i = 0; i < N; i++) { const f = i / (N - 1), z = 0.62 + f * 2.75, y = 1.56 * (1 - f) ** 1.25 + 0.17 + (f > 0.9 ? 0 : 0), n = (i + 1) / (N - 1), y2 = 1.56 * Math.max(0, 1 - n) ** 1.25 + 0.17, tilt = Math.atan2(y - y2, 2.75 / (N - 1)); k.box(0.62, 0.035, 0.155, red, { p: [0, y, z], r: [tilt, 0, 0] }); for (const s of [-1, 1]) k.soft(0.05, 0.2, 0.16, 0.02, yellow, { p: [s * 0.32, y + 0.08, z], r: [tilt, 0, 0] }); } pole([-0.28, 0, 2.2], [-0.28, 0.6, 2.2], blue, 0.035); pole([0.28, 0, 2.2], [0.28, 0.6, 2.2], blue, 0.035);
    k.side = null;
  });
  // see-saw and spring rider to the west
  k.side = 'w';
  k.at({ p: [-5.6, 0, -2.2], r: [0, 1.2, 0] }, () => { k.add(new THREE.ConeGeometry(0.32, 0.6, 4), blue, { p: [0, 0.3, 0], r: [0, Math.PI / 4, 0] }); k.at({ p: [0, 0.6, 0], r: [0, 0, 0.17] }, () => { k.soft(3.3, 0.07, 0.3, 0.03, yellow); for (const s of [-1, 1]) { k.soft(0.4, 0.06, 0.36, 0.028, red, { p: [s * 1.45, 0.06, 0] }); k.line([[s * 1.12, 0.03, -0.17], [s * 1.12, 0.36, -0.17], [s * 1.12, 0.36, 0.17], [s * 1.12, 0.03, 0.17]], 0.02, blue, 12); } }); });
  k.at({ p: [-5.4, 0, 1.6], r: [0, 1.9, 0] }, () => { for (let i = 0; i < 8; i++) k.ring(0.13, 0.022, '#5b6168', { p: [0, 0.06 + i * 0.055, 0], r: [Math.PI / 2, 0, 0] }); k.soft(0.95, 0.42, 0.24, 0.12, green, { p: [0, 0.68, 0] }); k.soft(0.32, 0.5, 0.2, 0.09, green, { p: [0.42, 0.98, 0], r: [0, 0, -0.35] }); k.soft(0.34, 0.22, 0.2, 0.08, green, { p: [0.62, 1.2, 0] }); k.ball(0.03, '#fdfeff', { p: [0.68, 1.25, 0.1] }, 7); for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.07, 0.15, 5), yellow, { p: [0.36 - i * 0.19, 1.12 - Math.min(1, i) * 0.17, 0] }); k.cyl(0.02, 0.02, 0.5, red, { p: [0.36, 0.98, 0], r: [Math.PI / 2, 0, 0] }, 7); });
  k.side = null;
  // merry-go-round turns by itself, south-east
  const round = new THREE.Group(); round.position.set(5.0, 0, 5.0); round.userData.side = 's'; g.add(round);
  { const q = new Kit(round, 3, false); q.cyl(1.25, 1.25, 0.08, blue, { p: [0, 0.22, 0] }, 28); for (let i = 0; i < 8; i++) q.add(new THREE.CylinderGeometry(1.2, 1.2, 0.085, 8, 1, false, i * 0.785, 0.392), yellow, { p: [0, 0.222, 0] }); q.cyl(0.08, 0.1, 0.95, red, { p: [0, 0.6, 0] }, 12); q.ball(0.13, yellow, { p: [0, 1.12, 0] }); for (let i = 0; i < 6; i++) { const a = i * 1.047; q.line([[Math.sin(a) * 1.12, 0.24, Math.cos(a) * 1.12], [Math.sin(a) * 1.12, 0.92, Math.cos(a) * 1.12], [Math.sin(a) * 0.15, 0.98, Math.cos(a) * 0.15]], 0.026, red, 12); } q.finish(); }
  // climbing dome, south-west
  k.side = 's';
  k.at({ p: [-4.4, 0, 5.4] }, () => { const R = 1.5, at = (a: number, e: number): [number, number, number] => [Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R, Math.cos(a) * Math.cos(e) * R]; for (let i = 0; i < 8; i++) { const a = i * 0.785; for (const [e, e2, c] of [[0, 0.52, blue], [0.52, 1.02, yellow], [1.02, 1.57, red]] as const) { pole(at(a, e), at(a, e2), c, 0.03); if (e2 < 1.5) pole(at(a, e2), at(a + 0.785, e2), c, 0.026); } } });
  // sandpit with a castle, buckets, a forgotten ball
  k.at({ p: [0.9, 0, 6.5] }, () => { for (let i = 0; i < 6; i++) { const a = i * 1.047; k.soft(1.2, 0.2, 0.16, 0.05, ['#a5764a', '#b98a58'][i % 2], { p: [Math.sin(a) * 1.05, 0.1, Math.cos(a) * 1.05], r: [0, a, 0] }); } k.cyl(1.0, 1.0, 0.09, '#ecd3a0', { p: [0, 0.05, 0] }, 24); for (const [x, z, h] of [[-0.25, -0.1, 0.34], [0.2, -0.15, 0.42], [0, 0.22, 0.28]]) { k.cyl(0.13, 0.15, h, '#dfc089', { p: [x, 0.09 + h / 2, z] }, 12); for (let i = 0; i < 5; i++) k.box(0.05, 0.05, 0.05, '#dfc089', { p: [x + Math.sin(i * 1.257) * 0.1, 0.11 + h, z + Math.cos(i * 1.257) * 0.1] }); } k.cyl(0.004, 0.004, 0.22, '#5b6168', { p: [0.2, 0.62, -0.15] }, 4); k.box(0.12, 0.07, 0.006, red, { p: [0.26, 0.69, -0.15] }); k.turned([[0, 0], [0.09, 0], [0.12, 0.17], [0.11, 0.17], [0, 0.03]], blue, { p: [-0.6, 0.09, 0.4], r: [0, 0, 1.2] }); });
  k.side = null;
  k.ball(0.17, '#fdfeff', { p: [3.6, 0.17, 1.9] }, 20); for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 3.5, r = Math.sqrt(1 - y * y); k.ball(0.05, '#26262a', { p: [3.6 + Math.sin(a) * r * 0.145, 0.17 + y * 0.145, 1.9 + Math.cos(a) * r * 0.145] }, 7); }
  k.at({ p: [-3.6, 0, -3.9], r: [0, 0.7, 0] }, () => { k.soft(1.7, 0.07, 0.44, 0.02, '#a5764a', { p: [0, 0.46, 0] }); k.soft(1.7, 0.34, 0.06, 0.02, '#a5764a', { p: [0, 0.78, -0.22], r: [-0.14, 0, 0] }); for (const x of [-0.68, 0.68]) k.soft(0.08, 0.9, 0.46, 0.03, '#4a5058', { p: [x, 0.42, -0.05] }); k.soft(0.42, 0.46, 0.24, 0.1, red, { p: [0.48, 0.73, 0.02] }); k.soft(0.3, 0.2, 0.08, 0.035, '#b5342a', { p: [0.48, 0.65, 0.16] }); k.cyl(0.045, 0.045, 0.22, blue, { p: [0.12, 0.6, 0.05] }, 12); });
  // lamp posts just coming on, with bunting between
  const posts: [number, number][] = [[-7.6, -4.6], [7.6, -4.8], [7.4, 6.9], [-7.4, 7.2]];
  posts.forEach(([x, z]) => { k.side = 'far'; k.cyl(0.05, 0.07, 3.5, '#3a4048', { p: [x, 1.75, z] }, 8); k.cyl(0.04, 0.2, 0.14, '#3a4048', { p: [x, 3.72, z] }, 12); k.glow(new THREE.SphereGeometry(0.16, 14, 10), '#fff0c0', { p: [x, 3.58, z] }); k.side = null; halo(g, '#ffdf9a', 1.8, [x, 3.55, z], 0.5).userData.side = 'far'; });
  posts.forEach(([x, z], i) => { k.side = (['n', 'e', 's', 'w'] as const)[i]; const [x2, z2] = posts[(i + 1) % 4], at = (f: number): [number, number, number] => [x + (x2 - x) * f, 3.45 - Math.sin(f * Math.PI) * 0.7, z + (z2 - z) * f]; k.line([0, 0.25, 0.5, 0.75, 1].map(at), 0.008, '#4a4038', 20); const n = 22, turn = Math.atan2(x2 - x, z2 - z); for (let j = 1; j < n; j++) { const p = at(j / n); k.add(new THREE.ConeGeometry(0.17, 0.3, 3), [red, yellow, blue, green, '#fdfeff'][j % 5], { p: [p[0], p[1] - 0.15, p[2]], r: [Math.PI, turn + Math.PI / 2, 0], s: [1, 1, 0.05] }); } }); k.side = null;

  eachSeat(k, (i) => { // painted tyres to sit on
    const c = [red, yellow, blue, green][i % 4]; for (const y of [0.1, 0.27]) k.add(new THREE.TorusGeometry(0.28, 0.115, 12, 26), y < 0.2 ? c : [yellow, blue, red, '#fdfeff'][i % 4], { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); k.cyl(0.3, 0.3, 0.07, '#a5764a', { p: [0, 0.39, 0] }, 24); k.cyl(0.27, 0.27, 0.02, c, { p: [0, 0.43, 0] }, 24);
  });
  k.cyl(1.3, 1.3, 0.09, '#d9d3c4', { p: [0, 0.7, 0] }, 48); k.cyl(0.24, 0.38, 0.68, '#c9c2b2', { p: [0, 0.34, 0] }, 20); k.cyl(0.62, 0.66, 0.06, '#c9c2b2', { p: [0, 0.03, 0] }, 24);
  panel(g, 2.56, 2.56, paint(1024, 1024, (c, w) => { c.fillStyle = '#5a98a0'; c.fillRect(0, 0, w, w); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(20,50,60,${rnd() * 0.16})`; c.fillRect(rnd() * w, rnd() * w, 3, 3); } c.translate(w / 2, w / 2); for (let i = 0; i < 24; i++) { c.fillStyle = [red, yellow, blue, green][i % 4]; c.beginPath(); c.arc(0, 0, w * 0.49, i * 0.2618, (i + 1) * 0.2618); c.arc(0, 0, w * 0.44, (i + 1) * 0.2618, i * 0.2618, true); c.fill(); } c.strokeStyle = 'rgba(253,254,255,.7)'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, w * 0.2, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * 0.785); c.fillStyle = 'rgba(243,184,58,.95)'; c.beginPath(); c.moveTo(-26, -w * 0.21); c.lineTo(0, -w * 0.29); c.lineTo(26, -w * 0.21); c.fill(); c.restore(); } }), { p: [0, 0.7465, 0], r: FLAT }, { round: true });
  for (const [s, c] of [[0, '#f08a3a'], [3, '#8fcf5a'], [6, '#f0607a']] as const) onTable(k, s, 0.7465, () => { k.turned([[0, 0], [0.045, 0], [0.058, 0.15], [0.052, 0.15], [0.04, 0.015], [0, 0.015]], '#e6f1f2', {}, 14); k.cyl(0.051, 0.043, 0.11, c, { p: [0, 0.068, 0] }, 12); k.cyl(0.006, 0.006, 0.22, '#fdfeff', { p: [0.02, 0.15, 0], r: [0, 0, -0.18] }, 5); });
  onTable(k, 4, 0.7465, () => { k.soft(0.36, 0.02, 0.26, 0.008, '#fdf6e0', { p: [0, 0.01, 0] }); for (let i = 0; i < 3; i++) { k.soft(0.13, 0.09, 0.13, 0.035, '#e0a650', { p: [-0.11 + i * 0.11, 0.06, (i % 2) * 0.05 - 0.02], r: [0, i, 0] }); k.ball(0.032, '#c43a31', { p: [-0.11 + i * 0.11, 0.105, (i % 2) * 0.05 - 0.02] }, 7); } });
  onTable(k, 1, 0.7465, () => { for (let i = 0; i < 5; i++) k.ball(0.034, ['#7fc4d8', '#e0503f', '#8fcf5a', '#f3b83a', '#b58ad6'][i], { p: [Math.sin(i * 2) * 0.08, 0.034, Math.cos(i * 2) * 0.07] }, 12); });
  lamp(g, '#ffd9a0', 8, [-2.5, 3.2, 3], 8);
  const dust = air(g, 0.75, [], '#ffe8b8', 60);
  extras.playground(g, k);
  k.finish();
  return {
    tableHeight: 0.7465, seatHeight: 0.47, floor: false, background: '#f0b98a', door: [[0, 9.5], [0, 3.2]], bounce: 0.8, exposure: 1.0,
    key: { color: '#ffd49a', power: 3.3, from: [-13, 9.5, 5], sun: true }, sky: ['#cfdcf0', '#c99a78', 0.9], haze: { color: '#f7c79c', from: 14, to: 52 },
    tick(t) { dust(t); swings.forEach(({ seat, o }) => { seat.rotation.x = Math.sin(t * 1.55 + o * 1.3) * (0.12 + 0.12 * Math.abs(Math.sin(o + 1))); }); round.rotation.y = t * 0.28; },
  };
};
