import * as THREE from 'three';
import { Kit, paint, panel, rng, FLAT } from '../kit.ts';
import { air, type BuildRoom, eachSeat, gradient, halo, lamp, lights, onTable } from './common.ts';
import { extras } from './extras.ts';
import { clouds, dome, foliage, greenLeaves, ground, hills, water } from './outdoors.ts';

/** Warm sand, a bonfire, waves in the dark and far too many stars. */
export const beach: BuildRoom = (g) => {
  const k = new Kit(g, 113), rnd = k.random;
  dome(g, (c, w, h) => {
    const r = rng(21), m = h / 2;
    c.fillStyle = gradient(c, h, [[0, '#0b1233'], [0.28, '#1b2a5e'], [0.43, '#3d4f8f'], [0.5, '#8a6fa0']]); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const band = i < 1500, x = r() * w, y = band ? m * (0.42 + 0.3 * Math.sin((x / w) * 6.283)) + (r() - 0.5) * (r() * 190) : r() ** 0.8 * m * 0.95; if (y > m * 0.94 || y < 0) continue; c.fillStyle = `rgba(${225 + r() * 30},${228 + r() * 27},255,${(band ? 0.22 : 0.4) + r() * 0.55})`; c.beginPath(); c.arc(x, y, r() < 0.04 ? 2.3 : 0.6 + r() * 0.9, 0, 7); c.fill(); }
    clouds(c, w, r, 26, m * 0.34, m * 0.62, 'rgba(150,140,210,0.055)', 1.8);
    const mx = w * 0.56, my = m * 0.7, gl = c.createRadialGradient(mx, my, 18, mx, my, 210); gl.addColorStop(0, 'rgba(255,246,214,.62)'); gl.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = gl; c.fillRect(0, 0, w, h); c.fillStyle = '#fff7dc'; c.beginPath(); c.arc(mx, my, 27, 0, 7); c.fill(); c.fillStyle = 'rgba(214,196,150,.45)'; for (const [x, y, s] of [[-8, -6, 6], [9, 3, 8], [-3, 11, 5]]) { c.beginPath(); c.arc(mx + x, my + y, s, 0, 7); c.fill(); }
    hills(c, w, m, 40, '#232c56', 2.4, h);
    // sea on the horizon to the north
    c.fillStyle = '#2c3f78'; c.fillRect(w * 0.27, m - 7, w * 0.46, 50); for (let i = 0; i < 9; i++) { c.fillStyle = '#ffd98a'; c.fillRect(w * (0.05 + i * 0.022), m - 7 - (i % 3) * 5, 3, 3); }
  }, -Math.PI / 2);
  ground(g, paint(512, 512, (c) => { c.fillStyle = '#d3b184'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { c.fillStyle = ['rgba(150,112,72,.32)', 'rgba(248,226,184,.4)', 'rgba(112,84,60,.18)'][i % 3]; c.fillRect(rnd() * 512, rnd() * 512, 2, 2); } c.lineWidth = 5; for (let i = 0; i < 26; i++) { const y = i * 20; c.strokeStyle = i % 2 ? 'rgba(146,108,70,.07)' : 'rgba(255,234,196,.08)'; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(150, y + 14, 330, y - 14, 512, y); c.stroke(); } }, [22, 22]));
  const sea = water(g, 110, 46, [0, 0.02, -30.4], '#24407a', '#a9c4ee', true);
  // moon path on the water
  const path = panel(g, 5, 34, paint(64, 256, (c) => { const r = rng(3); for (let i = 0; i < 260; i++) { const y = r() * 256, s = 4 + (y / 256) * 20; c.fillStyle = `rgba(255,246,214,${0.14 + r() * 0.4})`; c.fillRect(32 - s / 2 + (r() - 0.5) * s * 1.3, y, 3 + r() * 9, 1.6); } }), { p: [4.5, 0.045, -28], r: FLAT }, { lit: false, clear: true }); path.userData.side = 'far';

  // bonfire
  k.side = 'n';
  k.at({ p: [-3.1, 0, -3.9] }, () => {
    for (let i = 0; i < 13; i++) { const a = i * 0.483; k.ball(0.17 + rnd() * 0.05, '#7f7a78', { p: [Math.sin(a) * 0.82, 0.08, Math.cos(a) * 0.82], s: [1.15, 0.8, 1], vary: 0.09 }, 9); }
    k.cyl(0.7, 0.72, 0.05, '#2b211d', { p: [0, 0.03, 0] }, 20); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.cyl(0.055, 0.08, 1.2, '#5b3a24', { p: [Math.sin(a) * 0.27, 0.47, Math.cos(a) * 0.27], r: [-0.52, a, 0], vary: 0.06 }, 8); }
    for (let i = 0; i < 12; i++) k.glow(new THREE.SphereGeometry(0.05, 6, 5), i % 2 ? '#ff7a2a' : '#ffb347', { p: [Math.sin(i * 2.4) * 0.4, 0.08, Math.cos(i * 2.4) * 0.4], s: [1, 0.6, 1] });
  });
  k.side = null;
  const flames = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.17 - (i % 3) * 0.03, 0.95 - (i % 4) * 0.13, 8).translate(0, 0.45, 0), new THREE.MeshBasicMaterial({ color: ['#ff6a1c', '#ff8f2a', '#ffb53c', '#ffe08a'][i % 4], toneMapped: false, transparent: true, opacity: 0.93, fog: false })); m.position.set(-3.1 + Math.sin(i * 2.4) * 0.24, 0.24, -3.9 + Math.cos(i * 2.4) * 0.24); m.userData.side = 'n'; g.add(m); return m; });
  const fire = lamp(g, '#ff9a4a', 46, [-2.95, 1.25, -3.55], 14), glow = halo(g, '#ff8a3a', 5, [-3.1, 1.0, -3.7], 0.55);
  const N = 44, sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 5, 4), new THREE.MeshBasicMaterial({ color: '#ffc46a', toneMapped: false }), N); sparks.userData.side = 'n'; sparks.frustumCulled = false; g.add(sparks);
  // logs round the fire, a guitar, a cooler box
  for (const [x, z, r, s] of [[-4.9, -3.0, 0.5, 'w'], [-3.6, -5.4, 1.45, 'n']] as const) { k.side = s; k.at({ p: [x, 0.17, z], r: [0, r, 0] }, () => { k.cyl(0.18, 0.2, 1.8, '#7d5a3c', { r: [Math.PI / 2, 0, 0], vary: 0.05 }, 12); for (const e of [-0.905, 0.905]) k.cyl(0.15, 0.15, 0.01, '#d3a873', { p: [0, 0, e], r: [Math.PI / 2, 0, 0] }, 14); }); } k.side = null;
  k.side = 'w';
  k.at({ p: [-5.1, 0.02, -1.4], r: [0, 1.1, 0] }, () => k.at({ r: [-0.42, 0, 0.1] }, () => { k.cyl(0.24, 0.24, 0.1, '#d08a45', { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0] }); k.cyl(0.185, 0.185, 0.1, '#d08a45', { p: [0, 0.63, 0], r: [Math.PI / 2, 0, 0] }); k.box(0.26, 0.3, 0.1, '#d08a45', { p: [0, 0.48, 0] }); k.cyl(0.075, 0.075, 0.104, '#2e1c17', { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] }); k.box(0.06, 0.8, 0.04, '#4a2c20', { p: [0, 1.1, 0.045] }); k.soft(0.1, 0.18, 0.045, 0.02, '#4a2c20', { p: [0, 1.56, 0.03] }); }));
  // tent
  k.at({ p: [-5.9, 0, 2.4], r: [0, 1.25, 0] }, () => { for (const s of [-1, 1]) k.box(2.35, 0.03, 2.6, ['#e8a24a', '#d9804a'][s < 0 ? 0 : 1], { p: [s * 0.62, 0.98, 0], r: [0, 0, -s * 1.01] }); for (const z of [-1.28, 1.28]) for (const s of [-1, 1]) k.cyl(0.026, 0.026, 2.4, '#8d6239', { p: [s * 0.61, 1.02, z], r: [0, 0, s * 0.545] }, 7); k.soft(2.0, 0.14, 2.2, 0.06, '#4a6fa5', { p: [0, 0.08, 0] }); k.soft(0.6, 0.2, 0.4, 0.09, '#f2e4c8', { p: [-0.4, 0.24, -0.75] }); k.glow(new THREE.SphereGeometry(0.09, 12, 9), '#ffe0a0', { p: [0, 1.35, 0.3] }); });
  k.side = null;
  halo(g, '#ffd08a', 1.5, [-5.7, 1.3, 2.4], 0.5); lamp(g, '#ffc98a', 7, [-5.2, 1.4, 2.4], 5);
  // surfboards, boat, umbrella
  k.side = 'e';
  for (const [x, z, c, c2, r] of [[5.4, -2.9, '#3f9aa8', '#fdfeff', 0.1], [5.9, -2.3, '#e8684a', '#ffe08a', -0.08]] as const) k.at({ p: [x, 0, z], r: [0, -0.9, r] }, () => { k.ball(1, c, { p: [0, 1.05, 0], s: [0.29, 1.12, 0.05] }, 24); k.box(0.05, 2.0, 0.108, c2, { p: [0, 1.05, 0] }); });
  k.at({ p: [5.6, 0, 2.2], r: [0, -1.2, 0] }, () => { k.cyl(0.035, 0.035, 2.6, '#f2e4c8', { p: [0, 1.25, 0], r: [0, 0, 0.12] }, 8); for (let i = 0; i < 8; i++) k.add(new THREE.ConeGeometry(1.35, 0.5, 8, 1, false, i * 0.785, 0.785), i % 2 ? '#fdfeff' : '#e8684a', { p: [-0.16, 2.5, 0], r: [0, 0, 0.12] }); k.soft(0.75, 0.06, 1.9, 0.03, '#3f9aa8', { p: [0.2, 0.05, 0.3] }); for (let i = 0; i < 5; i++) k.box(0.752, 0.064, 0.14, '#fdfeff', { p: [0.2, 0.05, -0.4 + i * 0.35] }); k.soft(0.62, 0.42, 0.4, 0.05, '#e8684a', { p: [-0.75, 0.22, 0.4] }); k.soft(0.66, 0.09, 0.44, 0.035, '#fdfeff', { p: [-0.75, 0.46, 0.4] }); });
  k.side = 's';
  k.at({ p: [1.6, 0, 6.2], r: [0, 1.35, 0.13] }, () => { const n = 37; for (let i = 0; i < n; i++) { const f = i / (n - 1) * 2 - 1, w = 0.62 * Math.sqrt(1 - f * f * 0.94), y = 0.16 + f * f * 0.36; for (const s of [-1, 1]) { k.box(0.06, 0.24, 0.135, '#3f7f9a', { p: [s * w, y + 0.24, f * 2.0], r: [0, -s * f * 0.62, -s * 0.34] }); k.box(0.07, 0.07, 0.135, '#fdfeff', { p: [s * (w + 0.05), y + 0.39, f * 2.0], r: [0, -s * f * 0.62, 0] }); k.box(0.06, 0.24, 0.135, '#e8a24a', { p: [s * w * 0.76, y + 0.05, f * 2.0], r: [0, -s * f * 0.5, -s * 0.8] }); } } for (const z of [-0.7, 0.5]) k.soft(1.05, 0.05, 0.28, 0.02, '#a5764a', { p: [0, 0.45, z] }); k.cyl(0.024, 0.024, 2.4, '#a5764a', { p: [0.2, 0.56, 0], r: [Math.PI / 2, 0.2, 0] }, 7); });
  k.side = null;
  // palms, with lights strung between
  const crowns: [number, number, number][] = [];
  ([[-7.8, -2.2, 5.2, 0.9], [7.6, -4.2, 5.8, -1.1], [7.4, 4.6, 5.3, -0.9], [-6.9, 6.2, 5.6, 1.0], [0.4, 10.2, 6.4, 0.6], [12, 1, 6.6, -1], [-12.5, 3, 6.4, 1.2], [9.5, 11, 6.2, -0.5]] as const).forEach(([x, z, h, lean]) => { k.side = 'far'; const top: [number, number, number] = [x + lean, h, z + 0.3]; k.limb([[x, -0.1, z], [x + lean * 0.12, h * 0.35, z], [x + lean * 0.5, h * 0.72, z + 0.15], top], 0.2, 0.1, '#8a6a4e', 9); for (let i = 0; i < 13; i++) { const a = i * 2.4, up = 0.5 - (i / 13) * 0.95; for (let j = 0; j < 5; j++) { const d = j * 0.42, y = Math.sin(up) * d - d * d * 0.16; k.at({ p: [top[0] + Math.sin(a) * d, top[1] + y, top[2] + Math.cos(a) * d], r: [-(up - d * 0.42), a, 0] }, () => { for (const s of [-1, 1]) k.leaf(0.78 - j * 0.09, 0.15, '#4c7d52', { r: [0.1, s * (0.75 - j * 0.1), s * 0.3], vary: 0.1 }); }); } } for (let i = 0; i < 4; i++) k.ball(0.13, '#6d4a2c', { p: [top[0] + Math.sin(i * 1.6) * 0.17, top[1] - 0.16, top[2] + Math.cos(i * 1.6) * 0.17] }, 9); k.side = null; crowns.push(top); });
  for (const [a, b, side] of [[0, 1, 'n'], [1, 2, 'e'], [3, 0, 'w']] as const) { k.side = side; lights(g, k, [crowns[a][0], crowns[a][1] - 0.7, crowns[a][2]], [crowns[b][0], crowns[b][1] - 0.7, crowns[b][2]], 1.15, 26, ['#ffe2a0', '#ffd08c', '#fff0cc'], 0.05, 0.6).forEach((s) => { s.userData.side = side; }); } k.side = null;
  foliage(g, Array.from({ length: 34 }, (_, i) => { const a = 1.9 + i * 0.075 * (i % 2 ? 1 : -1) + (i % 2 ? 0 : 6.283 - 3.8), d = 10.5 + (i % 5) * 1.3; return { p: [Math.sin(a) * d, 0.35, Math.cos(a) * d] as [number, number, number], r: 0.8 }; }).filter((c) => c.p[2] > -5), { map: greenLeaves(), n: 70, size: 0.42, light: '#6f9a74', dark: '#22405a', side: 'far' });
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, d = 3.2 + rnd() * 3.6, p: [number, number, number] = [Math.sin(a) * d, 0.02, Math.cos(a) * d]; if (i % 3 === 0) { for (let j = 0; j < 5; j++) k.soft(0.045, 0.025, 0.12, 0.012, '#e8865a', { p: [p[0] + Math.sin(j * 1.257) * 0.055, 0.03, p[2] + Math.cos(j * 1.257) * 0.055], r: [0, j * 1.257, 0] }); } else k.ball(0.05, ['#f2dcc8', '#e8b8a8', '#d9cbb8'][i % 3], { p, s: [1, 0.55, 0.8], r: [0, a, 0] }, 7); }

  eachSeat(k, (i) => { // low canvas beach chairs
    const c = ['#e8684a', '#3f9aa8', '#f0b648', '#fdf3dc'][i % 4], c2 = ['#fdf3dc', '#fdf3dc', '#3f9aa8', '#e8684a'][i % 4];
    for (const x of [-0.33, 0.33]) { k.line([[x, 0.02, 0.32], [x, 0.34, 0.25], [x, 0.3, -0.3], [x, 0.98, -0.52]], 0.024, '#a5764a', 14); k.line([[x, 0.02, -0.42], [x, 0.32, -0.2]], 0.022, '#a5764a', 4); }
    for (let s = 0; s < 6; s++) { const x = -0.27 + s * 0.108; k.soft(0.11, 0.035, 0.6, 0.015, s % 2 ? c : c2, { p: [x, 0.33, 0], r: [0.05, 0, 0] }); k.soft(0.11, 0.7, 0.03, 0.013, s % 2 ? c : c2, { p: [x, 0.65, -0.4], r: [-0.3, 0, 0] }); }
  });
  k.cyl(1.3, 1.27, 0.09, '#a88560', { p: [0, 0.52, 0] }, 44); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.limb([[Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95], [Math.sin(a + 0.2) * 0.6, 0.26, Math.cos(a + 0.2) * 0.6], [Math.sin(a) * 0.7, 0.5, Math.cos(a) * 0.7]], 0.075, 0.055, '#94775a', 8); }
  panel(g, 2.54, 2.54, paint(512, 512, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = ['#cdab82', '#c19d72', '#d6b68e'][i % 3]; c.fillRect(0, i * 64, 512, 64); for (let j = 0; j < 7; j++) { c.strokeStyle = `rgba(100,70,44,${0.1 + rnd() * 0.18})`; c.lineWidth = 1 + rnd() * 2; const y = i * 64 + rnd() * 64; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + 8, 340, y - 8, 512, y + 3); c.stroke(); } c.fillStyle = 'rgba(70,46,28,.55)'; c.fillRect(0, i * 64, 512, 2.5); } }), { p: [0, 0.5665, 0], r: FLAT }, { round: true });
  for (const s of [0, 3, 6]) onTable(k, s, 0.566, () => { k.ball(0.1, '#7fa85a', { p: [0, 0.085, 0], s: [1, 0.92, 1] }, 16); k.cyl(0.055, 0.055, 0.02, '#fdf6e6', { p: [0, 0.172, 0] }, 14); k.cyl(0.007, 0.007, 0.2, '#e8684a', { p: [0.02, 0.24, 0], r: [0, 0, -0.25] }, 5); k.add(new THREE.ConeGeometry(0.075, 0.03, 10), '#f0b648', { p: [-0.05, 0.27, 0], r: [0, 0, 0.3] }); });
  onTable(k, 1, 0.566, () => { k.cyl(0.075, 0.075, 0.015, '#3a3230', { p: [0, 0.01, 0] }, 14); for (let i = 0; i < 4; i++) k.cyl(0.006, 0.006, 0.2, '#3a3230', { p: [Math.sin(i * 1.571) * 0.065, 0.11, Math.cos(i * 1.571) * 0.065] }, 5); k.cyl(0.035, 0.035, 0.1, '#fdf3dc', { p: [0, 0.07, 0] }, 12); k.glow(new THREE.ConeGeometry(0.017, 0.055, 6), '#ffd27a', { p: [0, 0.15, 0] }); k.cyl(0.03, 0.08, 0.05, '#3a3230', { p: [0, 0.235, 0] }, 14); });
  onTable(k, 4, 0.566, () => { k.soft(0.44, 0.02, 0.22, 0.008, '#8d6239', { p: [0, 0.01, 0] }); for (let i = 0; i < 4; i++) { k.cyl(0.03, 0.022, 0.2, '#f2c84a', { p: [-0.15 + i * 0.1, 0.05, 0], r: [Math.PI / 2, 0, 0] }, 10); k.leaf(0.14, 0.05, '#8fae5a', { p: [-0.15 + i * 0.1, 0.045, 0.09] }); } });
  const p1 = halo(g, '#ffce85', 0.7, [-Math.sin(1.178) * 1.12, 0.72, Math.cos(1.178) * 1.12], 0.5);
  const cozy = air(g, 0.57, [], '#ffcf8a', 26);
  extras.beach(g, k);
  k.finish();
  const m = new THREE.Matrix4();
  return {
    tableHeight: 0.5665, seatHeight: 0.37, floor: true, background: '#2a315e', door: [[2.2, 8.5], [0.6, 3.3]], bounce: 1.0, exposure: 1.2,
    key: { color: '#cdd8ff', power: 1.7, from: [4, 12, -9], sun: true }, sky: ['#8fa2e8', '#c08a5e', 1.25], haze: { color: '#3b4478', from: 16, to: 62 },
    tick(t) {
      sea(t); cozy(t);
      flames.forEach((f, i) => f.scale.set(1 + Math.sin(t * 9 + i * 2) * 0.14, 0.85 + Math.sin(t * (10 + i) + i) * 0.24 + Math.sin(t * 23 + i * 5) * 0.08, 1 + Math.cos(t * 8 + i) * 0.12));
      const f = 1 + Math.sin(t * 11) * 0.07 + Math.sin(t * 17.3) * 0.05; fire.intensity = 46 * f; glow.scale.setScalar(5 * (0.96 + f * 0.04)); p1.scale.setScalar(0.7 * (0.95 + f * 0.05));
      for (let i = 0; i < N; i++) { const a = (t * (0.24 + (i % 7) * 0.03) + i * 0.137) % 1; sparks.setMatrixAt(i, m.makeTranslation(-3.1 + Math.sin(i * 2.4 + a * 4) * (0.2 + a * 0.6), 0.5 + a * 3.4, -3.9 + Math.cos(i * 1.9 + a * 3) * (0.2 + a * 0.6)).scale(new THREE.Vector3().setScalar(1 - a))); } sparks.instanceMatrix.needsUpdate = true;
    },
  };
};
