import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SEATS, type RoomId, type RoomView } from '../../shared/types.ts';
import { lettersReady } from './cardface.ts';
import { isFree, points } from './bits.tsx';
import { WallBar } from './Photos.tsx';
import { CardCount, drawOne } from './cardplay.tsx';
import { act, local, onEvent, saved, toast } from './net.ts';
import { useShouts } from './Treats.tsx';
import { setCamera, usePrints } from './photo.ts';
import { loadRoom } from './scene/rooms/index.ts';
import type { SceneState, Stage, Tuning } from './scene/stage.ts';
import { sound } from './sound.ts';
import { setSimple, usePhone } from './ui.ts';

/** Who you are going to be, before you are in a room. */
export interface Look { mascot: string; wear: string }

function sceneState(view: RoomView | null, room: RoomId, preview: Look, cheer: boolean): SceneState {
  // Before joining, the mascot you're choosing is already sitting across the table.
  if (!view) return { room, shot: 'wide', mySeat: null, meId: '', canVisit: false, people: [{ id: 'preview', seat: 4, ...preview, cards: 0, tapped: -1, cheer }], activeId: null, floor: null, cards: null };
  const me = view.players.find((p) => p.id === view.meId);
  const cardsOut = ['open', 'play', 'bingo', 'roundEnd'].includes(view.phase);
  const winners = view.result ? [view.result.winnerId] : view.final && view.final.roundsPlayed ? view.final.standings.filter((s) => s.place === 1).map((s) => s.playerId) : [];
  return {
    room, meId: view.meId, mySeat: me?.seat ?? 0, canVisit: isFree(view),
    shot: view.phase === 'pick' ? 'floor' : ['open', 'play', 'bingo'].includes(view.phase) ? 'seat' : 'wide',
    people: view.players.map((p) => ({
      id: p.id, seat: p.seat, mascot: p.mascot, wear: p.wear, cards: cardsOut ? p.cardCount : 0,
      tapped: view.claim?.tapped.indexOf(p.id) ?? -1, cheer: winners.includes(p.id),
    })),
    activeId: view.turn?.playerId ?? null,
    floor: view.pick && { total: view.pick.total, seed: `${view.code}-${view.round}`, taken: view.pick.taken },
    cards: view.cards && { top: view.cards.top, colour: view.cards.colour, direction: view.cards.direction, deckLeft: view.cards.deckLeft, deal: view.phase === 'open' },
  };
}

/** What this device managed last time. Forgotten after a week, in case it was just a bad day. */
const tuned = (): Partial<Tuning> => { try { const t = JSON.parse(saved.get(local, 'tuning') || '{}'); return Date.now() - t.at < 7 * 864e5 ? t : {}; } catch { return {}; } };

/** The 3D room behind everything, with name tags that follow people around. */
export function RoomScene({ view, room, preview }: { view: RoomView | null; room: RoomId; preview: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [shown, setShown] = useState(false);            // the first place has been drawn
  const [here, setHere] = useState<RoomId | null>(null); // the newest place that has been fetched. Until then, everyone stays where they are.
  const shout = useShouts(room);
  const [grabbed, setGrabbed] = useState<number[]>([]);
  const [looking, setLooking] = useState(false);
  const [visiting, setVisiting] = useState<number | null | false>(false);
  const [cheer, setCheer] = useState(false);
  const prints = usePrints(), phone = usePhone();
  const [corner, setCorner] = useState({ top: 0, right: 0 });

  useEffect(() => {
    let made: Stage | null = null, off = false;
    // The sign on the photo wall is written in the game's own handwriting, so that has to be here first.
    Promise.all([import('./scene/stage.ts'), document.fonts.load('700 40px Kalam').catch(() => null), lettersReady]).then(([{ Stage }]) => {
      if (off) return;
      made = new Stage(canvas.current!, tuned());
      made.onReady = () => setShown(true);
      made.onTuned = (t) => saved.set(local, 'tuning', JSON.stringify({ ...t, at: Date.now() }));
      made.onLook = setLooking;
      made.onVisit = setVisiting;
      made.onPack = () => { void drawOne(); };
      setStage(made);
    }).catch(() => setSimple(true, false)); // no 3D on this device: use the simple view
    return () => { off = true; setCamera(null); made?.dispose(); };
  }, []);

  // Fit the picture into the part of the screen the panels leave free (marked by .window).
  useLayoutEffect(() => {
    if (!stage) return;
    const fit = () => {
      const w = innerWidth, h = innerHeight;
      stage.resize(w, h);
      const free = document.querySelector('.window')?.getBoundingClientRect();
      if (visiting !== false) return stage.frameIn({ x: 0, y: 56, w, h: h - 56 - 96 });
      if (free) setCorner({ top: phone ? free.bottom - 48 : Math.max(8, free.top + scrollY + 8), right: w - free.right + 10 });
      stage.frameIn(free && free.height > 40 ? { x: free.left + 8, y: free.top + scrollY + 6, w: free.width - 16, h: free.height - 12 } : { x: 0, y: 0, w, h }, phone);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(document.documentElement);
    const el = document.querySelector('.window'); if (el) watch.observe(el);
    addEventListener('resize', fit);
    return () => { watch.disconnect(); removeEventListener('resize', fit); };
  }, [stage, view?.phase, !view, visiting, phone]);
  useEffect(() => { document.documentElement.classList.toggle('visiting', visiting !== false); return () => document.documentElement.classList.remove('visiting'); }, [visiting]);

  const greeted = useRef(preview);
  useEffect(() => { if (view || greeted.current === preview) return; greeted.current = preview; setCheer(true); const t = setTimeout(() => setCheer(false), 1300); return () => clearTimeout(t); }, [preview, !view]);
  useEffect(() => {
    let off = false;
    loadRoom(room).then(() => { if (!off) setHere(room); }, () => { if (!off) toast('That place didn’t load. Check your internet and reload the page.'); });
    return () => { off = true; };
  }, [room]);
  useEffect(() => { if (here) stage?.update(sceneState(view, here, preview, cheer)); }, [stage, here, view, preview, cheer]);
  useEffect(() => { if (stage && shown && view) setCamera({ snap: (p) => stage.snap(p), rest: () => stage.rest(), flash: () => stage.flashNow(), visit: (at) => stage.goToPhoto(at), look: () => stage.lookAround(true) }); return () => setCamera(null); }, [stage, shown, !view]);
  useEffect(() => stage?.hang(prints), [stage, prints]);
  useEffect(() => { if (view?.phase === 'bingo') stage?.thump(); }, [stage, view?.phase]);

  useEffect(() => onEvent((e) => {
    if (e.type === 'passed') stage?.pass(e.from, e.to);
    if (e.type === 'treat') stage?.treat(e.playerId, e.kind);
    if (e.type === 'played') stage?.playCard(e.playerId, e.card);
    if (e.type === 'drew') stage?.drawCards(e.playerId, e.count);
    if (e.type === 'swapped') stage?.swapCards(e.playerId, e.withId);
  }), [stage]);

  // While looking around, the arrow keys turn my head too.
  useEffect(() => {
    if (!stage || !looking) return;
    const turn: Record<string, [number, number]> = { ArrowLeft: [0.16, 0], ArrowRight: [-0.16, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, dialog')) return;
      if (e.key === 'Escape') stage.lookAround(false);
      else if (turn[e.key]) { e.preventDefault(); stage.turn(...turn[e.key]); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [stage, looking]);

  const pick = view?.pick;
  // Between rounds, or while only watching, any empty chair is yours to take.
  const canMove = !!view && isFree(view);
  const canGrab = !!pick && !!view && !view.pause && view.order.includes(view.meId) && pick.mine < view.settings.cardsEach;
  const cards = view?.cards, scored = view && view.phase !== 'lobby' && !cards;
  // Nobody needs names over a pile of chits, nor on a phone that has them all on the list right below.
  const named = !pick && !(phone && !looking && (view?.phase === 'roundEnd' || view?.phase === 'gameEnd'));
  // A phone lights up the one name that its line at the top mentions: who you pass to, or who is passing.
  const turn = view?.turn, lit = phone && !cards && turn?.playerId === view?.meId && !view?.claim?.tapped.includes(view.meId) ? turn?.nextId : turn?.playerId;
  return (
    <div className="scene">
      {!shown && <img className="still" src={`/rooms/${room}.webp`} alt="" />}
      <canvas ref={canvas} aria-hidden="true" className={shown ? 'on' : ''} />
      {stage && shown && view && view.players.map((p) => (
        <div key={p.id} className={`nametag${lit === p.id ? ' active' : ''}`} ref={(el) => stage.anchor('p:' + p.id, el)}>
          {shout(p.id)}
          {named && !(cards && !looking && p.id === view.meId) && <span className="slip">
            {p.id === view.meId ? 'You' : p.name}
            {scored && <small>{points(p.score)}</small>}
            {cards && p.inRound && <CardCount n={p.cardCount} />}
            {!p.connected && <small>away</small>}
            {!scored && p.id === view.hostId && <small>host</small>}
            {view.claim?.tapped.includes(p.id) && <em aria-label="hand down">✋</em>}
          </span>}
        </div>
      ))}
      {stage && shown && view && canMove && !pick && Array.from({ length: SEATS }, (_, i) => !view.players.some((p) => p.seat === i) && (
        <button key={'s' + i} className="sit" ref={(el) => stage.anchor('s:' + i, el)} aria-label="Sit here" onClick={() => act('sit', { seat: i })}>{!phone && 'Sit here'}</button>
      ))}
      {visiting !== false && <WallBar at={visiting} final={view?.final ?? null} />}
      {stage && shown && !pick && visiting === false && (looking || !phone) && (
        <button className="lookbtn" style={corner} aria-pressed={looking} onClick={() => stage.lookAround(!looking)}>
          {looking ? 'Back to the table' : 'Look around'}
        </button>
      )}
      {stage && shown && pick && Array.from({ length: pick.total }, (_, i) => {
        const gone = grabbed.includes(i) || pick.taken.some((t) => t.i === i);
        return (
          <button key={`${view!.round}-${i}`} className="grab" ref={(el) => stage.anchor('c:' + i, el)} hidden={gone} disabled={!canGrab} aria-label={`Folded chit ${i + 1}`}
            onClick={async () => { sound.grab(); setGrabbed((g) => [...g, i]); await act('pick', { index: i }); setGrabbed((g) => g.filter((x) => x !== i)); }} />
        );
      })}
    </div>
  );
}
