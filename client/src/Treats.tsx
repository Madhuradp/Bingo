import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TREATS } from '../../shared/treats.ts';
import { REACTIONS, ROOMS, type RoomId, type RoomView, type Treat } from '../../shared/types.ts';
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

/** What people are showing above their heads just now: an emoji, a penalty, or what they are having. */
export function useShouts(room: RoomId) {
  const [shouts, setShouts] = useState<{ key: number; id: string; what: ReactNode; small: boolean }[]>([]);
  useEffect(() => {
    let key = 0;
    return onEvent((e) => {
      if (e.type === 'passed') return;
      const k = ++key, small = e.type === 'treat', what = e.type === 'treat' ? <TreatPic room={room} kind={e.kind} /> : e.type === 'reaction' ? e.emoji : '−50';
      setShouts((s) => [...s.filter((x) => x.id !== e.playerId), { key: k, id: e.playerId, what, small }]);
      setTimeout(() => setShouts((s) => s.filter((x) => x.key !== k)), 1900);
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
