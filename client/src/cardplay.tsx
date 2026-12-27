import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { COLOURS, COLOUR_NAMES, cardName, kindName, type Colour, type Kind, type PlayCard } from '../../shared/cards.ts';
import type { RoomView } from '../../shared/types.ts';
import { Countdown, points, wobble } from './bits.tsx';
import { Board, Face } from './Board.tsx';
import { INKS, SIGNS, cardUrl, useCardsReady, type Look } from './cardface.ts';
import { act, seen } from './net.ts';
import { Paused } from './Paused.tsx';
import { Dock, Say } from './Phone.tsx';
import { Reactions, Treats, useShouts } from './Treats.tsx';
import { sound } from './sound.ts';
import { usePhone } from './ui.ts';

// Playing Last Card. The rules are in server/cards.ts, which also says which of my cards I may play.

const move = (what: string, more: object = {}) => act('card', { do: what, ...more });
/** Take a card from the pack, if it is my turn and there is nothing else to settle first. */
export function drawOne() {
  const v = seen(), c = v?.cards;
  if (c && !v.pause && v.turn?.playerId === v.meId && !c.drawnId) return move(c.owed ? 'take' : 'draw');
}

export function CardPic({ card, className }: { card: Look | null; className?: string }) {
  return <img className={`card ${className ?? ''}`} src={useCardsReady() ? cardUrl(card) : undefined} width="240" height="360" alt={card ? cardName(card) : 'the pack'} draggable={false} />;
}
export const Sign = ({ colour }: { colour: Colour }) => <svg className="sign" viewBox="-1.5 -1.5 3 3" aria-hidden="true" style={{ background: INKS[colour].base }}><path d={SIGNS[colour]} fill={INKS[colour].on} /></svg>;
/** How many cards someone has left, as a little card back with a number. */
export const CardCount = ({ n }: { n: number }) => <small className={`count${n === 1 ? ' one' : ''}`} aria-label={`${n} ${n === 1 ? 'card' : 'cards'}`}>{n}</small>;

const ORDER: Kind[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2', 'wild', 'wild4'];
/** By colour, then by number, so what belongs together lies together. */
const sorted = (hand: PlayCard[]) => [...hand].sort((a, b) => (a.colour ? COLOURS.indexOf(a.colour) : 9) - (b.colour ? COLOURS.indexOf(b.colour) : 9) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.id < b.id ? -1 : 1));

export function CardGame({ view, simple }: { view: RoomView; simple: boolean }) {
  const c = view.cards!, phone = usePhone(), me = view.order.includes(view.meId), paused = !!view.pause;
  const myTurn = view.turn?.playerId === view.meId;
  const [ask, setAsk] = useState<PlayCard | null>(null); // a card that needs an answer first: which colour, or whose hand
  const [gone, setGone] = useState('');                  // on its way to the table
  const asked = ask && c.playable.includes(ask.id) && !paused ? ask : null;

  async function play(card: PlayCard, wish: { colour?: Colour; withId?: string } = {}) {
    setAsk(null); setGone(card.id);
    if (!await move('play', { id: card.id, ...wish })) setGone('');
  }
  const swaps = (card: PlayCard) => card.kind === '7' && view.settings.cards.swap && c.hand.length > 1;
  const tap = (card: PlayCard) => { if (!card.colour || swaps(card)) { sound.grab(); setAsk(card); } else void play(card); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'l' && !e.repeat && !e.ctrlKey && !e.metaKey && seen()?.cards?.canCall) void move('call'); if (e.key === 'Escape') setAsk(null); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  // It has left my hand. If the same card comes back from the pack later on, I have to see it.
  useEffect(() => { if (gone && !c.hand.some((x) => x.id === gone)) setGone(''); }, [gone, c.hand]);

  const words = status(view), time = <Clock view={view} />;
  const hand = me && <CardHand cards={sorted(c.hand).filter((x) => x.id !== gone)} playable={paused ? [] : c.playable} live={myTurn && !paused && !(c.owed && !c.owed.canAnswer)} hidden={paused} newId={c.drawnId} picked={asked?.id} phone={phone} onTap={tap} />;
  const pick = asked && (asked.colour ? <PickHand view={view} onPick={(withId) => void play(asked, { withId })} onClose={() => setAsk(null)} /> : <PickColour hand={c.hand} onPick={(colour) => void play(asked, { colour })} onClose={() => setAsk(null)} />);
  const buttons = me && <Buttons view={view} paused={paused} />;
  return (
    <main className={`table cardtable${paused ? ' stopped' : ''}`}>
      {phone ? <Say loud={words.loud} small={words.small} time={time}>{words.main}</Say> : <>
        <div className="status" aria-live="polite"><b>{words.main}</b>{time}<small>{words.small}</small></div>
        <Board view={view} />
      </>}
      <div className="window">{simple && <CardRing view={view} />}</div>
      {phone || me ? (
        <div className="mine">
          {pick}
          {hand}
          {phone ? <Dock view={view}>{buttons}</Dock> : <>{buttons}<div className="extras"><Treats view={view} /><Reactions /></div></>}
        </div>
      ) : (
        <div className="watching">
          <p>You’ve got a seat. This round is already going, so you’ll get cards in the next one.</p>
          <div className="extras"><Treats view={view} /><Reactions /></div>
        </div>
      )}
      <Paused view={view} />
    </main>
  );
}

function Clock({ view }: { view: RoomView }) {
  const paused = !!view.pause;
  if (view.phase === 'open') return <Countdown key={`deal-${paused}`} msLeft={view.openMsLeft ?? 0} totalMs={4500} />;
  if (!view.turn) return <span className="countdown" />;
  return <Countdown key={`${view.passes}-${view.turn.playerId}-${paused}`} msLeft={view.turn.msLeft} totalMs={view.turn.totalMs} />;
}

/** One line on what is happening, and one on what fits. */
function status(view: RoomView): { main: ReactNode; small?: ReactNode; loud: boolean } {
  const c = view.cards!, { turn } = view, me = view.order.includes(view.meId);
  const name = (id?: string | null) => (id === view.meId ? 'You' : view.players.find((p) => p.id === id)?.name ?? '');
  const fits = !c.colour ? 'Anything goes' : <><Sign colour={c.colour} />{COLOUR_NAMES[c.colour]}{c.top.colour && <> or {/^\d$/.test(c.top.kind) ? `any ${c.top.kind}` : `any ${kindName(c.top.kind)}`}</>}</>;
  if (view.phase === 'open') return { main: me ? 'Here come your cards' : 'You’ve got a seat', small: me ? 'Match the colour, the number or the sign. First to run out wins.' : 'You’ll get cards in the next round.', loud: true };
  if (!turn) { const out = view.players.find((p) => p.inRound && !p.cardCount); return { main: <>{out ? <b>{name(out.id)}</b> : 'Somebody'} played the last card!</>, loud: true }; }
  if (turn.playerId !== view.meId) return { main: <><b>{name(turn.playerId)}</b>{c.owed ? ` has to pick up ${c.owed.count}` : '’s turn'}</>, small: me ? fits : 'You’ll get cards in the next round.', loud: false };
  if (c.owed) {
    const { count, canDoubt, canAnswer, byId } = c.owed;
    return { main: <>Pick up <b>{count}</b></>, small: canAnswer ? 'Or pass them on with a card of your own' : canDoubt ? `Or say you don’t believe ${name(byId)} had nothing else` : byId ? `from ${name(byId)}` : 'The first card says so', loud: true };
  }
  if (c.drawnId) return { main: 'It fits! Play it?', small: fits, loud: true };
  return { main: 'Your turn', small: c.playable.length ? fits : <>{fits}. Nothing fits, so draw a card.</>, loud: true };
}

/** What I can do besides playing a card. "Last card!" is always in the same place, like Bingo in the other game. */
function Buttons({ view, paused }: { view: RoomView; paused: boolean }) {
  const c = view.cards!, mine = view.turn?.playerId === view.meId && !paused;
  const slip = c.silentId && c.silentId !== view.meId ? view.players.find((p) => p.id === c.silentId) : null, { owed } = c;
  const forced = owed && !owed.canDoubt && !owed.canAnswer;
  return (
    <div className="cardbuttons">
      {mine && !forced && (owed
        ? <><button className="quiet" onClick={() => move('take')}>Take {owed.count}</button>{owed.canDoubt && <button className="quiet" onClick={() => move('doubt')}>I don’t believe it</button>}</>
        : c.drawnId ? <button className="quiet" onClick={() => move('keep')}>Keep it</button>
        : <button className={c.playable.length ? 'quiet' : 'main'} onClick={() => move('draw')}>Draw</button>)}
      {slip ? <button className="main catch" onClick={() => move('catch')}>Catch {slip.name}!</button>
        : !(mine && owed?.canDoubt) && <button className={`bingo${c.silentId === view.meId ? ' hurry' : ''}`} disabled={!c.canCall || paused} onClick={() => move('call')}>{c.called ? 'You said it' : 'Last card!'}</button>}
    </div>
  );
}

/** My cards, overlapping as they do in a real hand. They make a second row before they get too narrow to tap. */
function CardHand({ cards, playable, live, hidden, newId, picked, phone, onTap }: { cards: PlayCard[]; playable: string[]; live: boolean; hidden: boolean; newId: string | null; picked?: string; phone: boolean; onTap: (c: PlayCard) => void }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: phone ? Math.min(innerWidth - 20, 560) : 620, h: innerHeight }), [no, setNo] = useState('');
  useLayoutEffect(() => {
    const fit = () => setSize({ w: box.current?.clientWidth || 340, h: innerHeight });
    fit();
    const watch = new ResizeObserver(fit); watch.observe(box.current!); addEventListener('resize', fit);
    return () => { watch.disconnect(); removeEventListener('resize', fit); };
  }, []);
  // Cards that weren't here a moment ago come in from the pack.
  const known = useRef(new Set(cards.map((c) => c.id))), fresh = useMemo(() => new Set(cards.filter((c) => !known.current.has(c.id)).map((c) => c.id)), [cards]);
  useEffect(() => { known.current = new Set(cards.map((c) => c.id)); });

  const low = size.h < 500, wide = phone ? (low ? 52 : Math.max(54, Math.min(80, size.w * 0.188))) : size.h < 700 ? 74 : 94, high = wide * 1.5, room = size.w - 6;
  const per = Math.max(3, Math.floor((room - wide) / (phone ? 29 : 32)) + 1), rows = Math.max(1, Math.ceil(cards.length / per)), each = Math.ceil(cards.length / rows), down = high * (low ? 0.36 : 0.46);
  return (
    <div ref={box} className={`cardhand${live ? ' live' : ''}`} style={{ height: high + (rows - 1) * down, '--cw': `${wide}px` } as CSSProperties}>
      {cards.map((c, i) => {
        const row = Math.floor(i / each), n = row === rows - 1 ? cards.length - row * each : each, k = i - row * each, mid = k - (n - 1) / 2;
        const step = n > 1 ? Math.min(wide * 0.9, (room - wide) / (n - 1)) : 0, turn = rows > 1 ? 0 : Math.min(2.6, 13 / n), can = playable.includes(c.id);
        const x = size.w / 2 - wide / 2 + mid * step, y = row * down + (rows > 1 ? 0 : mid * mid * step * turn * 0.0088);
        return (
          <button key={c.id} className={`${can ? 'can' : ''}${c.id === newId ? ' new' : ''}${fresh.has(c.id) ? ' fresh' : ''}${c.id === picked ? ' picked' : ''}${no === c.id ? ' no' : ''}`} aria-label={hidden ? 'a card' : `${cardName(c)}${can ? '' : ', doesn’t fit'}`} aria-disabled={!can}
            style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(mid * turn).toFixed(2)}deg)`, zIndex: i + 1 }}
            onClick={() => { if (can) return onTap(c); if (live) { sound.move(); setNo(c.id); setTimeout(() => setNo(''), 350); } }}>
            <span><CardPic card={hidden ? null : c} /></span>
          </button>
        );
      })}
    </div>
  );
}

function Pick({ title, kind, onClose, children }: { title: string; kind?: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    const t = setTimeout(() => addEventListener('pointerdown', away), 0);
    return () => { clearTimeout(t); removeEventListener('pointerdown', away); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once, while it is open
  }, []);
  return <div className="cardpick" ref={box} role="group" aria-label={title}><p>{title}</p><div className={kind}>{children}</div></div>;
}
function PickColour({ hand, onPick, onClose }: { hand: PlayCard[]; onPick: (c: Colour) => void; onClose: () => void }) {
  return (
    <Pick title="Which colour?" kind="colours" onClose={onClose}>
      {COLOURS.map((c) => { const n = hand.filter((x) => x.colour === c).length; return <button key={c} style={{ background: INKS[c].base, color: INKS[c].on }} aria-label={`${COLOUR_NAMES[c]}, you have ${n}`} onClick={() => onPick(c)}><svg viewBox="-1 -1 2 2" aria-hidden="true"><path d={SIGNS[c]} fill="currentColor" /></svg><b>{COLOUR_NAMES[c]}</b><small>{n}</small></button>; })}
    </Pick>
  );
}
function PickHand({ view, onPick, onClose }: { view: RoomView; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Pick title="Swap cards with whom?" onClose={onClose}>
      {view.players.filter((p) => p.inRound && p.id !== view.meId).map((p) => <button key={p.id} className="who" onClick={() => onPick(p.id)}><Face id={p.mascot} wear={p.wear} size={44} /><b>{p.name}</b><CardCount n={p.cardCount} /></button>)}
    </Pick>
  );
}

/** Simple view: the table from above, with the pack and the played cards in the middle. */
function CardRing({ view }: { view: RoomView }) {
  const c = view.cards!, shout = useShouts(view.settings.room), at = Math.max(0, view.order.indexOf(view.meId)), n = view.order.length;
  return (
    <div className="round cardring" style={{ '--lead': c.colour ? INKS[c.colour].base : '#fff3d8' } as CSSProperties}>
      <div className={`ring${c.direction < 0 ? ' back' : ''}`} aria-label={c.direction > 0 ? 'clockwise' : 'anticlockwise'}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><path d="M50 0 58 4 50 8zM50 100 42 96 50 92z" /></svg></div>
      <button className="pack" aria-label="Draw a card" onClick={() => drawOne()}><CardPic card={null} /></button>
      <div className="played"><CardPic key={c.top.id} card={c.top} /></div>
      {view.order.map((id, i) => {
        const p = view.players.find((x) => x.id === id), a = Math.PI / 2 + (((i - at + n) % n) / n) * 2 * Math.PI;
        if (!p) return null;
        return (
          <div key={id} className={`seat${view.turn?.playerId === id ? ' active' : ''}`} style={{ left: `${50 + 41 * Math.cos(a)}%`, top: `${50 + 41 * Math.sin(a)}%` }}>
            <span className="fanned">{Array.from({ length: Math.min(9, p.cardCount) }, (_, k) => <i key={k} style={{ rotate: `${(k - (Math.min(9, p.cardCount) - 1) / 2) * 9 + wobble(id + k, 2)}deg` }} />)}</span>
            <span className="tag">{id === view.meId ? 'You' : p.name}<CardCount n={p.cardCount} /></span>
            <small>{!p.connected ? 'away, bot playing' : points(p.score)}</small>
            {shout(id)}
          </div>
        );
      })}
    </div>
  );
}
