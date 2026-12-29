import type { RoomId } from '../../shared/types.ts';
import { loadFace, loadPicture, type Print } from './photo.ts';

// The picture of the whole game: a scrapbook page set in the place everyone played in.
// Its backdrop, stickers and stamps are pictures of the real 3D place, in client/public/album.

export interface Keepsake {
  title: string; room: RoomId; place: string; rounds: string; date: string;
  scores: { place: number; name: string; points: string; mascot: string; wear: string }[];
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
  grandparents: { paper: '#fdf3dc', ink: '#8a2f2a', tape: [['#3f7f6a', '#e6f1ea'], ['#d98a4a', '#ffeed8']], bit: 'flower', bits: ['#e8785a', '#f3c04a', '#8fb58a'] },
  camp: { paper: '#eef2fa', ink: '#27407a', tape: [['#e8934a', '#ffeeda'], ['#4f73a8', '#e3ebf7']], bit: 'star', bits: ['#ffd27a', '#ffffff', '#a9c0ea'] },
};

const W = 2000, TOP = 480, FOOT = 440;
interface Box { x: number; y: number; w: number; h: number }
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Where each photo goes: tidy rows, every photo the same size, a short last row in the middle. The page is as tall as they need. */
function arrange(n: number, r: () => number) {
  const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), side = 120, cell = Math.min(1320, (W - side * 2) / cols), gap = cell * 0.055, w = cell - gap, h = w * 0.85;
  const spots = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
    return { x: W / 2 + ((i % cols) - (inRow - 1) / 2) * cell, y: TOP + row * (h + gap) + h / 2, w, h, turn: ((i + row) % 2 ? 1 : -1) * (0.012 + r() * 0.014) };
  });
  return { spots, H: Math.round(TOP + rows * (h + gap) + FOOT) };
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
    ...scores.map((s) => loadFace(s.mascot, s.wear)),
  ]);
  let seed = 41 + photos.length * 97 + room.length; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const { spots, H } = arrange(photos.length, r), look = LOOKS[room], canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = canvas.getContext('2d')!;
  const at = (x: number, y: number, turn: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); draw(); c.restore(); };
  const fit = (text: string, size: number, most: number, font = 'Kalam, cursive') => { do c.font = `700 ${size}px ${font}`; while (c.measureText(text).width > most && (size -= 2) > 18); return c.measureText(text).width; };
  c.textAlign = 'center';

  // the place itself: blurred, and in a colour its photos stand out from
  c.fillStyle = look.ink; c.fillRect(0, 0, W, H);
  if (page) { const k = Math.max(W / page.width, H / page.height), pw = page.width * k, ph = page.height * k; c.drawImage(page, (W - pw) / 2, (H - ph) * 0.4, pw, ph); }

  // photos
  const faceZones: Box[] = [], captions: Box[] = [];
  spots.forEach((s, i) => at(s.x, s.y, s.turn, () => {
    c.shadowColor = 'rgba(14,8,20,.5)'; c.shadowBlur = 30; c.shadowOffsetY = 12;
    c.drawImage(photos[i].canvas, -s.w / 2, -s.h / 2, s.w, s.h);
    c.shadowColor = 'transparent'; c.shadowBlur = c.shadowOffsetY = 0;
    const t = Math.max(76, Math.min(210, s.w * 0.24));
    at(0, -s.h / 2, (r() - 0.5) * 0.12, () => tape(c, t, look.tape[i % 2], r));
    faceZones.push({ x: s.x - s.w * 0.38, y: s.y - s.h * 0.37, w: s.w * 0.76, h: s.h * 0.67 });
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
  const strip: Box = { x: 0, y: H - 445, w: W, h: 445 }, each = Math.min(330, (W - 190) / scores.length), face = Math.min(200, each * 0.87);
  at(W / 2, H - 155, 0.004, () => torn(c, Math.max(900, Math.min(W - 90, each * scores.length + 130)), 218, look.paper, r));
  scores.forEach((s, i) => {
    const x = W / 2 + (i - (scores.length - 1) / 2) * each, first = s.place === 1, d = first ? face * 1.12 : face;
    c.save(); c.shadowColor = 'rgba(14,8,20,.45)'; c.shadowBlur = 16; c.shadowOffsetY = 6; c.fillStyle = first ? '#ffc93f' : look.tape[i % 2][1]; c.beginPath(); c.arc(x, H - 300, d * 0.54, 0, 7); c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 9; c.strokeStyle = '#ffffff'; c.stroke(); c.restore();
    if (faces[i]) c.drawImage(faces[i]!, x - d * 0.47, H - 300 - d * 0.5, d * 0.94, d * 0.94);
    c.fillStyle = look.ink; fit(`${s.place}. ${s.name}`, 50, each - 16); c.fillText(`${s.place}. ${s.name}`, x, H - 134);
    c.globalAlpha = 0.78; fit(s.points, 42, each - 16); c.fillText(s.points, x, H - 78); c.globalAlpha = 1;
  });

  // four things from the place, only where they cover no face, name or each other; different ones for games of different lengths
  const busy: Box[] = [heading, stampBox, strip], big = Math.max(190, Math.min(300, spots[0].w * 0.42));
  if (stickers) for (let i = 0; i < 4; i++) {
    const which = (photos.length + i) % 6;
    let best = { cost: Infinity, x: 0, y: 0, s: 0 };
    for (const size of [1, 0.82, 0.68]) { // smaller, if there's only a little room
      const s = big * size, half = s / 2, edge = half * 0.88;
      for (let y = 250; y < H - 420; y += 20) for (let x = edge + 34; x <= W - edge - 34; x += 24) {
        const b = { x: x - edge, y: y - edge, w: edge * 2, h: edge * 2 };
        if (faceZones.some((z) => shared(b, z)) || captions.some((z) => shared(b, z)) || busy.some((z) => shared(b, z))) continue;
        // at most a corner of a photo, and only along the sides of the page
        const over = spots.reduce((a, q) => a + shared(b, { x: q.x - q.w / 2, y: q.y - q.h / 2, w: q.w, h: q.h }), 0) / (edge * edge * 4);
        if (over > (Math.min(x, W - x) < 300 ? 0.45 : 0.06)) continue;
        const near = busy.slice(3).reduce((a, z) => a + Math.max(0, 1 - Math.hypot(z.x + z.w / 2 - x, z.y + z.h / 2 - y) / 1100), 0);
        if (over + near * 0.8 < best.cost) best = { cost: over + near * 0.8, x, y, s };
      }
      if (best.s) break;
    }
    if (!best.s) continue;
    const { x, y, s } = best, half = s / 2;
    busy.push({ x: x - half, y: y - half, w: s, h: s });
    at(x, y, (r() - 0.5) * 0.28, () => { c.shadowColor = 'rgba(14,8,20,.45)'; c.shadowBlur = 16; c.shadowOffsetY = 8; c.drawImage(stickers, (which % 3) * 400, Math.floor(which / 3) * 400, 400, 400, -half, -half, s, s); });
  }
  // a light scatter, never on top of anything
  const scattered: Box[] = [];
  for (let i = 0; i < 900 && scattered.length < 16; i++) {
    const s = 13 + r() * 10, x = 60 + r() * (W - 120), y = 60 + r() * (H - 120), b = { x: x - s * 1.6, y: y - s * 1.6, w: s * 3.2, h: s * 3.2 }, wide = { x: x - 90, y: y - 90, w: 180, h: 180 };
    if (busy.some((z) => shared(b, z)) || scattered.some((z) => shared(wide, z)) || spots.some((q) => shared(b, { x: q.x - q.w / 2, y: q.y - q.h / 2, w: q.w, h: q.h }))) continue;
    scattered.push(b); at(x, y, r() * 6.28, () => bit(c, look.bit, look.bits[scattered.length % look.bits.length], s));
  }
  // stitched round the edge, like the page of an album
  c.strokeStyle = look.paper; c.globalAlpha = 0.6; c.lineWidth = 4; c.setLineDash([24, 15]); c.strokeRect(26, 26, W - 52, H - 52);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
}
