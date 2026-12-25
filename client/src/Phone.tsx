import { useEffect, useRef, useState, type ReactNode } from 'react';
import { REACTIONS, ending, type Phase, type RoomView } from '../../shared/types.ts';
import { AppleInstall, Dialog, HowToPlay, isFree } from './bits.tsx';
import { Board } from './Board.tsx';
import { InviteButton, InviteDialog } from './Invite.tsx';
import { MascotDialog } from './MascotPicker.tsx';
import { canAdd, OneMore } from './OneMore.tsx';
import { Pause, Play, awayNow, pausing } from './Paused.tsx';
import { Album } from './Photos.tsx';
import { Sliders, useMenu } from './Menu.tsx';
import { TreatPic, treatName, useTreat } from './Treats.tsx';
import { act, useStore } from './net.ts';
import { useCamera, usePrints } from './photo.ts';
import { useUi } from './ui.ts';

// What only a phone shows. The place fills its whole screen, so everything here is small, near the thumb, or behind a tap.

const running = (phase: Phase) => phase !== 'lobby' && phase !== 'gameEnd';
const roundName = ({ round, rounds }: RoomView) => `Round ${round}${rounds === null ? '' : ` of ${rounds}`}`;
/** What a set is in this round. */
export const goal = ({ settings: s, categories }: RoomView) => (s.game === 'cards' ? 'Get rid of your cards: match the colour, the number or the sign. Say “Last card!” when you have one left' : s.mode === 'multi' ? `Collect ${s.cardsEach} from one category` : `Collect ${s.cardsEach} of the same, from ${categories[0]}`);

/** Steps aside when the game needs you: your turn comes, or something new begins. */
function useStepAside(view: RoomView, close: () => void) {
  const mine = view.turn?.playerId === view.meId, was = useRef({ phase: view.phase, mine });
  useEffect(() => {
    const before = was.current; was.current = { phase: view.phase, mine };
    if (before.phase !== view.phase || (mine && !before.mine)) close();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the game moves on
  }, [view.phase, mine]);
}

type Panel = 'menu' | 'round' | 'invite' | 'sound' | 'photos' | 'mascot' | 'help' | 'apple';

/** Where we are on the left, everything else behind the dots on the right. */
export function PhoneBar() {
  const view = useStore().view!, [open, setOpen] = useState<Panel | null>(null), shut = () => setOpen(null);
  useStepAside(view, shut);
  const pause = pausing(view), on = running(view.phase), hold = pause && !view.pause && awayNow(view).length > 0, narrow = innerWidth < 345;
  return (
    <header className="bar">
      <button className="pill" onClick={() => setOpen(on ? 'round' : 'invite')}>{on ? roundName(view) : `Room ${view.code}`}<svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1.500 1.500 4.500 4.500 4.500-4.500" /></svg></button>
      {canAdd(view) && !(hold && narrow) && <OneMore className="again" short={narrow || !!hold} />}
      {hold && <button className="dot" aria-label="Pause" disabled={pause.racing} onClick={pause.press}><Pause /></button>}
      <button className="dot" aria-label="Menu" onClick={() => setOpen('menu')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.200" /><circle cx="12" cy="12" r="2.200" /><circle cx="19" cy="12" r="2.200" /></svg></button>
      {open === 'menu' && <MenuPanel view={view} go={setOpen} onClose={shut} />}
      {open === 'round' && <RoundPanel view={view} onClose={shut} />}
      {open === 'invite' && <InviteDialog view={view} onClose={shut} />}
      {open === 'sound' && <Dialog title="Sound" onClose={shut}><div className="volume"><Sliders /></div></Dialog>}
      {open === 'photos' && <Album final={view.final} onClose={shut} />}
      {open === 'mascot' && <MascotDialog view={view} onClose={shut} />}
      {open === 'help' && <HowToPlay game={view.settings.game} onClose={shut} />}
      {open === 'apple' && <AppleInstall onClose={shut} />}
    </header>
  );
}

const Icon = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;

function MenuPanel({ view, go, onClose }: { view: RoomView; go: (p: Panel) => void; onClose: () => void }) {
  const pause = pausing(view), camera = useCamera(), photos = usePrints().length, { simple } = useUi();
  const items = useMenu(view, go);
  const then = (fn: () => void) => () => { onClose(); fn(); };
  return (
    <Dialog title="Menu" onClose={onClose}>
      <div className="tiles">
        {pause && <button disabled={pause.racing} onClick={then(pause.press)}>{pause.stopped ? <Play /> : <Pause />}{pause.name}</button>}
        {camera && !simple && view.phase !== 'pick' && <button onClick={then(camera.look)}><Icon><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" /></Icon>Look around</button>}
        {photos > 0 && isFree(view) && <button onClick={simple || !camera ? () => go('photos') : then(() => camera.visit(null))}><Icon><rect x="3" y="4" width="18" height="16" rx="1.500" /><circle cx="8.700" cy="9.300" r="1.800" /><path d="m4 18 5.500-5.500 3.500 3.500 3-3 4.500 4.500" /></Icon>Photos ({photos})</button>}
        <button onClick={() => go('sound')}><Icon><path className="solid" d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" /><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" /></Icon>Sound</button>
      </div>
      <ul className="lines">{items.map(([name, run, opens]) => <li key={name}><button onClick={opens ? run : then(run)}>{name}</button></li>)}</ul>
    </Dialog>
  );
}

/** What this round is about, who is ahead, and the code for anyone who still wants to come. */
function RoundPanel({ view, onClose }: { view: RoomView; onClose: () => void }) {
  const s = view.settings, end = ending(s);
  return (
    <Dialog title={roundName(view)} onClose={onClose}>
      <p>{goal(view)}{s.game === 'chits' && s.mode === 'multi' && `: ${view.categories.join(', ')}`}.{end.endBy === 'points' && ` The game ends when someone gets ${end.targetScore} points.`}</p>
      <Board view={view} inline />
      {canAdd(view) && <><p>This is the last round. Not ready to stop?</p><OneMore /></>}
      <div className="codeline"><p><small>Room code</small><b>{view.code}</b></p><InviteButton view={view}>Invite friends</InviteButton></div>
    </Dialog>
  );
}

/** On a phone: one line saying what to do, over the place itself, and the time left as a thin line along the very top. */
export function Say({ time, loud = false, small, children }: { time?: ReactNode; loud?: boolean; small?: ReactNode; children: ReactNode }) {
  return <>{time}<div className={`say${loud ? ' loud' : ''}`} aria-live="polite"><p>{children}</p>{small && <small>{small}</small>}</div></>;
}

/** The bottom row: emojis under the left thumb, something to eat or drink under the right one, and the big button in the middle. */
export function Dock({ view, treats = true, children }: { view: RoomView; treats?: boolean; children?: ReactNode }) {
  const [open, setOpen] = useState<'say' | 'have' | null>(null), box = useRef<HTMLDivElement>(null);
  const { having, have, busy } = useTreat(view), room = view.settings.room;
  useStepAside(view, () => setOpen(null));
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    addEventListener('pointerdown', away, true);
    return () => removeEventListener('pointerdown', away, true);
  }, [open]);
  const pick = (fn: () => void) => () => { setOpen(null); fn(); };
  return (
    <div className="dock" ref={box}>
      <button className="thumb" aria-label="Send an emoji" aria-expanded={open === 'say'} onClick={() => setOpen(open === 'say' ? null : 'say')}>😂</button>
      <div className="big">{children}</div>
      {treats ? <button className={`thumb ${having ?? ''}`} aria-label="Have a sip or a bite" aria-expanded={open === 'have'} disabled={busy || !!having} onClick={() => setOpen(open === 'have' ? null : 'have')}><TreatPic room={room} kind={having ?? 'sip'} /></button> : <span className="thumb" />}
      {open === 'say' && <div className="pop emojis" role="group" aria-label="Send an emoji">{REACTIONS.map((r) => <button key={r} aria-label={`React ${r}`} onClick={pick(() => act('react', { emoji: r }))}>{r}</button>)}</div>}
      {open === 'have' && !busy && <div className="pop snacks" role="group" aria-label="While you wait">{(['sip', 'bite'] as const).map((k) => <button key={k} onClick={pick(() => have(k))}><TreatPic room={room} kind={k} />{treatName(room, k)}</button>)}</div>}
    </div>
  );
}

/** One line of settings: what it is, what it is set to, and a way in. */
export function Line({ icon, label, value, onClick }: { icon: ReactNode; label: string; value: string; onClick?: () => void }) {
  const inside = <><i className="pic">{icon}</i><span><small>{label}</small><b>{value}</b></span></>;
  return onClick ? <button className="line in" onClick={onClick}>{inside}</button> : <p className="line">{inside}</p>;
}
