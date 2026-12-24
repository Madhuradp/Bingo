import { FESTIVE, isFestive } from '../../shared/festive.ts';
import { act, local, saved } from './net.ts';
import { sound } from './sound.ts';

export const savedWear = () => { const id = saved.get(local, 'wear'); return isFestive(id) ? id : ''; };
/** Put it on, or take it off with ''. The others see it straight away, and this device remembers it. */
export async function wear(id: string) { sound.dress(); if (await act('wear', { id })) saved.set(local, 'wear', id); }

/** Festive things for your mascot. Tap one to put it on, tap it again to take it off. */
export function Wardrobe({ value, onWear }: { value: string; onWear: (id: string) => void }) {
  return (
    <div className="wardrobe" role="group" aria-label="Festive wear">
      <p>Something festive</p>
      <ul>
        {FESTIVE.map((f, i) => (
          <li key={f.id}>
            <button type="button" aria-pressed={value === f.id} title={value === f.id ? `Take off the ${f.name.toLowerCase()}` : undefined} onClick={() => onWear(value === f.id ? '' : f.id)}>
              <i style={{ backgroundPositionX: `${(i / (FESTIVE.length - 1)) * 100}%` }} />{f.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
