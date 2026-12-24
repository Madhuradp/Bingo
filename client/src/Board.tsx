import type { CSSProperties } from 'react';
import type { RoomView } from '../../shared/types.ts';
import { ACROSS, portrait } from '../../shared/mascots.ts';
import { points } from './bits.tsx';

export function Face({ id, wear = '', size = 34 }: { id: string; wear?: string; size?: number }) {
  const { src, x, y, rows } = portrait(id, wear);
  return <span className="face" aria-hidden="true" style={{ '--size': `${size}px`, backgroundImage: `url(${src})`, backgroundSize: `${ACROSS * 100}% ${rows * 100}%`, backgroundPosition: `${(x / (ACROSS - 1)) * 100}% ${rows > 1 ? (y / (rows - 1)) * 100 : 0}%` } as CSSProperties} />;
}

/** Who is ahead. A panel beside the room on wide screens, a strip along the top on phones. */
export function Board({ view, inline = false }: { view: RoomView; inline?: boolean }) {
  const list = [...view.players].sort((a, b) => b.score - a.score || a.seat - b.seat);
  const started = list.some((p) => p.score !== 0);
  return (
    <aside className={`board${inline ? ' inline' : ''}`} aria-label="Leaderboard">
      <h2>Leaderboard</h2>
      <ol>
        {list.map((p) => {
          const place = 1 + list.filter((x) => x.score > p.score).length;
          return (
            <li key={p.id} className={`${p.id === view.meId ? 'me' : ''}${view.turn?.playerId === p.id ? ' active' : ''}${started && place === 1 ? ' first' : ''}`}>
              {started && <span className="place">{place}</span>}
              <Face id={p.mascot} wear={p.wear} />
              <span className="who">{p.id === view.meId ? 'You' : p.name}</span>
              {p.gained !== null && view.round > 0 && <small>{p.gained >= 0 ? `+${p.gained}` : points(p.gained)}</small>}
              <b>{points(p.score)}</b>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
