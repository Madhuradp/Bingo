import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DRAWS } from '../../shared/cards.ts';
import { TREATS } from '../../shared/treats.ts';
import { REACTIONS, ROOMS, type RoomEvent, type RoomId, type RoomView, type Treat } from '../../shared/types.ts';
import { act, onEvent } from './net.ts';

const KINDS: Treat[] = ['sip', 'bite'];
export const treatName = (room: RoomId, kind: Treat) => (kind === 'sip' ? `Sip your ${TREATS[room].sip}` : `Have ${TREATS[room].bite}`);
/** The drink or snack of a place. All of them share one picture. */
export function TreatPic({ room, kind }: { room: RoomId; kind: Treat }) {
  return <i className="treatpic" style={{ backgroundPosition: `${(ROOMS.findIndex((r) => r.id === room) / (ROOMS.length - 1)) * 100}% ${kind === 'sip' ? 0 : 100}%` }} />;
}

/** Something to do with your hands while the chits are with the others. It changes nothing in the game. */
export function useTreat(view: RoomView) {
  const [having, setHaving] = useState<Treat | null>(null), done = useRef(0);
  useEffect(() => () => clearTimeout(done.current), []);
  // Your turn, and the race to tap, come first.
  const busy = view.phase === 'bingo' || !!view.pause || (view.turn?.playerId === view.meId && !view.claim?.tapped.includes(view.meId));
  const have = (kind: Treat) => {
    setHaving(kind);
    done.current = window.setTimeout(() => setHaving(null), 2150);
    void act('treat', { kind });
  };
  return { having, have, busy };
}
export function Treats({ view, named = false }: { view: RoomView; named?: boolean }) {
  const { having, have, busy } = useTreat(view);
  return (
    <div className={`treats${named ? ' named' : ''}`} role="group" aria-label="While you wait">
      {KINDS.map((kind) => {
        const name = treatName(view.settings.room, kind);
        return (
          <button key={kind} className={having === kind ? kind : ''} disabled={busy || !!having} aria-label={name} title={name} onClick={() => have(kind)}>
            <TreatPic room={view.settings.room} kind={kind} />{named && <span>{name}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** What an event puts above people's heads. */
function overhead(e: RoomEvent, room: RoomId): { id: string; what: ReactNode; small?: boolean }[] {
  const say = (id: string, text: string) => ({ id, what: <q>{text}</q> });
  switch (e.type) {
    case 'treat': return [{ id: e.playerId, what: <TreatPic room={room} kind={e.kind} />, small: true }];
    case 'reaction': return [{ id: e.playerId, what: e.emoji }];
    case 'falseTap': return [{ id: e.playerId, what: '−50' }];
    case 'called': return [say(e.playerId, 'Last card!')];
    case 'caught': return [say(e.byId, 'Got you!')];
    case 'doubted': return [say(e.byId, 'I don’t believe it!'), say(e.playerId, e.bluff ? 'Oops…' : 'Told you!')];
    case 'drew': return e.why === 'turn' && e.count < 3 ? [] : [{ id: e.playerId, what: `+${e.count}` }];
    case 'swapped': return [say(e.playerId, e.withId ? 'Swap!' : 'Pass them on!')];
    case 'played': return [...(e.jumped ? [say(e.playerId, 'Jump in!')] : e.colour && DRAWS[e.card.kind] ? [] : e.colour ? [say(e.playerId, `${e.colour[0].toUpperCase()}${e.colour.slice(1)}!`)] : []), ...(e.skipped ? [{ id: e.skipped, what: <b className="stop">Skipped</b> }] : [])];
    default: return [];
  }
}

/** What people are showing above their heads just now: an emoji, a penalty, or what they are having. */
export function useShouts(room: RoomId) {
  const [shouts, setShouts] = useState<{ key: number; id: string; what: ReactNode; small: boolean }[]>([]);
  useEffect(() => {
    let key = 0;
    return onEvent((e) => {
      for (const { id, what, small = false } of overhead(e, room)) {
        const k = ++key;
        setShouts((s) => [...s.filter((x) => x.id !== id), { key: k, id, what, small }]);
        setTimeout(() => setShouts((s) => s.filter((x) => x.key !== k)), 1900);
      }
    });
  }, [room]);
  return (id: string) => { const s = shouts.find((x) => x.id === id); return s && <span key={s.key} className={`shout${s.small ? ' small' : ''}`}>{s.what}</span>; };
}

export function Reactions() {
  return (
    <div className="reactions" role="group" aria-label="Send a reaction">
      {REACTIONS.map((r) => <button key={r} aria-label={`React ${r}`} onClick={() => act('react', { emoji: r })}>{r}</button>)}
    </div>
  );
}
