import { useState } from 'react';
import type { FinalResult, RoomView, RoundResult } from '../../shared/types.ts';
import { Board, Face } from './Board.tsx';
import { AllPhotos, GamePicture, NewPhoto } from './Photos.tsx';
import { NextPlace, PlaceDialog } from './Places.tsx';
import { Chit, Dialog, points } from './bits.tsx';
import { Categories, chosenDecks } from './Decks.tsx';
import { act } from './net.ts';
import { Reactions, Treats } from './Treats.tsx';

const faceOf = (view: RoomView, id: string) => { const p = view.players.find((x) => x.id === id); return { id: p?.mascot ?? 'ghost', wear: p?.wear }; };

export function RoundEnd({ view, result }: { view: RoomView; result: RoundResult }) {
  const host = view.meId === view.hostId;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name;
  const [choosing, setChoosing] = useState<'words' | 'place' | null>(null), many = view.settings.mode === 'multi', kind = many ? 'categories' : 'category';
  return (
    <main className="split results">
      <div className="window" />
      <div className="sheet">
      <h1>{result.winnerId === view.meId ? 'You' : result.winnerName} called bingo</h1>
      <div className="fan">{result.cards.map((w, i) => <Chit key={i} word={w} seed={w + i} />)}</div>
      <p className="lead">{many ? `${result.setName}, ` : ''}after {result.passes} {result.passes === 1 ? 'pass' : 'passes'}</p>
      <div>
        <table>
          <thead><tr><th>Player</th><th>Tapped in</th><th>Points</th><th>Total</th></tr></thead>
          <tbody>
            {result.rows.map((r) => (
              <tr key={r.playerId} className={r.playerId === view.meId ? 'me' : ''}>
                <th scope="row"><Face {...faceOf(view, r.playerId)} />{r.name}</th>
                <td>{r.playerId === result.winnerId ? 'Bingo' : r.timeMs === null ? 'Too late' : `${(r.timeMs / 1000).toFixed(2)}s`}</td>
                <td>+{r.points}{r.penalty > 0 && <small> −{r.penalty}</small>}</td>
                <td><b>{points(r.score)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <NewPhoto round={view.round} />
      <Board view={view} inline />
      <Treats view={view} named />
      <Reactions />
      <footer className={`startbar${result.isLast ? '' : ' upnext'}`}>
        {!result.isLast && <div className={`next${many ? ' many' : ''}`}>
          <p>{many ? 'Next categories: ' : <small>Next category</small>}<b>{chosenDecks(view).map((d) => d.name).join(', ') || 'none chosen'}</b></p>
          <NextPlace view={view} onChange={() => setChoosing('place')} />
        </div>}
        {host ? <>
          {view.startProblem && !result.isLast && <>
            <p>{view.startProblem}</p>
            <button onClick={() => act('addBot')}>Add a bot</button>
          </>}
          {!result.isLast && <><button onClick={() => act('surprise')}>Surprise me</button><button onClick={() => setChoosing('words')}>Choose</button></>}
          <button className="main" disabled={!!view.startProblem && !result.isLast} onClick={() => act('next')}>{result.isLast ? 'See who won' : 'Next round'}</button>
        </> : <p>Waiting for {hostName} to {result.isLast ? 'show who won' : 'start the next round'}</p>}
      </footer>
      </div>
      {choosing === 'words' && (
        <Dialog title={`Next ${kind}`} onClose={() => setChoosing(null)}>
          <Categories view={view} />
          <button className="main" onClick={() => setChoosing(null)}>Done</button>
        </Dialog>
      )}
      {choosing === 'place' && <PlaceDialog view={view} onClose={() => setChoosing(null)} />}
    </main>
  );
}

export function Final({ view, final }: { view: RoomView; final: FinalResult }) {
  const host = view.meId === view.hostId;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name;
  const winners = final.standings.filter((s) => s.place === 1);
  const title = final.roundsPlayed === 0 ? 'Game ended before a round finished'
    : winners.length === 1 ? (winners[0].playerId === view.meId ? 'You win!' : `${winners[0].name} wins!`)
    : `It’s a tie: ${winners.map((w) => w.name).join(' and ')}`;
  return (
    <main className="split results">
      <div className="window" />
      <div className="sheet">
      <h1>{title}</h1>
      <p className="lead">After {final.roundsPlayed} {final.roundsPlayed === 1 ? 'round' : 'rounds'}</p>
      <div>
        <table>
          <thead><tr><th>Place</th><th>Player</th><th>Points</th></tr></thead>
          <tbody>
            {final.standings.map((s) => (
              <tr key={s.playerId} className={s.playerId === view.meId ? 'me' : ''}>
                <td>{s.place}</td><th scope="row"><Face {...faceOf(view, s.playerId)} />{s.name}</th><td><b>{points(s.score)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {final.awards.length > 0 && final.roundsPlayed > 0 && (
        <ul className="awards">
          {final.awards.map((a) => <li key={a.title}><strong>{a.title}</strong><span>{a.name}</span><small>{a.detail}</small></li>)}
        </ul>
      )}
      {view.photos.length > 0 && <AllPhotos><GamePicture view={view} final={final} title={winners.length === 1 ? `${winners[0].name} wins!` : title} /></AllPhotos>}
      <Treats view={view} named />
      <Reactions />
      <footer className="startbar">
        {host ? <>
          {view.startProblem && <p>{view.startProblem}</p>}
          <button onClick={() => act('toLobby')}>Change settings</button>
          <button className="main" disabled={!!view.startProblem} onClick={() => act('start')}>Play again</button>
        </> : <p>Waiting for {hostName} to start another game</p>}
      </footer>
      </div>
    </main>
  );
}
