import { useCallback, useEffect, useRef, useState } from 'react';
import { ROOMS, ending, type RoomId, type RoomView } from '../../shared/types.ts';
import { AppleInstall, HowToPlay, isFree } from './bits.tsx';
import { savedWear } from './Festive.tsx';
import { Home } from './Home.tsx';
import { Lobby } from './Lobby.tsx';
import { MascotDialog, savedMascot } from './MascotPicker.tsx';
import { Sliders, useMenu } from './Menu.tsx';
import { PauseButton } from './Paused.tsx';
import { PhoneBar } from './Phone.tsx';
import { canAdd, OneMore } from './OneMore.tsx';
import { Album, GamePrinter, Photographer, usePlace } from './Photos.tsx';
import { placeOf } from './Places.tsx';
import { Final, RoundEnd } from './Results.tsx';
import { RoomScene, type Look } from './RoomScene.tsx';
import { Table } from './Table.tsx';
import { local, saved, toast as say, useStore } from './net.ts';
import { useCamera, usePrints } from './photo.ts';
import { ambience, mood, sound, useVolume } from './sound.ts';
import { stayAwake, usePhone, useUi } from './ui.ts';

export function App() {
  const { view, online, toast } = useStore();
  const { simple } = useUi(), phone = usePhone();
  // Before you are in a room, show the last one you sat in, or the one you're invited to.
  const [door, setDoor] = useState<RoomId>(() => ROOMS.find((r) => r.id === saved.get(local, 'room'))?.id ?? 'cabin');
  const [look, setLook] = useState<Look>(() => ({ mascot: savedMascot(), wear: savedWear() }));
  const room = usePlace(view, door);
  const inRoom = !!view;
  const change = useCallback((patch: Partial<Look>) => setLook((old) => ({ ...old, ...patch })), []);
  useEffect(() => { if (inRoom) return () => setLook({ mascot: savedMascot(), wear: savedWear() }); }, [inRoom]); // as they were changed in the room

  useEffect(() => { ambience(inRoom ? room : null); if (inRoom) saved.set(local, 'room', room); }, [inRoom, room]);
  // Between rounds the host can take everyone somewhere else.
  const was = useRef<RoomId | null>(null);
  useEffect(() => {
    if (view && view.phase !== 'lobby' && was.current && was.current !== room) say(`New place: ${placeOf(room).name}`);
    was.current = inRoom ? room : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the place on this screen changes
  }, [inRoom, room]);
  const paused = !!view?.pause;
  useEffect(() => { mood(!paused && ['pick', 'open', 'play'].includes(view?.phase ?? ''), view?.phase === 'bingo'); }, [view?.phase, paused]);
  useEffect(() => { void stayAwake(inRoom); }, [inRoom]);
  useEffect(() => { scrollTo(0, 0); }, [view?.phase]);

  return (
    <div className={`app room-${room}${simple ? ' simple' : ''}${phone ? ' phone' : ''}`}>
      {!simple && <RoomScene view={view} room={room} preview={look} />}
      <Photographer view={view} room={room} />
      {view?.phase === 'gameEnd' && view.final && <GamePrinter view={view} final={view.final} />}
      {view && (phone ? <PhoneBar /> : <TopBar />)}
      {!view ? <Home room={door} onRoom={setDoor} look={look} onMascot={(mascot) => { change({ mascot }); saved.set(local, 'mascot', mascot); sound.grab(); }}
        onWear={(wear) => { change({ wear }); saved.set(local, 'wear', wear); sound.dress(); }} />
        : view.phase === 'lobby' ? <Lobby view={view} />
        : view.phase === 'roundEnd' && view.result ? <RoundEnd view={view} result={view.result} />
        : view.phase === 'gameEnd' && view.final ? <Final view={view} final={view.final} />
        : <Table view={view} simple={simple} />}
      <div className="toasts" role="status">
        {view && !online && <p className="toast">Connection lost. Trying to get you back in…</p>}
        {toast && <p className="toast" key={toast.key}>{toast.text}</p>}
      </div>
    </div>
  );
}

function TopBar() {
  const view = useStore().view!;
  const running = view.phase !== 'lobby' && view.phase !== 'gameEnd', end = ending(view.settings);
  return (
    <header className="bar">
      <strong>{running ? `Round ${view.round}${view.rounds === null ? '' : ` of ${view.rounds}`}` : placeOf(view.settings.room).name}</strong>
      <span>{running && end.endBy === 'points' ? `First to ${end.targetScore}` : <><i>Room </i>{view.code}</>}</span>
      {canAdd(view) && <OneMore className="icon pause again" />}
      <PauseButton />
      <PhotosButton />
      <SoundPanel />
      <Menu view={view} />
    </header>
  );
}

/** Goes to the photo wall, or opens the album when there is no 3D place. */
function PhotosButton() {
  const view = useStore().view!, n = usePrints().length, camera = useCamera(), { simple } = useUi();
  const [open, setOpen] = useState(false);
  if (!n || !isFree(view)) return null;
  return (
    <>
      <button className="icon" aria-label={`Photos, ${n}`} title="Photos" onClick={() => (simple || !camera ? setOpen(true) : camera.visit(null))}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5" /><circle cx="8.7" cy="9.3" r="1.8" /><path d="m4 18 5.500-5.500 3.500 3.500 3-3 4.500 4.500" /></svg><b>{n}</b>
      </button>
      {open && <Album final={view.final} onClose={() => setOpen(false)} />}
    </>
  );
}

/** A drop-down that closes when you tap elsewhere. */
function useDrop() {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) box.current!.open = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') box.current!.open = false; };
    addEventListener('pointerdown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', esc); };
  }, []);
  return box;
}

function SoundPanel() {
  const v = useVolume(), box = useDrop(), off = v.muted || (!v.music && !v.room && !v.effects);
  return (
    <details className="menu volume" ref={box}>
      <summary className="icon" aria-label="Sound" title="Sound">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path className="solid" d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" />{off ? <path d="m16 9.500 5 5m0-5-5 5" /> : <path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />}</svg>
      </summary>
      <div><Sliders /></div>
    </details>
  );
}

function Menu({ view }: { view: RoomView }) {
  const [dialog, setDialog] = useState<'help' | 'apple' | 'mascot' | null>(null);
  const box = useDrop(), items = useMenu(view, setDialog);
  return (
    <>
      <details className="menu" ref={box}>
        <summary>Menu</summary>
        <div>{items.map(([name, run]) => <button key={name} onClick={() => { box.current!.open = false; run(); }}>{name}</button>)}</div>
      </details>
      {dialog === 'mascot' && <MascotDialog view={view} onClose={() => setDialog(null)} />}
      {dialog === 'help' && <HowToPlay game={view.settings.game} onClose={() => setDialog(null)} />}
      {dialog === 'apple' && <AppleInstall onClose={() => setDialog(null)} />}
    </>
  );
}
