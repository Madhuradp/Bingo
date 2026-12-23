import type { RoomView } from '../../shared/types.ts';
import { mascotPicture } from '../../shared/mascots.ts';
import { points } from './bits.tsx';

export const Face = ({ id, size = 34 }: { id: string; size?: number }) => <img className="face" src={mascotPicture(id)} alt="" width={size} height={size} draggable={false} />;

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
              <Face id={p.mascot} />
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
