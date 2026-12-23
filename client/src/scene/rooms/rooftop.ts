import * as THREE from 'three';
import { Kit, paint, panel, rng, FLAT } from '../kit.ts';
import { air, doorway, type BuildRoom, eachSeat, gradient, halo, lamp, lights, onTable } from './common.ts';
import { extras } from './extras.ts';
import { clouds, dome } from './outdoors.ts';

/** A terrace in the old city on kite day, just as the lights come on. */
export const rooftop: BuildRoom = (g) => {
  const k = new Kit(g, 131), rnd = k.random;
  dome(g, (c, w, h) => {
    const r = rng(33), m = h / 2;
    c.fillStyle = gradient(c, h, [[0, '#3f4f96'], [0.24, '#8a6fa8'], [0.38, '#f08f74'], [0.5, '#ffd08a']]); c.fillRect(0, 0, w, h);
    const sx = w * 0.5, gl = c.createRadialGradient(sx, m * 0.93, 0, sx, m * 0.93, 380); gl.addColorStop(0, '#fff6d6'); gl.addColorStop(0.085, '#ffe7a6'); gl.addColorStop(0.1, 'rgba(255,214,140,.75)'); gl.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = gl; c.fillRect(0, 0, w, h);
    clouds(c, w, r, 20, m * 0.36, m * 0.8, 'rgba(255,190,160,0.4)', 1.2); clouds(c, w, r, 10, m * 0.2, m * 0.5, 'rgba(190,140,190,0.32)', 1.3);
    const dy = (layer: number) => m + 6 + layer * 17;
    for (let layer = 0; layer < 4; layer++) {
      const col = ['#c98a86', '#ad6f74', '#8c5a68', '#6b4660'][layer];
      for (let i = 0; i < 40; i++) { // flat roofs, domes and minarets
        const x = r() * w, bw = 26 + r() * 60, t = dy(layer) - 26 - r() * (36 - layer * 5); c.fillStyle = col;
        c.fillRect(x, t, bw, h); if (x + bw > w) c.fillRect(x - w, t, bw, h);
        const kind = r(); if (kind < 0.16) { c.beginPath(); c.arc(x + bw / 2, t, bw * 0.34, Math.PI, 0); c.fill(); c.fillRect(x + bw / 2 - 1.2, t - bw * 0.34 - 13, 2.4, 14); } else if (kind < 0.24) { c.fillRect(x + 6, t - 62, 9, 64); c.beginPath(); c.arc(x + 10.5, t - 62, 7, Math.PI, 0); c.fill(); c.fillRect(x + 3, t - 42, 15, 3); } else if (kind < 0.45) c.fillRect(x + bw * 0.55, t - 11, 15, 11);
        if (layer) for (let y = t + 8; y < t + 60; y += 13) for (let dx = 6; dx < bw - 6; dx += 12) if (r() < 0.32) { c.fillStyle = '#ffe09a'; c.fillRect(x + dx, y, 4.5, 6); }
      }
    }
    for (let i = 0; i < 80; i++) { const x = r() * w, y = m * (0.3 + r() * 0.58), s = 3 + r() * 6; c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 1.2); c.fillStyle = ['#d3423a', '#3f7fc0', '#58a55c', '#f3b83a', '#8c5aa0', '#2a2440'][i % 6]; c.beginPath(); c.moveTo(0, -s); c.lineTo(s, 0); c.lineTo(0, s); c.lineTo(-s, 0); c.fill(); c.restore(); }
  }, -Math.PI / 2);
  // the terrace itself, a few floors up
  const floorMap = paint(512, 512, (c) => { c.fillStyle = '#cf9a78'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = `hsl(${17 + rnd() * 9} ${42 + rnd() * 9}% ${61 + rnd() * 8}%)`; c.fillRect(x * 64 + 1.5, y * 64 + 1.5, 61, 61); } for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(90,50,34,${rnd() * 0.16})`; c.fillRect(rnd() * 512, rnd() * 512, 3, 3); } }, [3.4, 3.2]);
  panel(g, 14.4, 13.4, floorMap, { p: [0, 0, 0.8], r: FLAT }).userData.side = 'mid';
  const around = panel(g, 140, 140, paint(256, 256, (c) => { c.fillStyle = '#7a5260'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 46; i++) { c.fillStyle = ['#a5706c', '#8c5f66', '#b98078', '#94686a'][i % 4]; c.fillRect(rnd() * 230, rnd() * 230, 16 + rnd() * 40, 16 + rnd() * 34); } }, [9, 9]), { p: [0, -7, 0], r: FLAT }); around.userData.side = 'mid';
  // neighbouring roofs
  k.side = 'far';
  for (let i = 0; i < 26; i++) { const a = i * 0.2417 + rnd() * 0.12, d = 13.5 + rnd() * 15, w = 3.4 + rnd() * 3.6, h = 5.2 + rnd() * 3.2, x = Math.sin(a) * d, z = Math.cos(a) * d; k.at({ p: [x, -7, z], r: [0, rnd() * 0.5, 0] }, () => { const c = ['#e0a884', '#d6c09a', '#c98f8a', '#8fa8b0', '#e6b07a'][i % 5]; k.box(w, h, w * 0.85, c, { p: [0, h / 2, 0], vary: 0.05 }); k.box(w + 0.16, 0.42, w * 0.85 + 0.16, '#efdcc0', { p: [0, h + 0.08, 0] }); k.box(w - 0.3, 0.43, w * 0.85 - 0.3, c, { p: [0, h + 0.1, 0] }); for (let j = 0; j < 5; j++) k.glow(new THREE.BoxGeometry(0.42, 0.6, 0.05), j % 2 ? '#ffd98a' : '#ffbe70', { p: [-w * 0.32 + (j % 3) * w * 0.32, h - 1.1 - Math.floor(j / 3) * 1.4, -(w * 0.425 + 0.01) * (i % 2 ? 1 : -1)] }); if (i % 3 === 0) { k.cyl(0.5, 0.52, 0.95, '#2b2f38', { p: [w * 0.24, h + 0.75, 0.3] }, 14); } if (i % 4 === 1) { k.line([[-w * 0.3, h + 0.2, 0], [-w * 0.3, h + 2.0, 0]], 0.03, '#5b6168', 3); for (let n = 0; n < 4; n++) k.line([[-w * 0.3 - 0.4 + n * 0.07, h + 1.95 - n * 0.16, 0], [-w * 0.3 + 0.4 - n * 0.07, h + 1.95 - n * 0.16, 0]], 0.014, '#5b6168', 2); } if (i % 5 === 2) { k.pill(0.13, 0.22, ['#d3423a', '#3f7fc0'][i % 2], { p: [0, h + 0.75, 0] }); k.ball(0.14, '#8d5a3b', { p: [0, h + 1.1, 0] }, 9); } }); }
  k.side = null;

  // parapet with pierced screens on three sides
  const rail = (side: 'n' | 'e' | 'w' | 's', from: [number, number], to: [number, number]) => { k.side = side; const L = Math.hypot(to[0] - from[0], to[1] - from[1]), turn = Math.atan2(-(to[1] - from[1]), to[0] - from[0]); k.at({ p: [(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2], r: [0, turn, 0] }, () => { k.box(L, 0.34, 0.2, '#efd2a8', { p: [0, 0.17, 0] }); k.soft(L + 0.1, 0.12, 0.3, 0.04, '#f6e2c0', { p: [0, 1.02, 0] }); const n = Math.round(L / 0.42); for (let i = 0; i <= n; i++) { const x = -L / 2 + (L * i) / n; if (i % 5 === 0) { k.soft(0.28, 1.12, 0.3, 0.05, '#f6e2c0', { p: [x, 0.56, 0] }); k.ball(0.13, '#efd2a8', { p: [x, 1.2, 0], s: [1, 0.9, 1] }, 10); } else k.turned([[0, 0], [0.06, 0], [0.035, 0.1], [0.085, 0.28], [0.035, 0.5], [0.06, 0.62], [0, 0.62]], '#e8c498', { p: [x, 0.34, 0] }, 10); } }); k.side = null; };
  rail('n', [-6.6, -4.9], [6.6, -4.9]); rail('w', [-6.9, -4.7], [-6.9, 7.0]); rail('e', [6.9, -4.7], [6.9, 7.0]); rail('s', [3.4, 7.2], [6.7, 7.2]); rail('s', [-6.7, 7.2], [-3.4, 7.2]);
  // stair room to the south with a painted door
  k.side = 's';
  k.at({ p: [0, 0, 7.5], r: [0, Math.PI, 0] }, () => { k.box(6.8, 3.1, 1.6, '#6fa8b8', { p: [0, 1.55, -0.6] }); k.soft(7.2, 0.18, 2.0, 0.05, '#f6e2c0', { p: [0, 3.18, -0.55] }); k.at({ p: [0, 0, 0.21] }, () => doorway(k, '#2f6f86', '#f6e2c0')); for (const x of [-2.1, 2.1]) { k.box(1.0, 1.0, 0.06, '#f6e2c0', { p: [x, 1.7, 0.22] }); k.glow(new THREE.BoxGeometry(0.8, 0.8, 0.04), '#ffd08a', { p: [x, 1.7, 0.25] }); for (let i = 0; i < 4; i++) k.box(0.03, 0.8, 0.05, '#2f6f86', { p: [x - 0.3 + i * 0.2, 1.7, 0.27] }); } k.cyl(0.95, 1.0, 1.35, '#23262e', { p: [1.9, 3.95, -0.6] }, 22); k.cyl(0.36, 0.36, 0.1, '#23262e', { p: [1.9, 4.66, -0.6] }, 14); for (let i = 0; i < 3; i++) k.ring(0.985, 0.03, '#2d313a', { p: [1.9, 3.55 + i * 0.4, -0.6], r: [Math.PI / 2, 0, 0] }); k.at({ p: [-1.8, 3.27, -0.5], r: [0, 0.5, 0] }, () => { k.cyl(0.03, 0.04, 0.6, '#8d949c', { p: [0, 0.3, 0] }, 7); k.add(new THREE.SphereGeometry(0.55, 18, 8, 0, 7, 0, 0.95), '#d9d9d6', { p: [0, 0.45, 0.35], r: [-0.9, 0, 0] }); }); k.plant([-1.05, 0, 0.6], 1.0, '#d3603f', '#5f9a5a', 13, 0.8); k.plant([1.1, 0, 0.6], 0.8, '#efd2a8', '#7aa257', 13, 0.6); });
  k.side = null;
  // charpai with bolster and a pile of kites
  k.side = 'w';
  k.at({ p: [-5.5, 0, 0.2], r: [0, 0.06, 0] }, () => { for (const x of [-0.5, 0.5]) for (const z of [-1.05, 1.05]) k.turned([[0, 0], [0.05, 0], [0.035, 0.1], [0.07, 0.22], [0.045, 0.34], [0.065, 0.5], [0, 0.52]], '#8c4a2c', { p: [x, 0, z] }, 10); for (const x of [-0.5, 0.5]) k.cyl(0.04, 0.04, 2.1, '#a55d3a', { p: [x, 0.42, 0], r: [Math.PI / 2, 0, 0] }, 9); for (const z of [-1.05, 1.05]) k.cyl(0.04, 0.04, 1.0, '#a55d3a', { p: [0, 0.42, z], r: [0, 0, Math.PI / 2] }, 9); for (let i = 0; i < 17; i++) k.box(1.0, 0.018, 0.055, i % 2 ? '#f2e2c0' : '#dcc498', { p: [0, 0.43, -0.96 + i * 0.12] }); for (let i = 0; i < 8; i++) k.box(0.055, 0.02, 2.0, '#e8d3aa', { p: [-0.42 + i * 0.12, 0.435, 0] }); k.soft(0.98, 0.07, 1.3, 0.03, '#c23b3a', { p: [0, 0.48, 0.25] }); for (let i = 0; i < 5; i++) k.box(0.985, 0.074, 0.05, '#f3b83a', { p: [0, 0.481, -0.3 + i * 0.27] }); k.at({ p: [0, 0.6, -0.78], r: [0, 0, Math.PI / 2] }, () => { k.pill(0.13, 0.55, '#2f6f86'); }); });
  const kite = (q: Kit, c: string, c2: string, s = 1) => { q.add(new THREE.PlaneGeometry(0.72 * s, 0.72 * s).rotateZ(Math.PI / 4), c); q.add(new THREE.PlaneGeometry(0.72 * s, 0.72 * s).rotateZ(Math.PI / 4).rotateY(Math.PI), c, { p: [0, 0, -0.004] }); for (const f of [0.006, -0.01]) { const t = new THREE.PlaneGeometry(0.3 * s, 0.3 * s).rotateZ(Math.PI / 4); if (f < 0) t.rotateY(Math.PI); q.add(t, c2, { p: [0, 0.12 * s, f] }); } q.box(0.014, 1.0 * s, 0.01, '#8d6239'); q.line([[-0.5 * s, 0, 0], [0, 0.17 * s, 0.03], [0.5 * s, 0, 0]], 0.007, '#8d6239', 12); q.add(new THREE.ConeGeometry(0.13 * s, 0.2 * s, 3), c2, { p: [0, -0.58 * s, 0], s: [1, 1, 0.06] }); };
  [['#d3423a', '#f3b83a'], ['#3f7fc0', '#fdfeff'], ['#58a55c', '#f3b83a']].forEach(([c, d], i) => k.at({ p: [-6.35 + i * 0.1, 0.55, 2.4 + i * 0.42], r: [0, Math.PI / 2 - 0.1, 0] }, () => k.at({ r: [-0.3, 0, (i - 1) * 0.2] }, () => kite(k, c, d)))); k.at({ p: [-5.6, 0.1, 2.2], r: [0, 0.5, 0] }, () => { k.cyl(0.1, 0.1, 0.24, '#e0507a', { r: [0, 0, Math.PI / 2] }, 14); for (const x of [-0.13, 0.13]) k.cyl(0.15, 0.15, 0.02, '#a5764a', { p: [x, 0, 0], r: [0, 0, Math.PI / 2] }, 16); k.cyl(0.018, 0.018, 0.6, '#8d6239', { r: [0, 0, Math.PI / 2] }, 7); });
  k.side = null;
  // pots and washing to the east
  k.side = 'e';
  ([[6.2, -3.9, 1.3, 0.9, '#b8573a'], [6.3, -2.9, 0.95, 0.55, '#efd2a8'], [6.25, -2.0, 1.1, 0.75, '#2f6f86'], [6.3, 3.0, 1.2, 0.85, '#b8573a'], [6.3, 4.0, 0.9, 0.5, '#d9b04a']] as const).forEach(([x, z, s, u, c], i) => { k.plant([x, 0, z], s, c, ['#4f8a4c', '#6fa257', '#3f7a4c'][i % 3], 14, u); if (i % 2) for (let j = 0; j < 7; j++) k.ball(0.055, ['#e0507a', '#f3b83a'][j % 2], { p: [x + Math.sin(j * 2.4) * 0.25, s * 0.75 + (j % 3) * 0.08, z + Math.cos(j * 2.4) * 0.25] }, 7); });
  k.line([[5.9, 2.35, -1.0], [5.75, 2.2, 0.8], [5.9, 2.35, 2.6]], 0.009, '#f6e2c0', 16); for (const z of [-1.0, 2.6]) k.cyl(0.035, 0.04, 2.4, '#8d6239', { p: [5.9, 1.2, z] }, 8); ([[-0.45, 0.7, 1.35, '#e0507a'], [0.35, 0.62, 0.85, '#fdfeff'], [1.1, 0.7, 1.25, '#f3b83a'], [1.9, 0.6, 0.9, '#2f6f86']] as const).forEach(([z, w, h, c]) => { for (let i = 0; i < 4; i++) k.soft(0.035, h, w / 4 + 0.01, 0.014, c, { p: [5.8 + Math.sin(i * 2) * 0.03, 2.24 - h / 2, z - w / 2 + (w * (i + 0.5)) / 4], vary: 0.05 }); });
  k.side = null;
  // poles with lights, to the corners
  const poles: [number, number][] = [[-6.5, -4.5], [6.5, -4.5], [6.5, 6.8], [-6.5, 6.8]];
  poles.forEach(([x, z], i) => { k.side = 'far'; k.cyl(0.03, 0.04, 3.3, '#5b4636', { p: [x, 1.65, z] }, 7); const side = k.side = (['n', 'e', 's', 'w'] as const)[i]; const [x2, z2] = poles[(i + 1) % 4]; lights(g, k, [x, 3.25, z], [x2, 3.25, z2], 0.6, 24, ['#ffe2a0', '#ffd08c', '#ffb98a'], 0.042, 0.5).forEach((s) => { s.userData.side = side; }); }); k.side = null;
  lamp(g, '#ffc98a', 13, [0, 2.4, 5.2], 7); lamp(g, '#ffcf95', 8, [-4.6, 2.5, -2], 7); lamp(g, '#ffcf95', 8, [4.6, 2.5, -2], 7);
  // kites in the air, each on its string
  const flying = ([[-7, 9.5, -17, '#d3423a', '#fdfeff', 1.9], [3, 12.5, -20, '#3f7fc0', '#f3b83a', 2.1], [11, 8.4, -14, '#58a55c', '#fdfeff', 1.7], [-15, 11, -4, '#f3b83a', '#d3423a', 2], [16, 11.5, 3, '#e0507a', '#fdfeff', 2], [-11, 9, 13, '#8c5aa0', '#f3b83a', 1.8], [7, 10.5, 16, '#d3423a', '#3f7fc0', 2], [-2, 6.8, -11.5, '#2f8a86', '#fdfeff', 1.5]] as const).map(([x, y, z, c, d, s], i) => {
    const o = new THREE.Group(); o.userData.side = 'far'; const q = new Kit(o, i, false); q.at({ r: [0.35, Math.atan2(-x, -z), 0] }, () => kite(q, c, d, s)); q.finish(); o.position.set(x, y, z); g.add(o);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#fff2dc', transparent: true, opacity: 0.35 })); line.userData.side = 'far'; line.frustumCulled = false; g.add(line);
    return { o, line, x, y, z, i };
  });

  panel(g, 6.4, 6.4, paint(1024, 1024, (c, w) => { c.translate(w / 2, w / 2); for (const [r, col] of [[0.5, '#f3e2c0'], [0.48, '#2f6f86'], [0.42, '#f3e2c0'], [0.41, '#c23b3a'], [0.3, '#f3b83a'], [0.29, '#8c2f3a']] as const) { c.fillStyle = col; c.beginPath(); c.arc(0, 0, w * r, 0, 7); c.fill(); } for (let i = 0; i < 40; i++) { c.save(); c.rotate(i * 0.157); c.fillStyle = '#f3b83a'; c.beginPath(); c.moveTo(-14, -w * 0.43); c.lineTo(0, -w * 0.468); c.lineTo(14, -w * 0.43); c.fill(); if (i % 2) { c.fillStyle = '#f3e2c0'; c.beginPath(); c.ellipse(0, -w * 0.355, 11, 34, 0, 0, 7); c.fill(); c.fillStyle = '#2f6f86'; c.beginPath(); c.arc(0, -w * 0.355, 7, 0, 7); c.fill(); } c.restore(); } }), { p: [0, 0.014, 0], r: FLAT }, { clear: true, round: true });
  eachSeat(k, (i) => { // moodhas: cane stools with bright cushions
    const c = ['#c23b3a', '#2f6f86', '#f3b83a', '#8c5aa0'][i % 4];
    k.turned([[0.27, 0.02], [0.3, 0.03], [0.17, 0.2], [0.3, 0.38], [0.27, 0.39]], '#c9a163', {}, 24); for (let j = 0; j < 16; j++) { const a = j * 0.3927; k.line([[Math.sin(a) * 0.29, 0.03, Math.cos(a) * 0.29], [Math.sin(a + 0.6) * 0.185, 0.2, Math.cos(a + 0.6) * 0.185], [Math.sin(a + 1.2) * 0.29, 0.38, Math.cos(a + 1.2) * 0.29]], 0.009, '#a57c42', 6); }
    for (const y of [0.03, 0.2, 0.38]) k.ring(y === 0.2 ? 0.185 : 0.3, 0.022, c, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); k.cyl(0.3, 0.3, 0.05, c, { p: [0, 0.41, 0] }, 24); k.ball(0.29, c, { p: [0, 0.43, 0], s: [1, 0.2, 1] }, 18); k.ring(0.2, 0.012, '#f6e2c0', { p: [0, 0.475, 0], r: [Math.PI / 2, 0, 0] });
  });
  k.cyl(1.3, 1.3, 0.07, '#7a4326', { p: [0, 0.68, 0] }, 48); k.ring(1.3, 0.03, '#d9a441', { p: [0, 0.68, 0], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.line([[Math.sin(a) * 0.8, 0, Math.cos(a) * 0.8], [Math.sin(a + 0.5) * 0.45, 0.34, Math.cos(a + 0.5) * 0.45], [Math.sin(a + 1.0) * 0.85, 0.66, Math.cos(a + 1.0) * 0.85]], 0.034, '#7a4326', 12); }
  panel(g, 2.52, 2.52, paint(1024, 1024, (c, w) => { c.fillStyle = '#d9a86a'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); for (let ring = 0; ring < 6; ring++) { const n = 8 + ring * 8, R = w * (0.06 + ring * 0.082); for (let i = 0; i < n; i++) { c.save(); c.rotate((i / n) * 6.283 + (ring % 2) * (3.1416 / n)); c.fillStyle = ring % 2 ? 'rgba(122,67,38,.42)' : 'rgba(164,96,50,.36)'; c.beginPath(); c.ellipse(0, -R, w * 0.017, w * 0.034, 0, 0, 7); c.fill(); c.restore(); } } for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(100,54,28,${rnd() * 0.09})`; const y = (rnd() - 0.5) * w; c.beginPath(); c.moveTo(-w / 2, y); c.lineTo(w / 2, y + 12); c.stroke(); } }), { p: [0, 0.7165, 0], r: FLAT }, { round: true });
  for (const s of [0, 2, 3, 6]) onTable(k, s, 0.7165, () => { k.turned([[0, 0], [0.035, 0], [0.056, 0.09], [0.05, 0.09], [0.03, 0.012], [0, 0.012]], '#b8643f', {}, 14); k.cyl(0.05, 0.045, 0.012, '#b9793f', { p: [0, 0.074, 0] }, 12); });
  onTable(k, 4, 0.7165, () => { k.cyl(0.21, 0.16, 0.03, '#d9a441', { p: [0, 0.015, 0] }); for (let i = 0; i < 9; i++) k.add(new THREE.TetrahedronGeometry(0.075), '#dba04a', { p: [Math.sin(i * 2.4) * 0.1, 0.065 + (i > 5 ? 0.06 : 0), Math.cos(i * 2.4) * 0.1], r: [i, i * 2, 0], vary: 0.08 }); k.cyl(0.045, 0.035, 0.04, '#58a55c', { p: [0.15, 0.05, 0.09] }, 12); });
  onTable(k, 5, 0.7165, () => { for (let i = 0; i < 5; i++) k.ball(0.055, '#e8c08a', { p: [Math.sin(i * 1.257) * 0.075, 0.05 + (i === 4 ? 0.07 : 0), Math.cos(i * 1.257) * 0.075] }, 12); k.cyl(0.15, 0.12, 0.02, '#f6e2c0', { p: [0, 0.01, 0] }); });
  halo(g, '#ffd08a', 2.2, [0, 2.0, 7.0], 0.35);
  const cozy = air(g, 0.7165, [0, 2, 3, 6], '#ffe0b0', 34);
  extras.rooftop(g, k);
  k.finish();
  return {
    tableHeight: 0.7165, seatHeight: 0.5, floor: false, background: '#d98f78', door: [[0, 6.9], [0, 3.2]], bounce: 0.85, exposure: 1.02,
    key: { color: '#ffc58a', power: 3.0, from: [2, 8, -13], sun: true }, sky: ['#c9b8e8', '#d9a080', 1.05], haze: { color: '#e8a48a', from: 16, to: 60 },
    tick(t) {
      cozy(t);
      flying.forEach(({ o, line, x, y, z, i }) => { o.position.set(x + Math.sin(t * 0.5 + i) * 1.1, y + Math.sin(t * 0.8 + i * 2) * 0.55, z + Math.cos(t * 0.4 + i) * 0.7); o.rotation.z = Math.sin(t * 1.3 + i) * 0.28; const p = line.geometry.attributes.position as THREE.BufferAttribute; p.setXYZ(0, o.position.x, o.position.y, o.position.z); p.setXYZ(1, x * 0.72, -1, z * 0.72); p.needsUpdate = true; });
    },
  };
};
