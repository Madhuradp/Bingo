import type { RoomId } from '../../shared/types.ts';
import { mascotPicture } from '../../shared/mascots.ts';
import { loadPicture, type Print } from './photo.ts';

// The picture of the whole game: a scrapbook page set in the place everyone played in.
// Its backdrop, stickers and stamps are pictures of the real 3D place, in client/public/album.

export interface Keepsake {
  title: string; room: RoomId; place: string; rounds: string; date: string;
  scores: { place: number; name: string; points: string; mascot: string }[];
}
type Bit = 'flake' | 'flower' | 'star' | 'petal' | 'leaf' | 'kite';
/** Paper, ink and tape that suit each place, and the little things that lie scattered about. */
const LOOKS: Record<RoomId, { paper: string; ink: string; tape: [string, string][]; bit: Bit; bits: string[] }> = {
  cabin: { paper: '#f8ecd4', ink: '#7a2b22', tape: [['#b5463b', '#f3e3c6'], ['#3d6a55', '#e9dcc0']], bit: 'flake', bits: ['#ffffff', '#e4f0fb'] },
  baithak: { paper: '#fff0d2', ink: '#8c1f4f', tape: [['#f0a32c', '#fff0cf'], ['#c2377a', '#ffc64a']], bit: 'flower', bits: ['#ff9d2e', '#ffc93f', '#d3324a'] },
  hostel: { paper: '#fdfeff', ink: '#1e2f8c', tape: [['#3f8a86', '#e4f1ee'], ['#f0b03f', '#fff4d6']], bit: 'star', bits: ['#f0b03f', '#e8574a', '#4f9ad0'] },
  attic: { paper: '#f6ebf8', ink: '#4a2b78', tape: [['#8a5a94', '#f0dff2'], ['#f0c56a', '#fff3d2']], bit: 'star', bits: ['#ffe08a', '#ffc4d8', '#c8d8ff'] },
  tatami: { paper: '#f9f2e0', ink: '#8f2f2a', tape: [['#3f5d7f', '#e6ebf2'], ['#c9a86a', '#f6ecd4']], bit: 'petal', bits: ['#e78aa5', '#f7d3dd'] },
  balcony: { paper: '#f1f5e8', ink: '#1f5a52', tape: [['#2f8f86', '#ddf0ea'], ['#f0b13c', '#fff2d0']], bit: 'leaf', bits: ['#5fa05a', '#86b85a', '#3f7f4a'] },
  sakura: { paper: '#fff4f6', ink: '#9a2f55', tape: [['#f29ab4', '#ffe9ef'], ['#8fbf7a', '#eff7e6']], bit: 'petal', bits: ['#ffc2d4', '#ffdbe5', '#ff9fbd'] },
  playground: { paper: '#fff8e0', ink: '#1f4fa0', tape: [['#e0503f', '#ffe3dc'], ['#3f8fd0', '#e0f0fb']], bit: 'leaf', bits: ['#7fb85a', '#f2b84b', '#e0733f'] },
  beach: { paper: '#fcf2dc', ink: '#1d5570', tape: [['#2f9aa8', '#dff3f4'], ['#f08a5a', '#ffe9db']], bit: 'star', bits: ['#f4a36a', '#ffd9b0', '#e8785a'] },
  rooftop: { paper: '#fff1de', ink: '#7a2a5c', tape: [['#e0507a', '#ffe1ea'], ['#f3b83a', '#fff2cf']], bit: 'kite', bits: ['#d3423a', '#3f7fc0', '#58a55c', '#f3b83a'] },
};

const W = 2000, H = 2500;
interface Box { x: number; y: number; w: number; h: number }
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Where each photo goes: rows of different lengths, so some come out big and some small, filling the space as well as they can. */
function arrange(n: number, area: Box, r: () => number) {
  let best = { cover: -1, counts: [n], scale: 1 };
  for (let rows = 1; rows <= n; rows++) {
    const base = Math.floor(n / rows), more = n % rows, counts = Array.from({ length: rows }, () => base);
    for (let i = 0; i < more; i++) counts[Math.floor(((i + 0.5) * rows) / more)]++;
    // even rows look like a table: move one photo from the first row to the last
    if (!more && rows > 1 && base > 1) { counts[0]--; counts[rows - 1]++; }
    const heights = counts.map((c) => (area.w / c) * 0.85), total = heights.reduce((a, h) => a + h * 1.02, 0);
    const scale = Math.min(1.03, area.h / total), cover = counts.reduce((a, c, i) => a + c * (area.w / c) * heights[i], 0) * scale * scale;
    if (cover > best.cover) best = { cover, counts, scale };
  }
  const { counts, scale } = best, most = n === 1 ? 1430 : 1240;
  const widths = counts.map((c) => Math.min(most, (area.w / c) * scale)), heights = widths.map((w) => w * 0.85);
  const spare = Math.max(-20, (area.h - heights.reduce((a, h) => a + h, 0)) / counts.length);
  const spots: { x: number; y: number; w: number; h: number; turn: number }[] = [];
  let y = area.y + spare / 2;
  counts.forEach((c, row) => {
    const w = widths[row], h = heights[row], room = area.w - w * c;
    // a row that doesn't fill the page leans to one side, the next to the other
    const start = area.x + room / 2 + (c * w < area.w * 0.86 ? (row % 2 ? 1 : -1) * room * 0.32 : 0);
    for (let i = 0; i < c; i++) {
      const size = w * (c > 1 ? 0.985 + r() * 0.055 : 1), high = size * 0.85;
      spots.push({ x: start + w * (i + 0.5), y: y + h / 2 + (c > 1 ? (i % 2 ? 1 : -1) * h * 0.028 : 0), w: size, h: high, turn: (r() * 0.5 + 0.5) * ((i + row) % 2 ? 1 : -1) * (c > 3 ? 0.055 : 0.042) });
    }
    y += h + spare;
  });
  return spots;
}

/** Paper torn along its edges, showing the white inside. Drawn with its middle at 0,0. */
function torn(c: CanvasRenderingContext2D, w: number, h: number, color: string, r: () => number) {
  const edge = (grow: number) => {
    c.beginPath();
    const walk = (x0: number, y0: number, x1: number, y1: number, rough: number) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 15); for (let i = 0; i < n; i++) { const f = i / n, k = (r() - 0.5) * rough; c.lineTo(x0 + (x1 - x0) * f + (y1 === y0 ? 0 : k), y0 + (y1 - y0) * f + (y1 === y0 ? k : 0)); } };
    const a = w / 2 + grow, b = h / 2 + grow;
    walk(-a, -b, a, -b, 9); walk(a, -b, a, b, 20); walk(a, b, -a, b, 13); walk(-a, b, -a, -b, 20); c.closePath();
  };
  c.save(); c.shadowColor = 'rgba(20,12,24,.42)'; c.shadowBlur = 22; c.shadowOffsetY = 8; c.fillStyle = '#ffffff'; edge(6); c.fill(); c.restore();
  c.fillStyle = color; edge(-2); c.fill();
}
function tape(c: CanvasRenderingContext2D, w: number, [main, stripe]: [string, string], r: () => number) {
  const h = w * 0.27;
  c.save(); c.shadowColor = 'rgba(20,12,24,.25)'; c.shadowBlur = 6; c.shadowOffsetY = 2; c.globalAlpha = 0.9; c.fillStyle = main;
  c.beginPath(); const teeth = 5; for (let i = 0; i <= teeth; i++) c.lineTo(-w / 2 + (i % 2) * 6, -h / 2 + (h * i) / teeth); for (let i = teeth; i >= 0; i--) c.lineTo(w / 2 - (i % 2) * 6, -h / 2 + (h * i) / teeth); c.closePath(); c.fill();
  c.shadowColor = 'transparent'; c.clip(); c.fillStyle = stripe; c.globalAlpha = 0.62;
  if (r() < 0.5) for (let x = -w; x < w; x += h * 0.62) { c.save(); c.translate(x, 0); c.rotate(0.6); c.fillRect(0, -h, h * 0.2, h * 2); c.restore(); }
  else for (let x = -w / 2 + h * 0.3; x < w / 2; x += h * 0.5) for (const y of [-0.24, 0.24]) { c.beginPath(); c.arc(x + (y > 0 ? h * 0.25 : 0), y * h, h * 0.095, 0, 7); c.fill(); }
  c.restore();
}
function pin(c: CanvasRenderingContext2D, color: string, s: number) {
  c.save(); c.shadowColor = 'rgba(20,12,24,.5)'; c.shadowBlur = 9; c.shadowOffsetX = 5; c.shadowOffsetY = 9; c.fillStyle = color; c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); c.restore();
  const g = c.createRadialGradient(-s * 0.35, -s * 0.4, s * 0.1, 0, 0, s); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.4, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill();
}
function bit(c: CanvasRenderingContext2D, kind: Bit, color: string, s: number) {
  c.save(); c.shadowColor = 'rgba(20,12,24,.35)'; c.shadowBlur = 5; c.shadowOffsetY = 3; c.fillStyle = c.strokeStyle = color; c.lineCap = 'round'; c.beginPath();
  if (kind === 'flake') { c.lineWidth = s * 0.17; for (let i = 0; i < 6; i++) { c.rotate(1.0472); c.moveTo(0, 0); c.lineTo(0, -s); c.moveTo(-s * 0.3, -s * 0.9); c.lineTo(0, -s * 0.6); c.lineTo(s * 0.3, -s * 0.9); } c.stroke(); }
  else if (kind === 'flower') { for (let i = 0; i < 9; i++) { c.rotate(0.698); c.moveTo(0, 0); c.ellipse(0, -s * 0.55, s * 0.3, s * 0.48, 0, 0, 7); } c.fill(); c.shadowColor = 'transparent'; c.fillStyle = 'rgba(120,40,10,.35)'; c.beginPath(); c.arc(0, 0, s * 0.3, 0, 7); c.fill(); }
  else if (kind === 'star') { c.lineJoin = 'round'; c.lineWidth = s * 0.32; for (let i = 0; i < 10; i++) { const a = i * 0.6283, d = i % 2 ? s * 0.4 : s * 0.9; c.lineTo(Math.sin(a) * d, -Math.cos(a) * d); } c.closePath(); c.fill(); c.shadowColor = 'transparent'; c.stroke(); }
  else if (kind === 'petal') { c.moveTo(0, s); c.bezierCurveTo(-s * 1.1, s * 0.2, -s * 0.7, -s, -s * 0.12, -s * 0.85); c.lineTo(0, -s * 0.6); c.lineTo(s * 0.12, -s * 0.85); c.bezierCurveTo(s * 0.7, -s, s * 1.1, s * 0.2, 0, s); c.fill(); }
  else if (kind === 'leaf') { c.moveTo(0, s); c.quadraticCurveTo(-s * 0.95, 0, 0, -s * 1.1); c.quadraticCurveTo(s * 0.95, 0, 0, s); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(20,40,10,.35)'; c.lineWidth = s * 0.1; c.beginPath(); c.moveTo(0, s * 0.9); c.lineTo(0, -s * 0.8); c.stroke(); }
  else { c.moveTo(0, -s); c.lineTo(s * 0.8, 0); c.lineTo(0, s); c.lineTo(-s * 0.8, 0); c.closePath(); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.moveTo(0, -s * 0.45); c.lineTo(s * 0.36, 0); c.lineTo(0, s * 0.45); c.lineTo(-s * 0.36, 0); c.fill(); c.lineWidth = s * 0.09; c.beginPath(); c.moveTo(0, s); c.quadraticCurveTo(s * 0.5, s * 1.35, 0, s * 1.8); c.stroke(); }
  c.restore();
}

export async function keepsake(photos: Print[], { title, room, place, rounds, date, scores }: Keepsake): Promise<Blob | null> {
  const [page, stickers, stamps, , ...faces] = await Promise.all([
    loadPicture(`/album/${room}-page.webp`), loadPicture(`/album/${room}-stickers.webp`), loadPicture(`/album/${room}-stamps.webp`),
    Promise.all(['700 40px Kalam', '700 30px "Baloo 2"'].map((f) => document.fonts.load(f).catch(() => null))),
    ...scores.map((s) => loadPicture(mascotPicture(s.mascot))),
  ]);
  const look = LOOKS[room], canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = canvas.getContext('2d')!;
  let seed = 41 + photos.length * 97 + room.length; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const at = (x: number, y: number, turn: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); draw(); c.restore(); };
  const fit = (text: string, size: number, most: number, font = 'Kalam, cursive') => { do c.font = `700 ${size}px ${font}`; while (c.measureText(text).width > most && (size -= 2) > 18); return c.measureText(text).width; };
  c.textAlign = 'center';

  // the place itself, a little darker towards the edges
  c.fillStyle = look.ink; c.fillRect(0, 0, W, H);
  if (page) c.drawImage(page, 0, 0, W, H);
  const dim = c.createRadialGradient(W / 2, H * 0.45, W * 0.45, W / 2, H * 0.5, H * 0.72); dim.addColorStop(0, 'rgba(18,10,26,.08)'); dim.addColorStop(1, 'rgba(18,10,26,.5)'); c.fillStyle = dim; c.fillRect(0, 0, W, H);

  // photos
  const spots = arrange(photos.length, { x: 84, y: 462, w: W - 168, h: 1612 }, r), faceZones: Box[] = [], captions: Box[] = [];
  // from the last to the first, so a photo can cover the top of the one below it but never the names on the one above
  spots.map((s, i) => ({ s, i })).reverse().forEach(({ s, i }) => at(s.x, s.y, s.turn, () => {
    c.shadowColor = 'rgba(14,8,20,.55)'; c.shadowBlur = 30; c.shadowOffsetY = 12;
    c.drawImage(photos[i].canvas, -s.w / 2, -s.h / 2, s.w, s.h);
    c.shadowColor = 'transparent'; c.shadowBlur = c.shadowOffsetY = 0;
    const t = Math.max(84, Math.min(230, s.w * 0.24)), kind = i % 3;
    if (kind === 0) at((r() - 0.5) * s.w * 0.14, -s.h / 2, (r() - 0.5) * 0.14, () => tape(c, t, look.tape[i % 2], r));
    else if (kind === 1) for (const side of [-1, 1]) at((side * s.w) / 2 - side * t * 0.16, -s.h / 2 + t * 0.16, side * 0.78, () => tape(c, t * 0.82, look.tape[(i + 1) % 2], r));
    else at(0, -s.h / 2 + s.h * 0.03, 0, () => pin(c, look.tape[i % 2][0], Math.max(12, s.w * 0.021)));
    faceZones.push({ x: s.x - s.w * 0.38, y: s.y - s.h * 0.3, w: s.w * 0.76, h: s.h * 0.6 });
    captions.push({ x: s.x - s.w * 0.4, y: s.y + s.h * 0.33, w: s.w * 0.8, h: s.h * 0.16 });
  }));

  // title, on torn paper
  const words = fit(title, 158, 1180), size = Number(/(\d+)px/.exec(c.font)![1]), sheet = Math.max(560, words + 130), left = 80 + sheet / 2;
  const heading: Box = { x: 60, y: 70, w: sheet + 60, h: 380 };
  at(left, 210, -0.022, () => { torn(c, sheet, 232, look.paper, r); fit(title, 158, 1180); c.fillStyle = look.ink; c.fillText(title, 0, size * 0.34); });
  const note = `${rounds}, ${date}`, wide = fit(note, 52, 900) + 80;
  at(130 + wide / 2, 372, 0.012, () => { torn(c, wide, 84, look.tape[1][1], r); fit(note, 52, 900); c.fillStyle = look.ink; c.fillText(note, 0, 19); });

  // two stamps of the place, postmarked
  const stampBox: Box = { x: 1440, y: 60, w: 520, h: 390 };
  if (stamps) {
    ([[1585, 250, -0.07], [1812, 232, 0.06]] as const).forEach(([x, y, turn], i) => at(x, y, turn, () => {
      const w = 236, h = 286;
      c.save(); c.shadowColor = 'rgba(14,8,20,.5)'; c.shadowBlur = 16; c.shadowOffsetY = 7; c.fillStyle = '#fffdf6'; c.beginPath();
      // little half-round bites all along the edge
      const side = (x0: number, y0: number, dx: number, dy: number, length: number, n: number) => { for (let j = 0; j < n; j++) { const m = ((j + 0.5) * length) / n, a = Math.atan2(dy, dx); c.lineTo(x0 + dx * (m - 7), y0 + dy * (m - 7)); c.arc(x0 + dx * m, y0 + dy * m, 7, a + Math.PI, a, true); } c.lineTo(x0 + dx * length, y0 + dy * length); };
      c.moveTo(-w / 2, -h / 2); side(-w / 2, -h / 2, 1, 0, w, 10); side(w / 2, -h / 2, 0, 1, h, 12); side(w / 2, h / 2, -1, 0, w, 10); side(-w / 2, h / 2, 0, -1, h, 12); c.closePath(); c.fill(); c.restore();
      c.drawImage(stamps, i * (stamps.width / 2), 0, stamps.width / 2, stamps.height, -w / 2 + 20, -h / 2 + 20, w - 40, h - 40);
    }));
    at(1690, 330, -0.18, () => {
      c.strokeStyle = c.fillStyle = look.ink; c.globalAlpha = 0.86; c.lineWidth = 5;
      c.save(); c.globalAlpha = 0.72; c.fillStyle = look.paper; c.beginPath(); c.arc(0, 0, 104, 0, 7); c.fill(); c.restore();
      for (const q of [104, 68]) { c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); }
      const [day, month, year] = date.split(' '); c.font = '700 44px "Baloo 2", sans-serif'; c.fillText(day, 0, 4); c.font = '700 24px "Baloo 2", sans-serif'; c.fillText(`${month.slice(0, 3)} ${year}`, 0, 34);
      c.font = '700 25px "Baloo 2", sans-serif'; const ring = `${place}  `.repeat(Math.max(1, Math.floor(505 / c.measureText(`${place}  `).width))), full = c.measureText(ring).width;
      let a = -Math.PI / 2; for (const ch of ring) { const step = (c.measureText(ch).width / full) * Math.PI * 2; at(Math.cos(a + step / 2) * 78, Math.sin(a + step / 2) * 78, a + step / 2 + Math.PI / 2, () => c.fillText(ch, 0, 0)); a += step; }
      for (let j = 0; j < 4; j++) { c.beginPath(); for (let x = 112; x < 250; x += 6) c.lineTo(x, -42 + j * 28 + Math.sin(x / 13) * 7); c.stroke(); }
    });
  }

  // final scores
  const strip: Box = { x: 0, y: 2085, w: W, h: 415 }, each = Math.min(330, (W - 190) / scores.length), face = Math.min(200, each * 0.87);
  at(W / 2, 2345, 0.004, () => torn(c, Math.max(900, Math.min(W - 90, each * scores.length + 130)), 218, look.paper, r));
  scores.forEach((s, i) => {
    const x = W / 2 + (i - (scores.length - 1) / 2) * each, first = s.place === 1, d = first ? face * 1.12 : face;
    c.save(); c.shadowColor = 'rgba(14,8,20,.45)'; c.shadowBlur = 16; c.shadowOffsetY = 6; c.fillStyle = first ? '#ffc93f' : look.tape[i % 2][1]; c.beginPath(); c.arc(x, 2200, d * 0.54, 0, 7); c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 9; c.strokeStyle = '#ffffff'; c.stroke(); c.restore();
    if (faces[i]) c.drawImage(faces[i]!, x - d * 0.47, 2200 - d * 0.5, d * 0.94, d * 0.94);
    c.fillStyle = look.ink; fit(`${s.place}. ${s.name}`, 50, each - 16); c.fillText(`${s.place}. ${s.name}`, x, 2366);
    c.globalAlpha = 0.78; fit(s.points, 42, each - 16); c.fillText(s.points, x, 2422); c.globalAlpha = 1;
  });

  // things from the place, wherever they cover the least: never a face or a name if it can be helped
  const busy: Box[] = [heading, stampBox, strip], rowHigh = Math.min(...spots.map((s) => s.h)), big = Math.max(225, Math.min(345, rowHigh * 0.56));
  const free = (b: Box) => !faceZones.some((z) => shared(b, z)) && !captions.some((z) => shared(b, z)) && !busy.some((z) => shared(b, z));
  if (stickers) for (let i = 0; i < 6; i++) {
    const s = big * (0.92 + r() * 0.16), half = s / 2;
    let best = { cost: Infinity, x: 0, y: 0 };
    for (let y = 470; y < 2120; y += 30) for (let x = 90; x <= W - 90; x += 34) {
      const b = { x: x - half * 0.86, y: y - half * 0.86, w: s * 0.86, h: s * 0.86 };
      const off = Math.max(0, half * 0.8 - x) + Math.max(0, x + half * 0.8 - W);
      // keep them apart, and shared out between left and right
      const near = busy.slice(3).reduce((a, z) => a + Math.max(0, 1 - Math.hypot(z.x + z.w / 2 - x, z.y + z.h / 2 - y) / 700), 0);
      const cost = faceZones.reduce((a, z) => a + shared(b, z) * 3, 0) + captions.reduce((a, z) => a + shared(b, z) * 4, 0) + busy.reduce((a, z) => a + shared(b, z) * 9, 0) + off * s * 0.7 + near * s * s * 0.42 + r() * s * s * 0.03;
      if (cost < best.cost) best = { cost, x, y };
    }
    busy.push({ x: best.x - half * 0.86, y: best.y - half * 0.86, w: s * 0.86, h: s * 0.86 });
    at(best.x, best.y, (r() - 0.5) * 0.36, () => { c.shadowColor = 'rgba(14,8,20,.5)'; c.shadowBlur = 16; c.shadowOffsetY = 8; c.drawImage(stickers, (i % 3) * 400, Math.floor(i / 3) * 400, 400, 400, -half, -half, s, s); });
  }
  for (let i = 0, n = 0; i < 900 && n < 46; i++) {
    const s = 13 + r() * 15, x = r() * W, y = 30 + r() * (H - 60);
    if (!free({ x: x - s, y: y - s, w: s * 2, h: s * 2 })) continue;
    // most of them lie beside the photos, not on them
    if (n % 4 && spots.some((q) => Math.abs(q.x - x) < q.w / 2 && Math.abs(q.y - y) < q.h / 2)) continue;
    n++; at(x, y, r() * 6.28, () => bit(c, look.bit, look.bits[n % look.bits.length], s));
  }
  // stitched round the edge, like the page of an album
  c.strokeStyle = look.paper; c.globalAlpha = 0.8; c.lineWidth = 5; c.setLineDash([24, 15]); c.strokeRect(26, 26, W - 52, H - 52);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
}
