import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { REACTIONS, type RoomView } from '../../shared/types.ts';
import { Board } from './Board.tsx';
import { Hand } from './Hand.tsx';
import { Countdown, points, wobble } from './bits.tsx';
import { act, onEvent, tap } from './net.ts';
import { Paused } from './Paused.tsx';
import { sound } from './sound.ts';

/** Seats go round clockwise from me at the bottom, so chits travel the way they would on the floor. */
function seating(view: RoomView) {
  const at = Math.max(0, view.order.indexOf(view.meId));
  return view.order.map((id, i) => {
    const turn = ((i - at + view.order.length) % view.order.length) / view.order.length;
    const angle = Math.PI / 2 + turn * 2 * Math.PI;
    return { id, x: 50 + 39 * Math.cos(angle), y: 50 + 39 * Math.sin(angle) };
  });
}

export function Table({ view, simple }: { view: RoomView; simple: boolean }) {
  const seats = seating(view);
  const me = view.order.includes(view.meId);
  const name = (id?: string) => (id === view.meId ? 'you' : view.players.find((p) => p.id === id)?.name ?? '');
  const tapped = view.claim?.tapped ?? [];
  const iTapped = tapped.includes(view.meId);
  const waiting = view.order.filter((id) => !tapped.includes(id)).map(name);
  const paused = !!view.pause;
  const myTurn = view.turn?.playerId === view.meId && !iTapped;

  useEffect(() => {
    if (paused) return;
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'b' && !e.repeat && !e.ctrlKey && !e.metaKey) tap(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [paused]);

  if (view.pick) return <Floor view={view} me={me} simple={simple} />;

  return (
    <main className={`table${paused ? ' stopped' : ''}`}>
      <div className="status" aria-live="polite">
        {view.phase === 'open' && <><b>Look at your chits</b><Countdown key={`open-${paused}`} msLeft={view.openMsLeft ?? 0} totalMs={view.settings.lookSeconds * 1000} /></>}
        {view.turn && <>
          <b>{myTurn ? `Pass one to ${name(view.turn.nextId)}` : `${name(view.turn.playerId) === 'you' ? 'You' : name(view.turn.playerId)} passing to ${name(view.turn.nextId)}`}</b>
          <Countdown key={`${view.passes}-${view.turn.playerId}-${paused}`} msLeft={view.turn.msLeft} totalMs={view.turn.totalMs} />
        </>}
        {view.phase === 'bingo' && view.claim && (iTapped || !me) && <>
          <b>{view.claim.byId === view.meId ? 'You called bingo!' : me ? 'You’re in!' : `${name(view.claim.byId)} called bingo!`} {waiting.length ? `Waiting for ${waiting.join(', ')}` : ''}</b>
          <Countdown key="bingo" msLeft={view.claim.msLeft} totalMs={8000} />
        </>}
        <small>{view.settings.mode === 'multi'
          ? <>{view.settings.cardsEach} from one category: {view.categories.join(', ')}</>
          : <>{view.settings.cardsEach} of the same: {view.categories[0]}</>}. {view.passes} {view.passes === 1 ? 'pass' : 'passes'}</small>
      </div>

      <Board view={view} />
      <div className="window">{simple && <Ring view={view} seats={seats} tapped={tapped} />}</div>

      {me ? (
        <div className="mine">
          <p className="prompt">{iTapped ? (view.settings.silent ? 'You’re safe. Keep a straight face.' : 'You’re safe.') : myTurn ? 'Your turn. Tap a chit to pass it.' : view.phase === 'open' ? 'Drag to arrange. Passing starts soon.' : 'Your chits. Drag to arrange them.'}</p>
          <Hand view={view} live={myTurn && !paused} hidden={paused} />
          <button className="bingo" disabled={view.phase === 'open' || iTapped || paused} onClick={() => tap()}>{iTapped ? 'Hand down' : 'Bingo!'}</button>
          <Reactions />
        </div>
      ) : <p className="watching">You’ve got a seat. This round is already going, so you’ll get chits in the next one.</p>}

      {view.phase === 'bingo' && view.claim && me && !iTapped && <Alarm view={view} by={name(view.claim.byId)} />}
      <Paused view={view} />
    </main>
  );
}

/** The whole screen is the button. It answers on press, not release. */
function Alarm({ view, by }: { view: RoomView; by: string }) {
  return (
    <button className="alarm" autoFocus onPointerDown={() => tap()} onClick={(e) => { if (e.detail === 0) tap(); }}>
      <span>{by} called bingo!</span>
      <strong>Tap!</strong>
      <Countdown msLeft={view.claim!.msLeft} totalMs={8000} />
    </button>
  );
}

/** Simple view: the table from above, drawn flat. */
function Ring({ view, seats, tapped }: { view: RoomView; seats: ReturnType<typeof seating>; tapped: string[] }) {
  const seatsRef = useRef(seats); seatsRef.current = seats;
  const [flights, setFlights] = useState<{ key: number; style: CSSProperties }[]>([]);
  const [shouts, setShouts] = useState<{ key: number; id: string; text: string }[]>([]);
  useEffect(() => {
    let key = 0;
    return onEvent((e) => {
      const k = ++key;
      if (e.type === 'passed') {
        const a = seatsRef.current.find((s) => s.id === e.from), b = seatsRef.current.find((s) => s.id === e.to);
        if (!a || !b) return;
        setFlights((f) => [...f, { key: k, style: { '--x0': `${a.x}%`, '--y0': `${a.y}%`, '--x1': `${b.x}%`, '--y1': `${b.y}%` } as CSSProperties }]);
        setTimeout(() => setFlights((f) => f.filter((x) => x.key !== k)), 450);
      } else {
        setShouts((s) => [...s.filter((x) => x.id !== e.playerId), { key: k, id: e.playerId, text: e.type === 'reaction' ? e.emoji : '−50' }]);
        setTimeout(() => setShouts((s) => s.filter((x) => x.key !== k)), 1900);
      }
    });
  }, []);

  return (
    <div className="round">
        {seats.map((s) => {
          const p = view.players.find((x) => x.id === s.id);
          if (!p) return null;
          const shout = shouts.find((x) => x.id === s.id);
          return (
            <div key={s.id} className={`seat${view.turn?.playerId === s.id ? ' active' : ''}`} style={{ left: `${s.x}%`, top: `${s.y}%` }}>
              <span className="stack" aria-label={`${p.cardCount} chits`}>
                {Array.from({ length: p.cardCount }, (_, i) => <i key={i} style={{ rotate: `${wobble(s.id + i, 14)}deg` }} />)}
              </span>
              <span className="tag">{s.id === view.meId ? 'You' : p.name}</span>
              {tapped.includes(s.id) && <em aria-label="has a hand down">✋</em>}
              <small>{!p.connected ? 'away, bot playing' : points(p.score)}</small>
              {shout && <span key={shout.key} className="shout">{shout.text}</span>}
            </div>
          );
        })}
        {flights.map((f) => <i key={f.key} className="flight" style={f.style} />)}
    </div>
  );
}

/** Folded chits scattered on the floor. First to grab one gets it. */
function Floor({ view, me, simple }: { view: RoomView; me: boolean; simple: boolean }) {
  const pick = view.pick!;
  const [grabbed, setGrabbed] = useState<number[]>([]);
  const left = view.settings.cardsEach - pick.mine;
  const paused = !!view.pause;
  const columns = Math.ceil(Math.sqrt(pick.total * 0.85));
  const rows = Math.ceil(pick.total / columns);
  return (
    <main className={`table${paused ? ' stopped' : ''}`}>
      <div className="status" aria-live="polite"><b>{!me ? 'You’re watching this round.' : left > 0 ? `Grab ${left} ${left === 1 ? 'chit' : 'chits'}` : 'Waiting for the others to grab theirs'}</b>
        <Countdown key={`${view.order.length}-${paused}`} msLeft={pick.msLeft} totalMs={15000} />
      </div>
      <Board view={view} />
      <div className="window">{simple && <div className="floor">
        {Array.from({ length: pick.total }, (_, i) => {
          const seed = `${view.code}${view.round}-${i}`;
          const gone = pick.taken.some((t) => t.i === i) || grabbed.includes(i);
          return (
            <button key={i} className={`folded${gone ? ' gone' : ''}`} disabled={gone || !me || left <= 0 || paused} aria-label={`Folded chit ${i + 1}`}
              style={{
                left: `${((i % columns) + 0.5) * (100 / columns) + wobble(seed + 'x', 22 / columns)}%`,
                top: `${(Math.floor(i / columns) + 0.5) * (100 / rows) + wobble(seed + 'y', 20 / rows)}%`,
                rotate: `${wobble(seed, 50)}deg`, animationDelay: `${(i % 9) * 35}ms`,
              }}
              onClick={async () => { sound.grab(); setGrabbed((g) => [...g, i]); await act('pick', { index: i }); setGrabbed((g) => g.filter((x) => x !== i)); }} />
          );
        })}
      </div>}</div>
      <Reactions />
      <Paused view={view} />
    </main>
  );
}

export function Reactions() {
  return (
    <div className="reactions" role="group" aria-label="Send a reaction">
      {REACTIONS.map((r) => <button key={r} aria-label={`React ${r}`} onClick={() => act('react', { emoji: r })}>{r}</button>)}
    </div>
  );
}
