import { useEffect, useState } from 'react';
import type { Colour, PlayCard } from '../../shared/cards.ts';

// The cards of Last Card, drawn here so the ones in your hand and the ones on the 3D table are the same.
// Block-print cloth in four colours, each with its own sign: a kite, a marigold, a leaf and a drop.

export const CARD_W = 240, CARD_H = 360;
export const INKS: Record<Colour, { base: string; deep: string; on: string }> = {
  red: { base: '#d8343f', deep: '#8f1320', on: '#fff8ea' },
  yellow: { base: '#f7b51d', deep: '#8a4b00', on: '#5a2e00' },
  green: { base: '#23924f', deep: '#0b5a2c', on: '#fff8ea' },
  blue: { base: '#2b6fd8', deep: '#123d8f', on: '#fff8ea' },
};
const CREAM = '#fff8ea', NIGHT = '#1b2250', GOLD = '#ffbe2e';
type Ctx = CanvasRenderingContext2D;
export type Look = Pick<PlayCard, 'colour' | 'kind'>;

/** The four signs, in a box from -1 to 1. */
export const SIGNS: Record<Colour, string> = {
  red: 'M0-1 .74-.18 0 .72-.74-.18zM0 .72C.3.78.28.96.02 1c-.2 0-.26-.14-.12-.18z',
  yellow: 'M0-1C.28-1 .4-.8.36-.6.56-.74.82-.66.88-.42.95-.18.8-.02.6.02.82.14.9.38.76.6.62.8.4.8.24.68.28.9.16 1 0 1S-.28.9-.24.68C-.4.8-.62.8-.76.6-.9.38-.82.14-.6.02-.8-.02-.95-.18-.88-.42-.82-.66-.56-.74-.36-.6-.4-.8-.28-1 0-1z',
  green: 'M.86-.92C.98.1.72.86-.2.86-.46.86-.6.78-.66.7L-.86.94-.98.82-.76.58C-1.02-.36-.1-.98.86-.92z',
  blue: 'M0-1C.34-.5.72-.06.72.34A.72.68 0 0 1-.72.34C-.72-.06-.34-.5 0-1z',
};
const paths = new Map<Colour, Path2D>();
function sign(x: Ctx, c: Colour, cx: number, cy: number, r: number, fill: string, turn = 0) {
  let p = paths.get(c); if (!p) paths.set(c, (p = new Path2D(SIGNS[c])));
  x.save(); x.translate(cx, cy); x.rotate(turn); x.scale(r, r); x.fillStyle = fill; x.fill(p); x.restore();
}
/** A round cloth medallion with a wavy edge. */
function medallion(x: Ctx, cx: number, cy: number, r: number, fill: string, waves = 14) {
  x.beginPath();
  for (let i = 0; i <= 140; i++) { const a = (i / 140) * Math.PI * 2, d = r * (0.93 + 0.07 * Math.abs(Math.cos((a * waves) / 2))); x[i ? 'lineTo' : 'moveTo'](cx + Math.sin(a) * d, cy - Math.cos(a) * d); }
  x.fillStyle = fill; x.fill();
}
function dots(x: Ctx, cx: number, cy: number, r: number, n: number, size: number, fill: string) { x.fillStyle = fill; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; x.beginPath(); x.arc(cx + Math.sin(a) * r, cy - Math.cos(a) * r, size, 0, 7); x.fill(); } }
function text(x: Ctx, s: string, cx: number, cy: number, size: number, fill: string) { x.font = `800 ${size}px "Baloo 2", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = fill; x.fillText(s, cx, cy + size * 0.33); }
/** "Your turn doesn't happen." */
function stop(x: Ctx, cx: number, cy: number, r: number, ink: string) { x.strokeStyle = ink; x.lineWidth = r * 0.34; x.beginPath(); x.arc(cx, cy, r * 0.8, 0, 7); x.moveTo(cx - r * 0.56, cy + r * 0.56); x.lineTo(cx + r * 0.56, cy - r * 0.56); x.stroke(); }
/** Two arrows chasing each other: back the other way. */
function turnBack(x: Ctx, cx: number, cy: number, r: number, ink: string) {
  x.strokeStyle = x.fillStyle = ink; x.lineWidth = r * 0.3;
  for (const a of [0, Math.PI]) {
    x.save(); x.translate(cx, cy); x.rotate(a - 0.5);
    x.beginPath(); x.arc(0, 0, r * 0.72, Math.PI * 1.06, Math.PI * 1.78); x.stroke();
    x.rotate(Math.PI * 1.8); x.beginPath(); x.moveTo(r * 0.3, 0); x.lineTo(r * 1.14, 0); x.lineTo(r * 0.76, r * 0.56); x.fill(); x.restore();
  }
}
function little(x: Ctx, cx: number, cy: number, w: number, turn: number, fill: string, c?: Colour) {
  x.save(); x.translate(cx, cy); x.rotate(turn); x.beginPath(); x.roundRect(-w / 2, -w * 0.72, w, w * 1.44, w * 0.16);
  x.fillStyle = CREAM; x.fill(); x.lineWidth = w * 0.07; x.strokeStyle = 'rgb(40 20 10 / .22)'; x.stroke();
  x.beginPath(); x.roundRect(-w / 2 + w * 0.1, -w * 0.62, w * 0.8, w * 1.24, w * 0.1); x.fillStyle = fill; x.fill();
  if (c) sign(x, c, 0, 0, w * 0.24, INKS[c].on); x.restore();
}
const ALL: Colour[] = ['red', 'yellow', 'green', 'blue'];

/** Null draws the back. */
export function paintCard(x: Ctx, card: Look | null) {
  const w = CARD_W, h = CARD_H, ink = card?.colour ? INKS[card.colour] : null, base = ink?.base ?? NIGHT;
  x.clearRect(0, 0, w, h); x.lineCap = 'butt';
  x.beginPath(); x.roundRect(0, 0, w, h, 30); x.fillStyle = CREAM; x.fill();
  x.save(); x.beginPath(); x.roundRect(11, 11, w - 22, h - 22, 21); x.clip();
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  // the print on the cloth
  for (let row = 0, y = 24; y < h; y += 39, row++) for (let cx = row % 2 ? 6 : 28; cx < w + 20; cx += 44) {
    if (card?.colour) sign(x, card.colour, cx, y, 10, `${ink!.deep}38`);
    else dots(x, cx, y, 9, 6, 2.200, 'rgb(255 255 255 / .1)');
  }
  x.restore();
  const cx = w / 2, cy = h / 2;
  if (!card) {
    medallion(x, cx, cy, 92, GOLD, 16); medallion(x, cx, cy, 78, NIGHT, 16); medallion(x, cx, cy, 66, CREAM, 12); medallion(x, cx, cy, 55, '#c8323c', 12);
    dots(x, cx, cy, 43, 12, 4.500, CREAM); medallion(x, cx, cy, 31, GOLD, 8); dots(x, cx, cy, 17, 6, 4, '#8f1320');
    for (const [a, b] of [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]]) { medallion(x, a, b, 15, GOLD, 8); dots(x, a, b, 0, 1, 5, NIGHT); }
    return;
  }
  const { kind, colour } = card, deep = ink?.deep ?? NIGHT, on = ink?.on ?? CREAM;
  medallion(x, cx, cy + 4, 80, CREAM); dots(x, cx, cy + 4, 67, 28, 2.300, colour ? `${ink!.base}` : GOLD);
  if (kind === 'skip') stop(x, cx, cy + 4, 46, deep);
  else if (kind === 'reverse') turnBack(x, cx, cy + 4, 52, deep);
  else if (kind === 'draw2') { little(x, cx - 17, cy - 3, 47, -0.2, ink!.base, colour!); little(x, cx + 17, cy + 11, 47, 0.14, ink!.base, colour!); }
  else if (kind === 'wild') { ALL.forEach((c, i) => { const a = (i * Math.PI) / 2 + Math.PI / 4; x.save(); x.translate(cx, cy + 4); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-40, -16, -30, -58, 0, -60); x.bezierCurveTo(30, -58, 40, -16, 0, 0); x.fillStyle = INKS[c].base; x.fill(); x.restore(); sign(x, c, cx + Math.sin(a) * 37, cy + 4 - Math.cos(a) * 37, 11, INKS[c].on); }); dots(x, cx, cy + 4, 0, 1, 10, CREAM); dots(x, cx, cy + 4, 0, 1, 6, NIGHT); }
  else if (kind === 'wild4') ALL.forEach((c, i) => little(x, cx + (i - 1.500) * 25, cy + 6 + Math.abs(i - 1.500) * 6, 38, (i - 1.500) * 0.24, INKS[c].base, c));
  else { text(x, kind, cx, cy + 6, 118, deep); if (kind === '6' || kind === '9') { x.fillStyle = deep; x.beginPath(); x.roundRect(cx - 24, cy + 50, 48, 8, 4); x.fill(); } }
  for (const half of [0, 1]) {
    x.save(); if (half) { x.translate(w, h); x.rotate(Math.PI); }
    if (kind === 'skip') stop(x, 48, 50, 27, on); else if (kind === 'reverse') turnBack(x, 48, 50, 30, on);
    else if (kind === 'wild') ALL.forEach((c, i) => { x.beginPath(); x.moveTo(48, 50); x.arc(48, 50, 28, (i - 1) * Math.PI / 2, i * Math.PI / 2); x.fillStyle = INKS[c].base; x.fill(); x.lineWidth = 3; x.strokeStyle = CREAM; x.stroke(); });
    else text(x, kind === 'draw2' ? '+2' : kind === 'wild4' ? '+4' : kind, kind.length > 1 ? 57 : 46, 50, kind.length > 1 ? 58 : 76, on);
    if (colour) sign(x, colour, 47, 101, 16, on); else if (kind === 'wild4') ALL.forEach((c, i) => { x.beginPath(); x.arc(30 + i * 15, 90, 7, 0, 7); x.fillStyle = INKS[c].base; x.fill(); x.lineWidth = 1.500; x.strokeStyle = CREAM; x.stroke(); });
    x.restore();
  }
}

/** The numbers are written in the game's own letters, so those have to be here first. */
export const lettersReady = document.fonts.load('800 80px "Baloo 2"').then(() => true, () => true);
const key = (c: Look | null) => (c ? `${c.colour}-${c.kind}` : 'back');
const canvases = new Map<string, HTMLCanvasElement>(), urls = new Map<string, string>();
/** Each different card is drawn once. */
export function cardCanvas(card: Look | null): HTMLCanvasElement {
  let c = canvases.get(key(card));
  if (!c) { c = Object.assign(document.createElement('canvas'), { width: CARD_W, height: CARD_H }); paintCard(c.getContext('2d')!, card); canvases.set(key(card), c); }
  return c;
}
export function cardUrl(card: Look | null): string {
  let u = urls.get(key(card));
  if (!u) { u = cardCanvas(card).toDataURL('image/png'); urls.set(key(card), u); }
  return u;
}
let ready = false;
export function useCardsReady() {
  const [on, set] = useState(ready);
  useEffect(() => { if (!on) void lettersReady.then(() => { ready = true; set(true); }); }, [on]);
  return on;
}
