import { useEffect, useRef, useState } from 'react';
import { MASCOTS, MASCOT_GROUPS } from '../../shared/mascots.ts';
import { Face } from './Board.tsx';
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
    const watch = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) setNear(true); }, { root: box.current!.closest('.mascots'), rootMargin: '60px' });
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

/** Changing who you are once you're in the room. */
export function MascotDialog({ mine, taken, onClose }: { mine: string; taken: string[]; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const pick = async (id: string) => { setBusy(true); if (await act('mascot', { id })) saved.set(local, 'mascot', id); setBusy(false); };
  return (
    <Dialog title="Pick your mascot" onClose={onClose}>
      <p className="chosen"><Face id={mine} size={88} /><b>{mascotName(mine)}</b></p>
      <div aria-busy={busy}><MascotPicker value={mine} taken={taken} onPick={pick} /></div>
      <button className="main" onClick={onClose}>Done</button>
    </Dialog>
  );
}
