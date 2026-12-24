import { useEffect, useRef, useState } from 'react';
import { MASCOTS, MASCOT_GROUPS } from '../../shared/mascots.ts';
import type { RoomView } from '../../shared/types.ts';
import { Face } from './Board.tsx';
import { Wardrobe, wear } from './Festive.tsx';
import { Dialog } from './bits.tsx';
import { act, local, saved } from './net.ts';

export const mascotName = (id: string) => MASCOTS.find((m) => m.id === id)?.name ?? 'Robot';
const FUN = MASCOTS.filter((m) => m.group !== 'People');
export const savedMascot = () => { const id = saved.get(local, 'mascot'); return MASCOTS.some((m) => m.id === id) ? id : FUN[Math.floor(Math.random() * FUN.length)].id; };

export function MascotPicker(p: { value: string; taken: string[]; onPick: (id: string) => void }) {
  return <div className="mascots">{MASCOT_GROUPS.map((g) => <Group key={g} name={g} {...p} />)}</div>;
}
/** One group. Its picture is fetched when it is about to scroll into view. */
function Group({ name, value, taken, onPick }: { name: string; value: string; taken: string[]; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null), [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    const watch = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) setNear(true); }, { root: box.current!.closest('.body') ?? box.current!.closest('.mascots'), rootMargin: '60px' });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [near]);
  return (
    <div role="group" aria-label={name} ref={box}>
      <h3>{name}</h3>
      <ul>
        {MASCOTS.filter((m) => m.group === name).map((m) => {
          const gone = taken.includes(m.id) && m.id !== value;
          return <li key={m.id}><button type="button" aria-pressed={m.id === value} disabled={gone} title={gone ? `${m.name} (taken)` : m.name} aria-label={gone ? `${m.name}, taken` : m.name} onClick={() => onPick(m.id)}>{near && <Face id={m.id} size={56} />}</button></li>;
        })}
      </ul>
    </div>
  );
}

/** Changing who you are, or what is on your head, once you're in the room. */
export function MascotDialog({ view, onClose }: { view: RoomView; onClose: () => void }) {
  const me = view.players.find((p) => p.id === view.meId), free = ['lobby', 'roundEnd', 'gameEnd'].includes(view.phase);
  const [busy, setBusy] = useState(false);
  const pick = async (id: string) => { setBusy(true); if (await act('mascot', { id })) saved.set(local, 'mascot', id); setBusy(false); };
  // Steps aside when the game needs you.
  const opened = useRef(view.phase), needed = view.phase !== opened.current || view.turn?.playerId === view.meId;
  useEffect(() => { if (needed) onClose(); });
  if (!me || needed) return null;
  return (
    <Dialog title={free ? 'Pick your mascot' : 'Dress up your mascot'} onClose={onClose}>
      <p className="chosen"><Face id={me.mascot} wear={me.wear} size={88} /><b>{mascotName(me.mascot)}</b></p>
      <Wardrobe value={me.wear} onWear={wear} />
      {free ? <div aria-busy={busy}><MascotPicker value={me.mascot} taken={view.players.map((p) => p.mascot)} onPick={pick} /></div>
        : <p className="words">You can change the mascot itself between rounds.</p>}
      <button className="main" onClick={onClose}>Done</button>
    </Dialog>
  );
}
