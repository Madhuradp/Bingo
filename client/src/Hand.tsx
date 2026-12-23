import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { CardView, RoomView } from '../../shared/types.ts';
import { Chit } from './bits.tsx';
import { act } from './net.ts';
import { sound } from './sound.ts';

let remembered: string[] = []; // survives switching between views in the same round

/** My chits, in the order I like. Drag one to move it; on my turn, tap one to pass it. `hidden`: face down, while the game is paused. */
export function Hand({ view, live, hidden = false }: { view: RoomView; live: boolean; hidden?: boolean }) {
  const [order, setOrder] = useState(remembered);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: string; pointer: number; x: number; y: number; slots: DOMRect[]; from: number; moved: boolean } | null>(null);
  const dropped = useRef(-1e9); // when the last drag ended: the click that some browsers send after it is not a pass
  const spots = useRef(new Map<string, { x: number; y: number }>());

  // Chits I still hold keep their places; a new one always arrives at the right-hand end.
  const cards: CardView[] = [
    ...order.flatMap((id) => view.hand.find((c) => c.id === id) ?? []),
    ...view.hand.filter((c) => !order.includes(c.id)),
  ];
  const ids = cards.map((c) => c.id).join();
  useEffect(() => { remembered = ids ? ids.split(',') : []; setOrder((o) => (o.join() === ids ? o : remembered)); }, [ids]);
  useEffect(() => { if (hidden) { press.current = null; setDrag(null); } }, [hidden]);
  useEffect(() => { if (drag && !view.hand.some((c) => c.id === drag.id)) { press.current = null; setDrag(null); } }, [view.hand, drag]);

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
  });

  const down = (id: string) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button || press.current) return;
    const all = [...box.current!.querySelectorAll('[data-id]')];
    press.current = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, slots: all.map((el) => el.getBoundingClientRect()), from: cards.findIndex((c) => c.id === id), moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const go = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.pointer !== e.pointerId) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 9) return;
    p.moved = true;
    const near = p.slots.reduce((best, r, i) => { const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)); return d < best.d ? { d, i } : best; }, { d: 1e9, i: 0 }).i;
    const a = p.slots[p.from], b = p.slots[near];
    if (cards.findIndex((c) => c.id === p.id) !== near) move(p.id, near);
    setDrag({ id: p.id, x: e.clientX - p.x + a.left - b.left, y: e.clientY - p.y + a.top - b.top });
  };
  const up = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.pointer !== e.pointerId) return;
    if (p.moved) dropped.current = e.timeStamp;
    press.current = null; setDrag(null);
  };
  const key = (id: string, i: number) => (e: KeyboardEvent) => {
    const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (by) { e.preventDefault(); e.stopPropagation(); move(id, i + by); }
  };

  return (
    <div ref={box} className={`hand${live ? ' live' : ''}`} inert={hidden} role="group" aria-label="Your chits. Use the arrow keys to move one."
      style={{ '--n': view.settings.cardsEach + 1, '--per': view.settings.cardsEach > 5 ? 4 : 3 } as CSSProperties}>
      {cards.map((c, i) => (
        <button key={c.id} data-id={c.id} className={`${c.id === view.newCardId ? 'new' : ''}${drag?.id === c.id ? ' held' : ''}`}
          aria-label={live ? `Pass ${c.word}` : c.word}
          style={drag?.id === c.id ? { transform: `translate(${drag.x}px, ${drag.y}px)` } : undefined}
          onPointerDown={down(c.id)} onPointerMove={go} onPointerUp={up} onPointerCancel={up} onKeyDown={key(c.id, i)}
          onClick={(e) => { if (live && e.timeStamp - dropped.current > 350) void act('pass', { id: c.id }); }}>
          <Chit word={hidden ? '' : c.word} category={hidden ? undefined : c.category} seed={c.id} />
        </button>
      ))}
    </div>
  );
}
