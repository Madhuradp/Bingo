import { useSyncExternalStore } from 'react';
import type { Photo } from '../../shared/types.ts';
import { ACROSS, portrait } from '../../shared/mascots.ts';
import { isApple } from './ui.ts';

// Group photos are drawn on each player's own device and kept only in memory: closing the game or starting a new one clears them.
export const PHOTO_W = 1120, PHOTO_H = 800;
export const keyOf = (p: Photo) => JSON.stringify(p);

export interface Print { key: string; round: number; canvas: HTMLCanvasElement; url: string }
let prints: Print[] = [], wanted: string[] = [];
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((w) => w());
export const usePrints = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => prints);
export const hasPrint = (key: string) => prints.some((p) => p.key === key);
export function addPrint(key: string, round: number, canvas: HTMLCanvasElement) {
  if (hasPrint(key) || !wanted.includes(key)) return;
  prints = [...prints, { key, round, canvas, url: canvas.toDataURL('image/jpeg', 0.9) }].sort((a, b) => a.round - b.round);
  tell();
}
/** Throw away every photo that isn't part of this game any more. */
export function keepPrints(keys: string[]) {
  wanted = keys;
  const left = prints.filter((p) => keys.includes(p.key));
  if (left.length !== prints.length) { prints = left; tell(); }
}

/** The picture of the whole game, once it is over. 'failed': it didn't come together. */
export interface Made { blob: Blob; url: string }
let made: Made | 'failed' | null = null;
export const useMade = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => made);
export function setMade(blob: Blob | 'failed' | null) {
  if (made && made !== 'failed') URL.revokeObjectURL(made.url);
  made = blob instanceof Blob ? { blob, url: URL.createObjectURL(blob) } : blob; tell();
}

/** The 3D place, when there is one: it takes the pictures and shows them on its wall. `rest`: there are no more to take for now. `look`: turn my head. */
export interface Camera { snap: (p: Photo) => Promise<HTMLCanvasElement>; rest: () => void; flash: () => void; visit: (at: number | null | false) => void; look: () => void }
let camera: Camera | null = null;
export const useCamera = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => camera);
export function setCamera(c: Camera | null) { camera = c; tell(); }

/** Puts a white border, the round and everyone's names round a picture. */
export function framePhoto(picture: CanvasImageSource, photo: Photo): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 1020 }), c = canvas.getContext('2d')!;
  c.fillStyle = '#fffdf8'; c.fillRect(0, 0, 1200, 1020);
  c.drawImage(picture, 40, 40, PHOTO_W, PHOTO_H);
  // confetti, thickest at the top so faces stay clear
  let seed = photo.round * 7919 + photo.people.length;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  c.save(); c.beginPath(); c.rect(40, 40, PHOTO_W, PHOTO_H); c.clip();
  for (let i = 0; i < 90; i++) {
    const x = 40 + r() * PHOTO_W, y = 40 + r() ** 1.9 * PHOTO_H * 0.62, s = 7 + r() * 13;
    c.save(); c.translate(x, y); c.rotate(r() * 6.28); c.fillStyle = ['#ff5f7a', '#ffc02e', '#4fc3a1', '#5b8cff', '#c77dff', '#ffffff'][i % 6]; c.globalAlpha = 0.95;
    if (i % 3) c.fillRect(-s / 2, -s / 4, s, s * 0.5); else { c.beginPath(); c.ellipse(0, 0, s * 0.42, s * 0.3, 0, 0, 7); c.fill(); }
    c.restore();
  }
  const edge = c.createRadialGradient(600, 430, 380, 600, 430, 800); edge.addColorStop(0, 'rgba(20,10,20,0)'); edge.addColorStop(1, 'rgba(20,10,20,.34)');
  c.fillStyle = edge; c.fillRect(40, 40, PHOTO_W, PHOTO_H); c.restore();
  c.fillStyle = '#1e2f8c'; c.textAlign = 'center';
  const fit = (text: string, size: number, y: number, weight = 700) => { c.font = `${weight} ${size}px Kalam, cursive`; while (c.measureText(text).width > 1080 && size > 14) c.font = `${weight} ${--size}px Kalam, cursive`; c.fillText(text, 600, y); };
  fit(`Round ${photo.round}: ${photo.winner} ${photo.game === 'cards' ? 'played the last card' : 'called bingo'}!`, 62, 922);
  c.fillStyle = '#55608f'; fit(photo.people.map((p) => p.name).join(', '), 34, 980, 700);
  return canvas;
}

/** Everyone in the picture from left to right: the winner in the middle of the front row. */
export function lineUp(photo: Photo): { people: Photo['people']; front: number } {
  const winner = photo.people.filter((p) => p.won), others = photo.people.filter((p) => !p.won), n = photo.people.length;
  // everyone else swaps places from round to round, so no two photos look alike
  const by = others.length ? photo.round % others.length : 0, rest = [...others.slice(by), ...others.slice(0, by)];
  const front = n <= 4 ? n : Math.floor(n / 2), row = rest.slice(0, Math.max(0, front - winner.length)), mid = Math.floor(row.length / 2);
  return { people: [...row.slice(0, mid), ...winner, ...row.slice(mid), ...rest.slice(row.length)], front };
}

export const loadPicture = (src: string) => new Promise<HTMLImageElement | null>((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
/** One mascot's portrait, cut out of its group's picture. */
export async function loadFace(id: string, wear = '') {
  const { src, x, y } = portrait(id, wear), sheet = await loadPicture(src);
  if (!sheet) return null;
  const s = sheet.width / ACROSS, canvas = Object.assign(document.createElement('canvas'), { width: s, height: s });
  canvas.getContext('2d')!.drawImage(sheet, x * s, y * s, s, s, 0, 0, s, s);
  return canvas;
}
/** The photo for devices using the simple view: mascot pictures in front of the place. */
export async function simplePhoto(photo: Photo): Promise<HTMLCanvasElement> {
  const { people, front } = lineUp(photo);
  const [place, ...faces] = await Promise.all([loadPicture(`/rooms/${photo.room}.webp`), ...people.map((p) => loadFace(p.mascot, p.wear))]);
  const canvas = Object.assign(document.createElement('canvas'), { width: PHOTO_W, height: PHOTO_H }), c = canvas.getContext('2d')!;
  c.fillStyle = '#cfe0f5'; c.fillRect(0, 0, PHOTO_W, PHOTO_H);
  if (place) { c.filter = 'blur(3px)'; c.drawImage(place, -60, -40, PHOTO_W + 120, (PHOTO_W + 120) * 0.625 + 80); c.filter = 'none'; }
  const row = (from: number, to: number, size: number, y: number) => { for (let i = from; i < to; i++) { const f = faces[i], x = PHOTO_W / 2 + (i - from - (to - from - 1) / 2) * size * 0.88; if (f) c.drawImage(f, x - size / 2, y, size, size); } };
  row(front, people.length, 250, PHOTO_H - 470); row(0, front, 310, PHOTO_H - 310);
  return framePhoto(canvas, photo);
}

export async function save(blob: Blob, name: string) {
  // iPhones save pictures from the share sheet; a plain download does nothing in an installed app there.
  const file = new File([blob], name, { type: 'image/jpeg' });
  if (isApple && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* closed */ } return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const download = (print: Print) => print.canvas.toBlob((blob) => { if (blob) void save(blob, `chits-round-${print.round}.jpg`); }, 'image/jpeg', 0.93);
