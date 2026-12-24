import { useEffect, useState } from 'react';
import type { RoomView } from '../../shared/types.ts';
import { Face } from './Board.tsx';
import { act, useStore } from './net.ts';
import { sound } from './sound.ts';

const Pause = () => <svg viewBox="0 0 24 24" aria-hidden="true"><rect className="solid" x="6" y="5" width="4" height="14" rx="1" /><rect className="solid" x="14" y="5" width="4" height="14" rx="1" /></svg>;
const Play = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path className="solid" d="M8 5.500v13l10.500-6.500z" /></svg>;

/** In the top bar, for the host, whenever a round is running. */
export function PauseButton() {
  const view = useStore().view!;
  if (view.hostId !== view.meId || !['pick', 'open', 'play', 'bingo'].includes(view.phase)) return null;
  const stopped = view.pause?.msLeft === null, racing = view.phase === 'bingo';
  return (
    <button className="icon pause" disabled={racing} title={racing ? 'You can pause after this round' : undefined} onClick={() => act(stopped ? 'resume' : 'pause')}>
      {stopped ? <Play /> : <Pause />}<span>{stopped ? 'Resume' : 'Pause'}</span>
    </button>
  );
}

/** Laid over the table while the game is stopped. The room behind it can still be looked around. */
export function Paused({ view }: { view: RoomView }) {
  if (!view.pause) return null;
  if (view.pause.msLeft !== null) return <div className="paused"><GetReady msLeft={view.pause.msLeft} /></div>;
  const host = view.hostId === view.meId, name = view.players.find((p) => p.id === view.hostId)?.name;
  const away = view.players.filter((p) => !p.isBot && !p.connected && !p.left);
  return (
    <div className="paused">
      <section className="page" role="status">
        <h2>Game paused</h2>
        <p>{host ? 'All the timers have stopped. Carry on when everyone is back.' : `All the timers have stopped. ${name} will carry on when everyone is back.`}</p>
        {away.length > 0 && <ul aria-label="Away">{away.map((p) => <li key={p.id}><Face id={p.mascot} wear={p.wear} />{p.name} is away</li>)}</ul>}
        {host && <button className="main" onClick={() => act('resume')}>Resume game</button>}
      </section>
    </div>
  );
}

/** 3, 2, 1, so nobody is caught looking away. */
function GetReady({ msLeft }: { msLeft: number }) {
  const [end] = useState(() => performance.now() + msLeft);
  const [n, setN] = useState(Math.max(1, Math.ceil(msLeft / 1000)));
  useEffect(() => { const t = setInterval(() => setN(Math.max(1, Math.ceil((end - performance.now()) / 1000))), 80); return () => clearInterval(t); }, [end]);
  useEffect(() => sound.count(n === 1), [n]);
  return <div className="ready" role="status"><b key={n}>{n}</b><span>Get ready!</span></div>;
}
