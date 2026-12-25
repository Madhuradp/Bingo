import type { RoomView } from '../../shared/types.ts';
import { act } from './net.ts';

/** While the last round is running, the host can add another. For a game that is played for points nobody knows yet which round that is. */
export const canAdd = (view: RoomView) => view.hostId === view.meId && ['pick', 'open', 'play', 'bingo'].includes(view.phase) && view.rounds !== null && view.round >= view.rounds;

/** The points and the photos stay, and after this round the game goes on. */
export function OneMore({ className, short = false }: { className?: string; short?: boolean }) {
  return (
    <button className={className} aria-label="One more round" onClick={() => act('more')}>
      {className?.includes('again') && !short && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.500v13M5.500 12h13" /></svg>}<span>{short ? '+1 round' : 'One more round'}</span>
    </button>
  );
}
