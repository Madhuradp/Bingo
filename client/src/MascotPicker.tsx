import { useState } from 'react';
import { MASCOTS, MASCOT_GROUPS } from '../../shared/mascots.ts';
import { Face } from './Board.tsx';
import { Dialog } from './bits.tsx';
import { act, local, saved } from './net.ts';

export const mascotName = (id: string) => MASCOTS.find((m) => m.id === id)?.name ?? 'Robot';
export const savedMascot = () => { const id = saved.get(local, 'mascot'); return MASCOTS.some((m) => m.id === id) ? id : MASCOTS[Math.floor(Math.random() * 28)].id; };

export function MascotPicker({ value, taken, onPick }: { value: string; taken: string[]; onPick: (id: string) => void }) {
  return (
    <div className="mascots">
      {MASCOT_GROUPS.map((g) => (
        <div key={g} role="group" aria-label={g}>
          <h3>{g}</h3>
          <ul>
            {MASCOTS.filter((m) => m.group === g).map((m) => {
              const gone = taken.includes(m.id) && m.id !== value;
              return <li key={m.id}><button type="button" aria-pressed={m.id === value} disabled={gone} title={gone ? `${m.name} (taken)` : m.name} aria-label={gone ? `${m.name}, taken` : m.name} onClick={() => onPick(m.id)}><Face id={m.id} size={56} /></button></li>;
            })}
          </ul>
        </div>
      ))}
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
