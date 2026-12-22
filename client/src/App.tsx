import { useEffect, useRef, useState } from 'react';
import { ROOMS, type RoomId } from '../../shared/types.ts';
import { AppleInstall, HowToPlay } from './bits.tsx';
import { Home } from './Home.tsx';
import { Lobby } from './Lobby.tsx';
import { Final, RoundEnd } from './Results.tsx';
import { RoomScene } from './RoomScene.tsx';
import { Table } from './Table.tsx';
import { act, leave, local, saved, useStore } from './net.ts';
import { ambience, sound } from './sound.ts';
import { install, isApple, setSimple, stayAwake, useUi } from './ui.ts';

export function App() {
  const { view, online, toast } = useStore();
  const { simple } = useUi();
  // Before you are in a room, show the last one you sat in, or the one you're invited to.
  const [door, setDoor] = useState<RoomId>(() => ROOMS.find((r) => r.id === saved.get(local, 'room'))?.id ?? 'cabin');
  const room = view?.settings.room ?? door;
  const inRoom = !!view;

  useEffect(() => { ambience(inRoom ? room : null); if (inRoom) saved.set(local, 'room', room); }, [inRoom, room]);
  useEffect(() => { void stayAwake(inRoom); }, [inRoom]);
  useEffect(() => { scrollTo(0, 0); }, [view?.phase]);

  return (
    <div className={`app room-${room}${simple ? ' simple' : ''}`}>
      {!simple && <RoomScene view={view} room={room} />}
      {view && <TopBar />}
      {!view ? <Home room={door} onRoom={setDoor} />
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
      <strong>{running ? `Round ${view.round}${view.settings.endBy === 'rounds' ? ` of ${view.settings.rounds}` : ''}` : ROOMS.find((r) => r.id === view.settings.room)?.name}</strong>
      <span>{running && view.settings.endBy === 'points' ? `First to ${view.settings.targetScore}` : `Room ${view.code}`}</span>
      <Menu canEnd={running && view.hostId === view.meId} />
    </header>
  );
}

function Menu({ canEnd }: { canEnd: boolean }) {
  const { simple, canInstall, installed } = useUi();
  const [soundOn, setSoundOn] = useState(sound.on);
  const [dialog, setDialog] = useState<'help' | 'apple' | null>(null);
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) box.current!.open = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') box.current!.open = false; };
    addEventListener('pointerdown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', esc); };
  }, []);
  const pick = (fn: () => void) => () => { box.current!.open = false; fn(); };
  return (
    <>
      <details className="menu" ref={box}>
        <summary>Menu</summary>
        <div>
          <button onClick={() => setSoundOn(sound.toggle())}>{soundOn ? 'Turn sound off' : 'Turn sound on'}</button>
          {document.fullscreenEnabled && !installed && <button onClick={pick(() => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()); })}>Full screen on or off</button>}
          <button onClick={pick(() => setSimple(!simple))}>{simple ? 'Show the 3D room' : 'Use the simple view'}</button>
          <button onClick={pick(() => setDialog('help'))}>How to play</button>
          {canInstall && <button onClick={pick(install)}>Install the app</button>}
          {!canInstall && isApple && !installed && <button onClick={pick(() => setDialog('apple'))}>Install the app</button>}
          {canEnd && <button onClick={pick(() => { if (confirm('End the game now and show the final scores?')) void act('end'); })}>End game</button>}
          <button onClick={pick(() => { if (confirm('Leave this room?')) void leave(); })}>Leave room</button>
        </div>
      </details>
      {dialog === 'help' && <HowToPlay onClose={() => setDialog(null)} />}
      {dialog === 'apple' && <AppleInstall onClose={() => setDialog(null)} />}
    </>
  );
}
