import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { RoomView } from '../../shared/types.ts';
import { Board } from './Board.tsx';
import { Hand } from './Hand.tsx';
import { Countdown, points, wobble } from './bits.tsx';
import { act, onEvent, tap } from './net.ts';
import { Paused } from './Paused.tsx';
import { Dock, goal } from './Phone.tsx';
import { Reactions, Treats, useShouts } from './Treats.tsx';
import { sound } from './sound.ts';
import { usePhone } from './ui.ts';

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
  const seats = seating(view), phone = usePhone();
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

  if (view.pick) return <Floor view={view} me={me} simple={simple} phone={phone} />;
  if (phone) return (
    <main className={`table${paused ? ' stopped' : ''}`}>
      <PhoneStatus view={view} me={me} myTurn={myTurn} name={name} waiting={waiting} paused={paused} />
      <div className="window">{simple && <Ring view={view} seats={seats} tapped={tapped} lit={myTurn ? view.turn!.nextId : view.turn?.playerId} />}</div>
      <div className="mine">
        {me && <Hand view={view} live={myTurn && !paused} hidden={paused} phone />}
        <Dock view={view}>{me && <button className="bingo" disabled={view.phase === 'open' || iTapped || paused} onClick={() => tap()}>{iTapped ? 'Hand down' : 'Bingo!'}</button>}</Dock>
      </div>
      {view.phase === 'bingo' && view.claim && me && !iTapped && <Alarm view={view} by={name(view.claim.byId)} />}
      <Paused view={view} />
    </main>
  );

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
      <div className="window">{simple && <Ring view={view} seats={seats} tapped={tapped} lit={view.turn?.playerId} />}</div>

      {me ? (
        <div className="mine">
          <p className="prompt">{iTapped ? (view.settings.silent ? 'You’re safe. Keep a straight face.' : 'You’re safe.') : myTurn ? 'Your turn. Tap a chit to pass it.' : view.phase === 'open' ? 'Drag to arrange. Passing starts soon.' : view.passes < view.order.length ? 'Your chits. Drag to arrange them.' : 'Waiting? Have a sip or a bite.'}</p>
          <Hand view={view} live={myTurn && !paused} hidden={paused} />
          <button className="bingo" disabled={view.phase === 'open' || iTapped || paused} onClick={() => tap()}>{iTapped ? 'Hand down' : 'Bingo!'}</button>
          <div className="extras"><Treats view={view} /><Reactions /></div>
        </div>
      ) : (
        <div className="watching">
          <p>You’ve got a seat. This round is already going, so you’ll get chits in the next one.</p>
          <div className="extras"><Treats view={view} /><Reactions /></div>
        </div>
      )}

      {view.phase === 'bingo' && view.claim && me && !iTapped && <Alarm view={view} by={name(view.claim.byId)} />}
      <Paused view={view} />
    </main>
  );
}

/** On a phone: one line saying what to do, over the place itself, and the time left as a thin line along the very top. */
function Say({ time, loud = false, small, children }: { time?: ReactNode; loud?: boolean; small?: ReactNode; children: ReactNode }) {
  return <>{time}<div className={`say${loud ? ' loud' : ''}`} aria-live="polite"><p>{children}</p>{small && <small>{small}</small>}</div></>;
}
function PhoneStatus({ view, me, myTurn, name, waiting, paused }: { view: RoomView; me: boolean; myTurn: boolean; name: (id?: string) => string; waiting: string[]; paused: boolean }) {
  const { turn, claim } = view, iTapped = !!claim?.tapped.includes(view.meId), silent = view.settings.silent;
  if (!me && view.phase === 'open') return <Say small="You’ll get chits in the next round.">You’ve got a seat</Say>;
  if (view.phase === 'open') return <Say loud small={goal(view)} time={<Countdown key={`open-${paused}`} msLeft={view.openMsLeft ?? 0} totalMs={view.settings.lookSeconds * 1000} />}>Look at your chits</Say>;
  if (turn) {
    const hint = iTapped && silent ? 'You’re safe. Keep a straight face.' : !me ? 'You’ll get chits in the next round.' : myTurn && view.round === 1 && view.passes < view.order.length ? 'Tap a chit to pass it' : null;
    return (
      <Say loud={myTurn} small={hint} time={<Countdown key={`${view.passes}-${turn.playerId}-${paused}`} msLeft={turn.msLeft} totalMs={turn.totalMs} />}>
        {myTurn ? <>Pass one to <b>{name(turn.nextId)}</b></> : name(turn.playerId) === 'you' ? <>You pass to {name(turn.nextId)}</> : <><b>{name(turn.playerId)}</b> passes to {name(turn.nextId)}</>}
      </Say>
    );
  }
  if (view.phase === 'bingo' && claim && (iTapped || !me)) return (
    <Say loud small={waiting.length ? `Waiting for ${waiting.join(', ')}` : ''} time={<Countdown key="bingo" msLeft={claim.msLeft} totalMs={8000} />}>
      {claim.byId === view.meId ? 'You called bingo!' : me ? 'You’re in!' : <><b>{name(claim.byId)}</b> called bingo!</>}
    </Say>
  );
  return null;
}

/** A finger's press still ends as a click, by then on whatever was behind. That one is not meant. */
function dropNextClick() {
  const drop = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
  addEventListener('click', drop, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', drop, { capture: true }), 700);
}
/** The whole screen is the button. It answers on press, not release. */
function Alarm({ view, by }: { view: RoomView; by: string }) {
  return (
    <button className="alarm" autoFocus onPointerDown={() => { dropNextClick(); void tap(); }} onClick={(e) => { if (e.detail === 0) tap(); }}>
      <span>{by} called bingo!</span>
      <strong>Tap!</strong>
      <Countdown msLeft={view.claim!.msLeft} totalMs={8000} />
    </button>
  );
}

/** Simple view: the table from above, drawn flat. */
function Ring({ view, seats, tapped, lit }: { view: RoomView; seats: ReturnType<typeof seating>; tapped: string[]; lit?: string }) {
  const seatsRef = useRef(seats); seatsRef.current = seats;
  const [flights, setFlights] = useState<{ key: number; style: CSSProperties }[]>([]);
  const shout = useShouts(view.settings.room);
  useEffect(() => {
    let key = 0;
    return onEvent((e) => {
      if (e.type !== 'passed') return;
      const k = ++key, a = seatsRef.current.find((s) => s.id === e.from), b = seatsRef.current.find((s) => s.id === e.to);
      if (!a || !b) return;
      setFlights((f) => [...f, { key: k, style: { '--x0': `${a.x}%`, '--y0': `${a.y}%`, '--x1': `${b.x}%`, '--y1': `${b.y}%` } as CSSProperties }]);
      setTimeout(() => setFlights((f) => f.filter((x) => x.key !== k)), 450);
    });
  }, []);

  return (
    <div className="round">
        {seats.map((s) => {
          const p = view.players.find((x) => x.id === s.id);
          if (!p) return null;
          return (
            <div key={s.id} className={`seat${lit === s.id ? ' active' : ''}`} style={{ left: `${s.x}%`, top: `${s.y}%` }}>
              <span className="stack" aria-label={`${p.cardCount} chits`}>
                {Array.from({ length: p.cardCount }, (_, i) => <i key={i} style={{ rotate: `${wobble(s.id + i, 14)}deg` }} />)}
              </span>
              <span className="tag">{s.id === view.meId ? 'You' : p.name}</span>
              {tapped.includes(s.id) && <em aria-label="has a hand down">✋</em>}
              <small>{!p.connected ? 'away, bot playing' : points(p.score)}</small>
              {shout(s.id)}
            </div>
          );
        })}
        {flights.map((f) => <i key={f.key} className="flight" style={f.style} />)}
    </div>
  );
}

/** Folded chits scattered on the floor. First to grab one gets it. */
function Floor({ view, me, simple, phone }: { view: RoomView; me: boolean; simple: boolean; phone: boolean }) {
  const pick = view.pick!;
  const [grabbed, setGrabbed] = useState<number[]>([]);
  const left = view.settings.cardsEach - pick.mine;
  const paused = !!view.pause;
  const columns = Math.ceil(Math.sqrt(pick.total * 0.85));
  const rows = Math.ceil(pick.total / columns);
  const todo = !me ? 'You’re watching this round.' : left > 0 ? `Grab ${left} ${left === 1 ? 'chit' : 'chits'}` : 'Waiting for the others to grab theirs';
  const timer = <Countdown key={`${view.order.length}-${paused}`} msLeft={pick.msLeft} totalMs={15000} />;
  return (
    <main className={`table${paused ? ' stopped' : ''}`}>
      {phone ? <Say loud={me && left > 0} time={timer} small={`This round: ${view.categories.join(', ')}`}>{todo}</Say> : <>
        <div className="status" aria-live="polite"><b>{todo}</b>
          {timer}
          <small>This round: {view.categories.join(', ')}</small>
        </div>
        <Board view={view} />
      </>}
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
      {phone ? <div className="mine"><Dock view={view} treats={false} /></div> : <Reactions />}
      <Paused view={view} />
    </main>
  );
}
