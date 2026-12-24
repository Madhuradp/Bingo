import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ROOMS, type RoomId } from '../../shared/types.ts';
import { AppleInstall, HowToPlay, isFree } from './bits.tsx';
import { savedWear } from './Festive.tsx';
import { Home } from './Home.tsx';
import { Lobby } from './Lobby.tsx';
import { MascotDialog, savedMascot } from './MascotPicker.tsx';
import { PauseButton } from './Paused.tsx';
import { Album, Photographer, usePlace } from './Photos.tsx';
import { placeOf } from './Places.tsx';
import { Final, RoundEnd } from './Results.tsx';
import { RoomScene, type Look } from './RoomScene.tsx';
import { Table } from './Table.tsx';
import { act, leave, local, saved, toast as say, useStore } from './net.ts';
import { useCamera, usePrints } from './photo.ts';
import { ambience, mood, setVolume, sound, useVolume } from './sound.ts';
import { install, isApple, setSimple, stayAwake, useUi } from './ui.ts';

export function App() {
  const { view, online, toast } = useStore();
  const { simple } = useUi();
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
    <div className={`app room-${room}${simple ? ' simple' : ''}`}>
      {!simple && <RoomScene view={view} room={room} preview={look} />}
      <Photographer view={view} room={room} />
      {view && <TopBar />}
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
  const running = view.phase !== 'lobby' && view.phase !== 'gameEnd';
  return (
    <header className="bar">
      <strong>{running ? `Round ${view.round}${view.settings.endBy === 'rounds' ? ` of ${view.settings.rounds}` : ''}` : placeOf(view.settings.room).name}</strong>
      <span>{running && view.settings.endBy === 'points' ? `First to ${view.settings.targetScore}` : <><i>Room </i>{view.code}</>}</span>
      <PauseButton />
      <PhotosButton />
      <SoundPanel />
      <Menu canEnd={running && view.hostId === view.meId} />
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
      {open && <Album onClose={() => setOpen(false)} />}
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
      <div>
        {([['music', 'Music'], ['room', 'Sounds of the place'], ['effects', 'Game sounds']] as const).map(([k, name]) => (
          <label key={k}><span>{name}<small>{v.muted ? 'off' : `${Math.round(v[k] * 100)}%`}</small></span>
            <input type="range" min="0" max="100" value={Math.round(v[k] * 100)} style={{ '--at': `${v[k] * 100}%` } as CSSProperties}
              onChange={(e) => setVolume({ [k]: Number(e.target.value) / 100, muted: false })} onPointerUp={k === 'effects' ? sound.turn : undefined} />
          </label>
        ))}
        <button onClick={() => setVolume({ muted: !v.muted })}>{v.muted ? 'Turn sound on' : 'Mute everything'}</button>
      </div>
    </details>
  );
}

function Menu({ canEnd }: { canEnd: boolean }) {
  const { simple, canInstall, installed } = useUi();
  const view = useStore().view!;
  const [dialog, setDialog] = useState<'help' | 'apple' | 'mascot' | null>(null);
  const box = useDrop();
  const pick = (fn: () => void) => () => { box.current!.open = false; fn(); };
  return (
    <>
      <details className="menu" ref={box}>
        <summary>Menu</summary>
        <div>
          <button onClick={pick(() => setDialog('mascot'))}>Mascot and festive caps</button>
          {document.fullscreenEnabled && !installed && <button onClick={pick(() => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()); })}>Full screen on or off</button>}
          <button onClick={pick(() => setSimple(!simple))}>{simple ? 'Show the 3D room' : 'Use the simple view'}</button>
          <button onClick={pick(() => setDialog('help'))}>How to play</button>
          {canInstall && <button onClick={pick(install)}>Install the app</button>}
          {!canInstall && isApple && !installed && <button onClick={pick(() => setDialog('apple'))}>Install the app</button>}
          {canEnd && <button onClick={pick(() => { if (confirm('End the game now and show the final scores?')) void act('end'); })}>End game</button>}
          <button onClick={pick(() => { if (confirm('Leave this room?')) void leave(); })}>Leave room</button>
        </div>
      </details>
      {dialog === 'mascot' && <MascotDialog view={view} onClose={() => setDialog(null)} />}
      {dialog === 'help' && <HowToPlay onClose={() => setDialog(null)} />}
      {dialog === 'apple' && <AppleInstall onClose={() => setDialog(null)} />}
    </>
  );
}
