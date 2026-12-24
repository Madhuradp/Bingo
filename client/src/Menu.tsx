import type { CSSProperties } from 'react';
import type { RoomView } from '../../shared/types.ts';
import { act, leave } from './net.ts';
import { setVolume, sound, useVolume } from './sound.ts';
import { install, isApple, setSimple, useUi } from './ui.ts';

/** How loud each kind of sound is. */
export function Sliders() {
  const v = useVolume();
  return <>
    {([['music', 'Music'], ['room', 'Sounds of the place'], ['effects', 'Game sounds']] as const).map(([k, name]) => (
      <label key={k}><span>{name}<small>{v.muted ? 'off' : `${Math.round(v[k] * 100)}%`}</small></span>
        <input type="range" min="0" max="100" value={Math.round(v[k] * 100)} style={{ '--at': `${v[k] * 100}%` } as CSSProperties}
          onChange={(e) => setVolume({ [k]: Number(e.target.value) / 100, muted: false })} onPointerUp={k === 'effects' ? sound.turn : undefined} />
      </label>
    ))}
    <button onClick={() => setVolume({ muted: !v.muted })}>{v.muted ? 'Turn sound on' : 'Mute everything'}</button>
  </>;
}

/** What the menu offers: a name, what it does, and whether that opens another page. */
export function useMenu(view: RoomView, open: (page: 'mascot' | 'help' | 'apple') => void): [string, () => void, boolean?][] {
  const { simple, canInstall, installed } = useUi();
  const canEnd = view.phase !== 'lobby' && view.phase !== 'gameEnd' && view.hostId === view.meId;
  return [
    ['Mascot and festive caps', () => open('mascot'), true],
    ...(document.fullscreenEnabled && !installed ? [['Full screen on or off', () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()); }] as [string, () => void]] : []),
    [simple ? 'Show the 3D room' : 'Use the simple view', () => setSimple(!simple)],
    ['How to play', () => open('help'), true],
    ...(canInstall ? [['Install the app', install] as [string, () => void]] : isApple && !installed ? [['Install the app', () => open('apple'), true] as [string, () => void, boolean]] : []),
    ...(canEnd ? [['End game', () => { if (confirm('End the game now and show the final scores?')) void act('end'); }] as [string, () => void]] : []),
    ['Leave room', () => { if (confirm('Leave this room?')) void leave(); }],
  ];
}
