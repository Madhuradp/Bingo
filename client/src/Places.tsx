import { ROOMS, type RoomId, type RoomView } from '../../shared/types.ts';
import { Dialog } from './bits.tsx';
import { Row, Toggle } from './controls.tsx';
import { act } from './net.ts';

export const placeOf = (id: RoomId) => ROOMS.find((r) => r.id === id)!;
/** Finished rounds of this game that were played there. */
const roundsAt = (view: RoomView, id: RoomId) => view.photos.filter((p) => p.room === id).length;

function PlaceCard({ id, here, onPick, note }: { id: RoomId; here: boolean; onPick?: () => void; note: string }) {
  return (
    <li>
      <button aria-pressed={here} disabled={!onPick} onClick={onPick}>
        <img src={`/rooms/${id}.webp`} alt="" width="480" height="300" loading="lazy" />
        <strong>{placeOf(id).name}</strong>
        {note && <span>{note}</span>}
      </button>
    </li>
  );
}

/** The game does the choosing. */
function EveryRound({ view }: { view: RoomView }) {
  const on = view.settings.freshPlaces;
  return (
    <Row label="New place every round" hint="When a round ends, everyone moves to a place you haven’t been to yet. The host can still choose another." value={on ? 'On' : 'Off'}>
      {view.meId === view.hostId && <Toggle label="New place every round" on={on} onChange={(freshPlaces) => act('settings', { freshPlaces })} />}
    </Row>
  );
}

/** In the lobby. Everyone but the host only sees the one they're in. */
export function Places({ view }: { view: RoomView }) {
  const host = view.meId === view.hostId, now = view.settings.room;
  return <>
    {([['Indoors', false], ['Outdoors', true]] as const).map(([title, outside]) => {
      const list = ROOMS.filter((r) => r.outside === outside && (host || r.id === now));
      return list.length > 0 && (
        <div key={title}>
          {host && <h3>{title}</h3>}
          <ul className="rooms">{list.map((r) => <PlaceCard key={r.id} id={r.id} here={r.id === now} note={r.about} onPick={host ? () => act('settings', { room: r.id }) : undefined} />)}</ul>
        </div>
      );
    })}
    <EveryRound view={view} />
  </>;
}

/** Somewhere else for the next round. One tap and everyone goes. */
export function PlaceDialog({ view, onClose }: { view: RoomView; onClose: () => void }) {
  // On a phone the new place may be out of sight, above the results.
  const look = () => { onClose(); scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const go = async (how: 'settings' | 'surprise', data: object) => { if (await act(how, data)) look(); };
  return (
    <Dialog title="Change place" onClose={onClose} wide>
      <p>Everyone moves with you. The final picture is set in the place where you play the most rounds.</p>
      <div className="buttons"><button onClick={() => go('surprise', { what: 'place' })}>Surprise me</button><button className="link" onClick={onClose}>Stay here</button></div>
      <ul className="rooms grid">
        {ROOMS.map(({ id }) => { const n = roundsAt(view, id); return <PlaceCard key={id} id={id} here={id === view.settings.room} note={n ? `${n} ${n === 1 ? 'round' : 'rounds'} here` : ''} onPick={() => go('settings', { room: id })} />; })}
      </ul>
      <EveryRound view={view} />
    </Dialog>
  );
}

/** Where the next round will be. For the host it's a button that opens all the places. */
export function NextPlace({ view, onChange }: { view: RoomView; onChange: () => void }) {
  const { id, name } = placeOf(view.settings.room), host = view.meId === view.hostId;
  const inside = <><img src={`/rooms/${id}.webp`} alt="" width="480" height="300" /><span><small>{host ? 'Change place' : 'Next place'}</small><b>{name}</b></span></>;
  return host ? <button className="where" onClick={onChange}>{inside}</button> : <p className="where">{inside}</p>;
}
