import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { CardView, RoomView } from '../../shared/types.ts';
import { Chit } from './bits.tsx';
import { act } from './net.ts';
import { sound } from './sound.ts';

let remembered: string[] = []; // survives switching between views in the same round

// ---- the chits on a phone ----

const pen = document.createElement('canvas').getContext('2d')!, widths = new Map<string, number>();
/** How wide something is in the chits' handwriting, for each pixel of its size. */
function wide(text: string) {
  const known = widths.get(text);
  if (known) return known;
  pen.font = '700 100px Kalam, cursive';
  const w = pen.measureText(text).width / 100;
  if (document.fonts.check('700 100px Kalam')) widths.set(text, w);
  return w;
}
/** The width a word needs on one line, or on two if that's narrower. */
function need(word: string, lines: 1 | 2) {
  const parts = word.split(' ');
  return Math.min(wide(word), ...(lines === 2 ? parts.slice(1).map((_, i) => Math.max(wide(parts.slice(0, i + 1).join(' ')), wide(parts.slice(i + 1).join(' ')))) : []));
}
const GAP = 6, EDGE = 12;
/** The largest size in which these rows of chits all fit, each chit as wide as its word needs. */
function writeIn(rows: CardView[][], room: number, high: number) {
  const all = rows.flat(), share = (high - 6) * (all.some((c) => c.category) ? 0.52 : 0.76);
  return ([1, 2] as const).map((lines) => {
    const needs = new Map(all.map((c) => [c.id, need(c.word, lines)])), two = all.some((c) => needs.get(c.id)! < wide(c.word) - 0.01);
    return { needs, size: Math.min(27, share / (two ? 2 : 1) / 1.15, ...rows.map((r) => (room - GAP * (r.length - 1) - EDGE * r.length) / r.reduce((sum, c) => sum + needs.get(c.id)!, 0))) };
  }).reduce((a, b) => (b.size > a.size ? b : a));
}
/** All chits in one row, and the one you were just given (the last) above it. Words that would get too small to read that way have two lower rows. */
function arrange(cards: CardView[], each: number, room: number, high: number, two: boolean) {
  const per = each > 5 ? 4 : 3, row = cards.slice(0, two ? per : each), rest = cards.slice(row.length), h = two ? Math.round(high * 0.77) : high;
  const { needs, size } = writeIn(two && rest.length ? [row, rest] : [row], room, h);
  if (!two && size < 14.5) return null;
  const natural = (c: CardView) => Math.max(54, (needs.get(c.id) ?? need(c.word, 2)) * size + EDGE);
  const spare = (room - GAP * (row.length - 1) - row.reduce((sum, c) => sum + natural(c), 0)) / row.length;
  return {
    two, h, size: Math.floor(size * 2) / 2,
    // The first row uses all the room there is, so what comes after it always starts a new one.
    widths: cards.map((c, i) => (i >= row.length ? Math.max(two ? 80 : 96, natural(c)) : spare < 0 || two ? natural(c) + spare : Math.max(natural(c), Math.min(natural(c) + spare, 118)))),
  };
}

/** My chits, in the order I like. Drag one to move it; on my turn, tap one to pass it. `hidden`: face down, while the game is paused. */
export function Hand({ view, live, hidden = false, phone = false }: { view: RoomView; live: boolean; hidden?: boolean; phone?: boolean }) {
  const [order, setOrder] = useState(remembered);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: string; pointer: number; x: number; y: number; dx: number; dy: number; slots: DOMRect[]; moved: boolean } | null>(null);
  const lifted = useRef<HTMLElement | null>(null);
  const dropped = useRef(-1e9); // when the last drag ended: the click that some browsers send after it is not a pass
  const spots = useRef(new Map<string, { x: number; y: number }>());

  // Chits I still hold keep their places; a new one always arrives at the right-hand end.
  const cards: CardView[] = [
    ...order.flatMap((id) => view.hand.find((c) => c.id === id) ?? []),
    ...view.hand.filter((c) => !order.includes(c.id)),
  ];
  const ids = cards.map((c) => c.id).join();
  // On a phone: one row while the words allow it. Once a round needs two, it keeps them, so nothing jumps back and forth.
  const each = view.settings.cardsEach, [room, setRoom] = useState(() => Math.min(innerWidth - 20, 560) - 1);
  const tall = Math.round(Math.max(58, Math.min(84, innerHeight * 0.113)));
  const two = useRef({ round: view.round, room, yes: false });
  if (two.current.round !== view.round || Math.abs(two.current.room - room) > 1) two.current = { round: view.round, room, yes: false };
  const row = phone ? (!two.current.yes && arrange(cards, each, room, tall, false)) || arrange(cards, each, room, tall, true)! : null;
  if (row) two.current.yes = row.two;
  useEffect(() => {
    if (!phone) return;
    const watch = new ResizeObserver(([e]) => { if (e.contentRect.width) setRoom(e.contentRect.width - 1); });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [phone]);
  useEffect(() => { remembered = ids ? ids.split(',') : []; setOrder((o) => (o.join() === ids ? o : remembered)); }, [ids]);
  useEffect(() => { if (hidden) { press.current = null; setDrag(null); } }, [hidden]);
  // The clock can pass on the very chit that my finger is on. Then there is nothing left to hold.
  useEffect(() => { if (press.current && !view.hand.some((c) => c.id === press.current!.id)) { press.current = null; setDrag(null); } }, [view.hand]);

  const move = (id: string, to: number) => {
    const list = cards.map((c) => c.id), from = list.indexOf(id);
    if (from < 0 || to < 0 || to >= list.length || to === from) return;
    list.splice(from, 1); list.splice(to, 0, id);
    setOrder(list); sound.move();
  };

  // The others slide over to make room.
  useLayoutEffect(() => {
    const now = new Map<string, { x: number; y: number }>();
    box.current?.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => {
      const id = el.dataset.id!, was = spots.current.get(id), at = { x: el.offsetLeft, y: el.offsetTop };
      now.set(id, at);
      if (was && id !== drag?.id && (was.x !== at.x || was.y !== at.y)) el.animate([{ transform: `translate(${was.x - at.x}px, ${was.y - at.y}px)` }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
    });
    spots.current = now;
    // The one in my hand stays under the finger, wherever its place in the row is. Let go, it drops into that place.
    const held = drag && box.current?.querySelector<HTMLElement>(`[data-id="${drag.id}"]`);
    if (held) {
      const at = box.current!.getBoundingClientRect();
      held.style.transform = `translate(${drag.x - at.left - held.offsetLeft}px, ${drag.y - at.top - held.offsetTop}px)`;
      lifted.current = held;
    } else if (lifted.current) {
      const el = lifted.current; lifted.current = null;
      if (el.isConnected) el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 130, easing: 'ease-out' });
      el.style.transform = '';
    }
  });

  const down = (id: string) => (e: PointerEvent<HTMLButtonElement>) => {
    // A new first finger means that the old one is gone, even if the phone never said so.
    if (e.button || (press.current && !e.isPrimary)) return;
    const all = [...box.current!.querySelectorAll<HTMLElement>('[data-id]')], at = box.current!.getBoundingClientRect(), mine = all.find((el) => el.dataset.id === id)!;
    press.current = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - at.left - mine.offsetLeft, dy: e.clientY - at.top - mine.offsetTop, slots: all.map((el) => el.getBoundingClientRect()), moved: false };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* let go already */ }
  };
  const go = (e: globalThis.PointerEvent) => {
    const p = press.current;
    if (!p || p.pointer !== e.pointerId) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 9) return;
    p.moved = true;
    const near = p.slots.reduce((best, r, i) => { const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)); return d < best.d ? { d, i } : best; }, { d: 1e9, i: 0 }).i;
    if (cards.findIndex((c) => c.id === p.id) !== near) move(p.id, near);
    setDrag({ id: p.id, x: e.clientX - p.dx, y: e.clientY - p.dy });
  };
  const up = (e: globalThis.PointerEvent) => {
    const p = press.current;
    if (!p || p.pointer !== e.pointerId) return;
    if (p.moved) dropped.current = e.timeStamp;
    press.current = null; setDrag(null);
  };
  // Listened for on the whole page: while chits change places, a phone can lose track of the one the finger started on,
  // and then the end of the drag would never arrive and the chit would hang in the air.
  const now = useRef({ go, up }); now.current = { go, up };
  useEffect(() => {
    const onGo = (e: globalThis.PointerEvent) => now.current.go(e), onUp = (e: globalThis.PointerEvent) => now.current.up(e);
    const lost = () => { if (press.current) { press.current = null; setDrag(null); } }; // a call comes in, or I switch to another app
    addEventListener('pointermove', onGo); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp); addEventListener('blur', lost); document.addEventListener('visibilitychange', lost);
    return () => { removeEventListener('pointermove', onGo); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp); removeEventListener('blur', lost); document.removeEventListener('visibilitychange', lost); };
  }, []);
  const key = (id: string, i: number) => (e: KeyboardEvent) => {
    const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (by) { e.preventDefault(); e.stopPropagation(); move(id, i + by); }
  };

  return (
    <div ref={box} className={`hand${live ? ' live' : ''}${row && !row.two ? ' row1' : ''}`} inert={hidden} role="group" aria-label="Your chits. Use the arrow keys to move one."
      style={{ '--n': each + 1, ...(row && { '--h': `${row.h}px` }) } as CSSProperties}>
      {cards.map((c, i) => (
        <button key={c.id} data-id={c.id} className={`${c.id === view.newCardId ? 'new' : ''}${drag?.id === c.id ? ' held' : ''}`}
          aria-label={live ? `Pass ${c.word}` : c.word}
          style={row ? { width: row.widths[i] } : undefined}
          onPointerDown={down(c.id)} onKeyDown={key(c.id, i)}
          onClick={(e) => { if (live && e.timeStamp - dropped.current > 350) void act('pass', { id: c.id }); }}>
          <Chit word={hidden ? '' : c.word} category={hidden ? undefined : c.category} seed={c.id} size={row?.size} />
        </button>
      ))}
    </div>
  );
}
