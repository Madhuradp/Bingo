import * as THREE from 'three';
import { Kit, paint, panel, FLAT } from '../kit.ts';
import { against, air, ceiling, floorLamp, picture, type BuildRoom, cat, cushion, eachSeat, falling, floor, gradient, halo, lamp, onTable, view } from './common.ts';
import { extras } from './extras.ts';

/** Morning light, sliding screens open to a snowy garden, legs under a warm kotatsu. */
export const tatami: BuildRoom = (g) => {
  const k = new Kit(g, 59), rnd = k.random;
  floor(g, paint(512, 512, (c) => {
    const mat = (x: number, y: number, w: number, h: number) => {
      c.fillStyle = '#c6c290'; c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(120,120,70,.28)'; c.lineWidth = 1;
      const along = w > h; for (let i = 0; i < (along ? h : w); i += 4) { c.beginPath(); if (along) { c.moveTo(x, y + i); c.lineTo(x + w, y + i); } else { c.moveTo(x + i, y); c.lineTo(x + i, y + h); } c.stroke(); }
      c.fillStyle = '#4a5a45'; if (along) { c.fillRect(x, y, w, 9); c.fillRect(x, y + h - 9, w, 9); } else { c.fillRect(x, y, 9, h); c.fillRect(x + w - 9, y, 9, h); }
    };
    mat(0, 0, 341, 170); mat(341, 0, 171, 341); mat(171, 341, 341, 171); mat(0, 170, 171, 342); mat(171, 170, 170, 171);
  }, [5.5, 5.5]));

  // painted sliding doors behind, bonsai shelf and folded bedding at the sides
  against(g, k, 's', (wall) => {
    k.box(12.6, 2.4, 0.1, '#e4d3b2', { p: [0, 3.85, 0] }); k.box(12.6, 0.16, 0.22, '#6d4a2f', { p: [0, 2.72, 0.05] }); k.box(12.6, 0.07, 0.22, '#6d4a2f', { p: [0, 0.03, 0.05] });
    for (let i = 0; i < 8; i++) {
      const x = -5.42 + i * 1.55;
      panel(wall, 1.5, 2.6, paint(300, 520, (c, w, h) => {
        c.fillStyle = gradient(c, h, [[0, '#f2e2b8'], [0.65, '#ead09a'], [1, '#dcb978']]); c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,250,232,.75)'; for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(((i * 90 + j * 130) % 400) - 40, h * (0.2 + j * 0.2), 110, 20, 0, 0, 7); c.fill(); }
        c.strokeStyle = '#3e5a52'; c.lineWidth = 9; c.beginPath(); c.moveTo(((8 - i) * 60) % 300, h); c.quadraticCurveTo(w * 0.4, h * 0.7, w * (0.2 + (i % 3) * 0.3), h * 0.5); c.stroke(); c.fillStyle = '#4f7a5e'; for (let j = 0; j < 9; j++) { c.beginPath(); c.ellipse(w * (0.2 + (i % 3) * 0.3) + ((j * 37) % 130) - 65, h * 0.5 + ((j * 23) % 80) - 40, 34, 13, 0, 0, 7); c.fill(); }
        if (i % 2 === 0) { c.save(); c.translate(w * 0.55, h * 0.3); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-66, -26); c.quadraticCurveTo(-10, -20, 0, 6); c.quadraticCurveTo(20, -30, 72, -44); c.quadraticCurveTo(40, 4, 8, 26); c.lineTo(-14, 30); c.quadraticCurveTo(-30, 0, -66, -26); c.fill(); c.fillStyle = '#d3423a'; c.beginPath(); c.arc(-22, 34, 6, 0, 7); c.fill(); c.fillStyle = '#2e3531'; c.fillRect(-52, 30, 26, 4); c.restore(); }
      }), { p: [x, 1.38, 0.07 + (i % 2) * 0.05] });
      for (const s of [-1, 1]) k.box(0.05, 2.62, 0.05, '#5b3a22', { p: [x + s * 0.76, 1.38, 0.08 + (i % 2) * 0.05] }); k.cyl(0.05, 0.05, 0.02, '#2f2a28', { p: [x + (i % 2 ? -0.6 : 0.6), 1.25, 0.1 + (i % 2) * 0.05], r: [Math.PI / 2, 0, 0] }, 14);
    }
  });
  against(g, k, 'w', (wall) => {
    ['#b8493f', '#3f5d7f', '#d9a54a'].forEach((c, i) => picture(wall, k, 0.7 + i * 1.05, 1.9, 0.72, 1.1, '#6d4a2f', (q, w, h) => { q.fillStyle = '#f7efdc'; q.fillRect(0, 0, w, h); q.strokeStyle = c; q.lineWidth = 5; for (let r = 1; r < 5; r++) for (let x = 0; x < 4; x++) { q.beginPath(); q.arc(x * w * 0.33 + (r % 2 ? 0 : w * 0.16), h * (0.45 + r * 0.14), w * 0.16, Math.PI, 0); q.stroke(); } q.fillStyle = c; q.beginPath(); q.arc(w * (0.3 + i * 0.2), h * 0.22, w * 0.13, 0, 7); q.fill(); }, 0, 0.1));
    k.soft(1.9, 0.9, 0.55, 0.03, '#7d4a2c', { p: [-2.2, 0.45, 0.45] }); for (const x of [-2.65, -1.75]) k.soft(0.86, 0.74, 0.03, 0.01, '#95603c', { p: [x, 0.46, 0.74] });
    k.at({ p: [-2.6, 0.9, 0.45] }, () => { k.soft(0.5, 0.1, 0.34, 0.03, '#3f5d7f', { p: [0, 0.05, 0] }); k.line([[0, 0.1, 0], [0.06, 0.24, 0], [-0.08, 0.36, 0.02], [0.05, 0.5, 0]], 0.028, '#5b4238', 12); for (const [x, y, s] of [[-0.16, 0.36, 0.13], [0.15, 0.42, 0.12], [0.04, 0.56, 0.15], [-0.02, 0.4, 0.1]]) k.ball(s, '#4f7a4a', { p: [x, y, 0], s: [1.25, 0.55, 1], vary: 0.1 }, 9); });
    k.at({ p: [-1.6, 0.9, 0.45] }, () => { for (let i = 0; i < 3; i++) k.turned([[0, 0], [0.07, 0], [0.1, 0.05], [0.09, 0.05], [0, 0.015]], ['#4f6d6a', '#b8493f', '#e8dcc4'][i], { p: [-0.2 + i * 0.22, 0, 0] }, 14); });
    for (let i = 0; i < 4; i++) k.soft(1.25, 0.17, 0.85, 0.08, ['#f3ede2', '#8fa8b8', '#f3ede2', '#d9a54a'][i], { p: [-4.35, 0.09 + i * 0.165, 0.7] }); k.soft(0.7, 0.16, 0.34, 0.075, '#fdfaf2', { p: [-4.35, 0.76, 0.6] });
  });
  against(g, k, 'e', () => { for (let i = 0; i < 7; i++) { const a = -0.95 + i * 0.316; k.box(0.32, 0.72, 0.012, ['#f7efdc', '#e78aa5'][i % 2], { p: [2.4 + Math.sin(a) * 0.42, 1.75 + Math.cos(a) * 0.42, 0.13 + i * 0.004], r: [0, 0, -a] }); }  k.at({ p: [2.4, 0, 0.6] }, () => { k.soft(1.5, 0.06, 0.6, 0.02, '#6d4a2f', { p: [0, 0.42, 0] }); for (const x of [-0.65, 0.65]) k.box(0.07, 0.4, 0.5, '#6d4a2f', { p: [x, 0.2, 0] }); k.soft(0.52, 0.36, 0.32, 0.05, '#e8dcc4', { p: [-0.35, 0.64, 0] }); k.cyl(0.09, 0.09, 0.02, '#3a2c24', { p: [-0.42, 0.64, 0.165], r: [Math.PI / 2, 0, 0] }, 16); k.plant([0.4, 0.45, 0], 0.6, '#4f6d6a', '#6d9a5a', 14, 0.75); }); });
  floorLamp(g, k, [4.9, 0, 5.2], '#fff0cf', '#6d4a2f'); floorLamp(g, k, [-4.9, 0, 5.2], '#fff0cf', '#6d4a2f'); lamp(g, '#ffe0ae', 8, [-4, 2, 4.4], 7); lamp(g, '#ffe0ae', 8, [4, 2, 4.4], 7);
  ceiling(g, paint(512, 512, (c, w, h) => { c.fillStyle = '#b98f63'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(90,56,30,${rnd() * 0.12})`; c.fillRect(rnd() * w, 0, 2, h); } c.fillStyle = '#6d4a2f'; for (let i = 0; i < 4; i++) { c.fillRect(i * 128, 0, 9, h); c.fillRect(0, i * 128, w, 9); } }, [2.6, 2.3]), 4.7);
  const cozy = air(g, 0.43, [0, 2, 3, 5, 7], '#ffffff');

  // garden
  view(g, 9, 5.2, [0, 2.2, -8.6], (c, w, h) => {
    c.fillStyle = gradient(c, h, [[0, '#bcd3e2'], [0.55, '#f3e3da'], [1, '#ffffff']]); c.fillRect(0, 0, w, h);
    c.fillStyle = '#aebfcd'; c.beginPath(); c.moveTo(0, h * 0.62); c.lineTo(w * 0.34, h * 0.24); c.lineTo(w * 0.42, h * 0.24); c.lineTo(w * 0.78, h * 0.62); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(w * 0.25, h * 0.35); c.lineTo(w * 0.34, h * 0.24); c.lineTo(w * 0.42, h * 0.24); c.lineTo(w * 0.52, h * 0.35); c.lineTo(w * 0.45, h * 0.33); c.lineTo(w * 0.4, h * 0.38); c.lineTo(w * 0.34, h * 0.32); c.fill();
    c.fillStyle = '#7f9a92'; for (let i = 0; i < 24; i++) { const x = (i / 23) * w; c.beginPath(); c.arc(x, h * 0.62, h * (0.05 + (i % 4) * 0.016), 0, 7); c.fill(); } c.fillStyle = '#f7fafc'; for (let i = 0; i < 24; i++) { const x = (i / 23) * w; c.beginPath(); c.arc(x, h * 0.6 - (i % 4) * 5, h * 0.035, 0, 7); c.fill(); }
    c.fillStyle = '#f7fafc'; c.fillRect(0, h * 0.63, w, h);
  });
  k.glow(new THREE.BoxGeometry(12, 0.1, 4.4), '#dfe9f0', { p: [0, -0.02, -6.75] });
  k.at({ p: [-1.5, 0, -6.3] }, () => { // plum tree
    k.line([[0, 0, 0], [0.12, 0.7, 0], [-0.1, 1.3, 0.05], [0.25, 1.95, 0]], 0.085, '#5b4238'); k.line([[0, 1.2, 0], [-0.55, 1.7, 0.1], [-0.95, 2.2, 0]], 0.045, '#5b4238'); k.line([[0.05, 1.55, 0], [0.7, 2.0, 0.1], [1.2, 2.25, 0]], 0.045, '#5b4238');
    for (let i = 0; i < 75; i++) { const [x, y] = [[-0.85, 2.1], [0.25, 2.1], [1.05, 2.2], [-0.45, 1.75], [0.65, 2.0]][i % 5]; k.ball(0.07 + rnd() * 0.05, ['#e78aa5', '#f3b4c4', '#d9647f'][i % 3], { p: [x + (rnd() - 0.5) * 0.85, y + (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6] }, 6); }
  });
  k.at({ p: [1.55, 0, -6.1] }, () => { // stone lantern
    k.cyl(0.26, 0.32, 0.14, '#94979a', { p: [0, 0.07, 0] }, 8); k.cyl(0.1, 0.12, 0.6, '#a3a6a8', { p: [0, 0.42, 0] }, 8); k.cyl(0.26, 0.16, 0.12, '#94979a', { p: [0, 0.78, 0] }, 6); k.box(0.3, 0.26, 0.3, '#a3a6a8', { p: [0, 0.96, 0] }); k.glow(new THREE.BoxGeometry(0.16, 0.15, 0.31), '#ffd992', { p: [0, 0.96, 0] }); k.add(new THREE.ConeGeometry(0.46, 0.26, 6), '#85888b', { p: [0, 1.2, 0] }); k.add(new THREE.ConeGeometry(0.42, 0.14, 6), '#f7fafc', { p: [0, 1.3, 0] });
  });
  for (const [x, z, s] of [[0.6, -5.7, 0.3], [2.3, -6.8, 0.42], [-2.5, -5.6, 0.34], [-0.4, -7.4, 0.36]]) { k.ball(s, '#8b8f93', { p: [x, 0.04, z], s: [1.3, 0.7, 1] }, 9); k.ball(s * 0.92, '#fafdff', { p: [x, s * 0.2, z], s: [1.25, 0.6, 0.95] }, 9); }
  const snow = falling(g, { n: 70, box: [6.5, 4, 2.6], p: [0, 2, -6.2], color: '#ffffff', size: [0.045, 0.045], speed: 0.32, sway: 0.14 });
  const petals = falling(g, { n: 16, box: [5, 3, 2], p: [-0.4, 1.4, -5.6], color: '#f09ab2', size: [0.06, 0.045], speed: 0.25, sway: 0.3 });

  // wooden frame and shoji screens; the middle ones are slid open
  const wood = '#8c6442', dark = '#6d4a2f';
  const paper = paint(256, 512, (c) => { c.fillStyle = gradient(c, 512, [[0, '#fff4dc'], [1, '#f3dfc0']]); c.fillRect(0, 0, 256, 512); });
  const shoji = (x: number, z: number) => {
    panel(g, 1.5, 2.5, paper, { p: [x, 1.38, z] }, { lit: false });
    for (const dx of [-0.75, 0.75]) k.box(0.07, 2.6, 0.06, wood, { p: [x + dx, 1.36, z + 0.02] }); for (const y of [0.1, 0.55, 2.63]) k.box(1.5, 0.07, 0.06, wood, { p: [x, y, z + 0.02] }); k.box(1.45, 0.42, 0.04, '#a87c55', { p: [x, 0.32, z + 0.02] });
    for (const dx of [-0.375, 0, 0.375]) k.box(0.02, 2.05, 0.03, wood, { p: [x + dx, 1.6, z + 0.02] }); for (let i = 1; i < 6; i++) k.box(1.45, 0.02, 0.03, wood, { p: [x, 0.55 + i * 0.347, z + 0.02] });
  };
  shoji(-2.72, -4.5); shoji(-2.4, -4.6); shoji(2.72, -4.5); shoji(2.4, -4.6);
  k.box(7.2, 0.16, 0.24, dark, { p: [0, 2.75, -4.5] }); k.box(7.2, 0.08, 0.24, dark, { p: [0, 0.04, -4.5] });
  for (const x of [-3.6, 3.6]) k.box(0.2, 4.8, 0.24, dark, { p: [x, 2.4, -4.5] });
  const plaster = '#e4d3b2';
  k.box(7.2, 2.1, 0.12, plaster, { p: [0, 3.88, -4.55] }); for (let i = 0; i < 13; i++) k.box(0.05, 0.62, 0.08, wood, { p: [-3.3 + i * 0.55, 3.22, -4.46] }); k.box(7.2, 0.06, 0.1, wood, { p: [0, 3.53, -4.46] });
  for (const s of [-1, 1]) k.box(0.14, 5, 11.2, plaster, { p: [s * 6.3, 2.5, 0.8] });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(0.2, 5, 0.18, dark, { p: [s * 6.22, 2.5, -4.4 + i * 2.6] });
  for (const s of [-1, 1]) k.box(0.2, 0.14, 10.8, dark, { p: [s * 6.22, 2.75, 0.8] });

  // left alcove: scroll and flowers. right: chest of drawers
  k.box(2.6, 5, 0.12, '#cdb58c', { p: [-4.95, 2.5, -4.75] }); k.box(2.6, 0.2, 1.0, dark, { p: [-4.95, 0.1, -4.35] });
  panel(g, 0.85, 1.95, paint(220, 512, (c) => { c.fillStyle = '#4f6d6a'; c.fillRect(0, 0, 220, 512); c.fillStyle = '#f7efdc'; c.fillRect(24, 60, 172, 392); c.fillStyle = '#d9543f'; c.beginPath(); c.arc(138, 150, 40, 0, 7); c.fill(); c.strokeStyle = '#2e3531'; c.lineWidth = 6; c.beginPath(); c.moveTo(40, 420); c.quadraticCurveTo(90, 330, 70, 240); c.quadraticCurveTo(100, 210, 160, 230); c.stroke(); c.fillStyle = '#e78aa5'; for (const [x, y] of [[70, 240], [104, 214], [150, 226], [84, 290], [80, 340], [126, 218]]) { c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); } }), { p: [-5.05, 2.35, -4.67] });
  k.cyl(0.03, 0.03, 1, dark, { p: [-5.05, 1.36, -4.64], r: [0, 0, Math.PI / 2] }, 8);
  k.at({ p: [-4.35, 0.2, -4.2] }, () => { k.turned([[0, 0], [0.12, 0], [0.17, 0.16], [0.07, 0.34], [0.1, 0.42], [0, 0.38]], '#3c5a6e'); k.line([[0, 0.4, 0], [0.12, 0.8, 0], [0.42, 1.05, 0.05]], 0.016, '#5b4238', 8); k.line([[0, 0.4, 0], [-0.1, 0.75, 0.04], [-0.05, 1.15, 0]], 0.014, '#5b4238', 8); for (let i = 0; i < 9; i++) k.ball(0.045, i % 2 ? '#e78aa5' : '#fbe4ea', { p: [i < 5 ? 0.1 + i * 0.075 : -0.08, i < 5 ? 0.78 + i * 0.065 : 0.45 + i * 0.075, 0.04] }, 7); });
  k.box(2.6, 5, 0.12, plaster, { p: [4.95, 2.5, -4.6] });
  k.at({ p: [4.85, 0, -4.1] }, () => {
    k.soft(1.9, 1.15, 0.6, 0.03, '#7d4a2c', { p: [0, 0.58, 0] }); for (let y = 0; y < 3; y++) for (let x = 0; x < (y === 1 ? 3 : 2); x++) { const n = y === 1 ? 3 : 2, w = 1.76 / n; k.box(w - 0.05, 0.32, 0.03, '#95603c', { p: [-0.88 + w * (x + 0.5), 0.22 + y * 0.365, 0.31], vary: 0.04 }); k.ring(0.04, 0.009, '#2f2a28', { p: [-0.88 + w * (x + 0.5), 0.21 + y * 0.365, 0.34] }); }
    k.soft(0.4, 0.55, 0.3, 0.04, '#f7ecd4', { p: [-0.5, 1.45, 0] }); k.glow(new THREE.BoxGeometry(0.32, 0.45, 0.24), '#ffe3ad', { p: [-0.5, 1.45, 0.04] }); for (const x of [-0.68, -0.32]) k.box(0.025, 0.6, 0.32, dark, { p: [x, 1.45, 0.01] });
    k.turned([[0, 0], [0.13, 0], [0.18, 0.1], [0.14, 0.2], [0.05, 0.23], [0, 0.23]], '#2f3b3a', { p: [0.42, 1.16, 0] }); k.ring(0.13, 0.014, '#2f3b3a', { p: [0.42, 1.35, 0] }, Math.PI);
  });
  halo(g, '#ffdf9f', 1.5, [4.35, 1.45, -3.7], 0.5); lamp(g, '#ffd596', 6, [4.3, 1.6, -3.4], 5);

  // paper globe lamp
  k.cyl(0.008, 0.008, 1.6, '#3a2c24', { p: [0, 4.3, -0.7] }, 5); k.glow(new THREE.SphereGeometry(0.4, 22, 14), '#fff0cf', { p: [0, 3.25, -0.7], s: [1, 0.86, 1] }); for (let i = -3; i < 4; i++) k.ring(Math.cos(i * 0.4) * 0.403, 0.005, '#dcc394', { p: [0, 3.25 + Math.sin(i * 0.4) * 0.345, -0.7], r: [Math.PI / 2, 0, 0] });
  halo(g, '#ffe6b5', 2.1, [0, 3.25, -0.4], 0.35);

  eachSeat(k, (i) => { // cushion with a low backrest
    const c = ['#3f5d7f', '#b8493f', '#6d8a5a', '#d9a54a'][i % 4];
    k.soft(0.78, 0.045, 0.74, 0.02, dark, { p: [0, 0.035, -0.02] }); cushion(k, 0.74, 0.13, 0.7, c, { p: [0, 0.12, 0] }); k.soft(0.68, 0.6, 0.05, 0.024, wood, { p: [0, 0.4, -0.4], r: [-0.22, 0, 0] }); cushion(k, 0.54, 0.4, 0.09, c, { p: [0, 0.42, -0.35], r: [-0.22, 0, 0] });
    for (const x of [-0.2, 0.2]) k.ball(0.016, '#f7ecd4', { p: [x * 0.6, 0.19, 0] }, 6);
  });
  // kotatsu: a quilt that spreads out from under a round top
  k.turned([[1.62, 0.02], [1.56, 0.06], [1.43, 0.2], [1.33, 0.34], [1.1, 0.37]], '#b8493f', {}, 48);
  for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; k.pill(0.03, 0.3, '#f0dcc0', { p: [Math.sin(a) * 1.455, 0.2, Math.cos(a) * 1.455], r: [-0.5, a, 0], s: [1, 1, 0.5] }); }
  k.cyl(1.28, 1.3, 0.06, dark, { p: [0, 0.4, 0] }, 48);
  panel(g, 2.5, 2.5, paint(512, 512, (c) => { c.fillStyle = '#a87c55'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(90,56,30,${0.1 + rnd() * 0.17})`; c.lineWidth = 1 + rnd() * 3; const y = rnd() * 512; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + 16, 340, y - 16, 512, y + 6); c.stroke(); } }), { p: [0, 0.4315, 0], r: FLAT }, { round: true });
  for (const [s, c] of [[0, '#4f6d6a'], [2, '#e8dcc4'], [3, '#3f5d7f'], [5, '#4f6d6a'], [7, '#b8493f']] as const) onTable(k, s, 0.4315, () => { k.turned([[0, 0], [0.04, 0], [0.056, 0.05], [0.055, 0.1], [0.046, 0.1], [0.04, 0.02], [0, 0.02]], c, {}, 14); k.cyl(0.048, 0.044, 0.01, '#8fae5a', { p: [0, 0.082, 0] }, 12); });
  onTable(k, 4, 0.4315, () => { k.turned([[0, 0], [0.12, 0], [0.21, 0.09], [0.195, 0.09], [0.1, 0.02], [0, 0.02]], '#6d4a2f'); for (let i = 0; i < 7; i++) { const p: [number, number, number] = [Math.sin(i * 1.05) * (i < 6 ? 0.1 : 0), i < 6 ? 0.1 : 0.17, Math.cos(i * 1.05) * (i < 6 ? 0.1 : 0)]; k.ball(0.062, '#f0932b', { p, s: [1, 0.82, 1] }, 10); k.leaf(0.05, 0.03, '#4f7a3a', { p: [p[0], p[1] + 0.05, p[2]], r: [0, i, 0] }); } });
  cat(k, '#f3ede2', { p: [2.55, 0.02, -2.75], r: [0, 2.4, 0], s: 1.3 });
  extras.tatami(g, k);
  k.finish();
  return {
    tableHeight: 0.4315, seatHeight: 0.23, floor: true, background: '#d5c4a4', door: [[0, 5.6], [0, 3.2]], bounce: 0.9,
    key: { color: '#fff0d6', power: 34, from: [-1.6, 4.4, -0.6] }, sky: ['#eaf2fa', '#b09a72', 1.7], exposure: 1.02,
    tick(t) { cozy(t); snow(t); petals(t); },
  };
};
