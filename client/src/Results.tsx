import { useState, type ReactNode } from 'react';
import { worth } from '../../shared/cards.ts';
import type { FinalResult, RoomView, RoundResult } from '../../shared/types.ts';
import { Board, Face } from './Board.tsx';
import { AllPhotos, GamePicture, NewPhoto } from './Photos.tsx';
import { Dock, Line } from './Phone.tsx';
import { NextPlace, PlaceDialog, placeOf } from './Places.tsx';
import { Chit, Dialog, points } from './bits.tsx';
import { CardPic } from './cardplay.tsx';
import { Categories, chosenDecks } from './Decks.tsx';
import { act } from './net.ts';
import { OneMore } from './OneMore.tsx';
import { useMade, usePrints } from './photo.ts';
import { Reactions, Treats } from './Treats.tsx';
import { usePhone } from './ui.ts';

const faceOf = (view: RoomView, id: string) => { const p = view.players.find((x) => x.id === id); return { id: p?.mascot ?? 'ghost', wear: p?.wear }; };

export function RoundEnd({ view, result }: { view: RoomView; result: RoundResult }) {
  const host = view.meId === view.hostId;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name;
  const [choosing, setChoosing] = useState<'words' | 'place' | null>(null), cards = result.game === 'cards', many = !cards && view.settings.mode === 'multi', kind = many ? 'categories' : 'category';
  if (usePhone()) return <PhoneRound view={view} result={result} />;
  return (
    <main className="split results">
      <div className="window" />
      <div className="sheet">
      <h1>{result.winnerId === view.meId ? 'You' : result.winnerName} {DID[result.game]}</h1>
      {cards ? <LastCard result={result} /> : <div className="fan">{result.cards.map((w, i) => <Chit key={i} word={w} seed={w + i} />)}</div>}
      <p className="lead">{cards ? toWinner(result) : <>{many ? `${result.setName}, ` : ''}after {result.passes} {result.passes === 1 ? 'pass' : 'passes'}</>}</p>
      <div>
        <Times view={view} result={result} />
      </div>
      <NewPhoto round={view.round} />
      <Board view={view} inline />
      <Treats view={view} named />
      <Reactions />
      <footer className={`startbar${result.isLast ? '' : ' upnext'}`}>
        {result.isLast ? <p className="lastnote">{host ? 'That was the last round. Next: who won, and all your photos in one picture.' : `${hostName} can show who won, or add one more round.`}</p> : <div className={`next${many ? ' many' : ''}`}>
          {!cards && <p>{many ? 'Next categories: ' : <small>Next category</small>}<b>{chosenDecks(view).map((d) => d.name).join(', ') || 'none chosen'}</b></p>}
          <NextPlace view={view} onChange={() => setChoosing('place')} />
        </div>}
        {host ? <>
          {view.startProblem && !result.isLast && <>
            <p>{view.startProblem}</p>
            <button onClick={() => act('addBot')}>Add a bot</button>
          </>}
          {result.isLast && <OneMore />}
          {!result.isLast && !cards && <><button onClick={() => act('surprise')}>Surprise me</button><button onClick={() => setChoosing('words')}>Choose</button></>}
          <button className="main" disabled={!!view.startProblem && !result.isLast} onClick={() => act('next')}>{result.isLast ? 'See who won' : 'Next round'}</button>
        </> : !result.isLast && <p>Waiting for {hostName} to start the next round</p>}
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

const DID = { chits: 'called bingo', cards: 'played the last card' };
/** What the winner of a round of Last Card gets: everything the others are still holding. */
const toWinner = ({ rows }: RoundResult) => `${rows[0].points} points from the others’ cards`;
const LastCard = ({ result }: { result: RoundResult }) => <div className="fan lastcard">{result.lastCard && <CardPic card={result.lastCard} />}</div>;

function Times({ view, result }: { view: RoomView; result: RoundResult }) {
  if (result.game === 'cards') return (
    <table className="lefts">
      <thead><tr><th>Player</th><th>Still had</th><th>Total</th></tr></thead>
      <tbody>
        {result.rows.map((r) => {
          const left = r.left ?? [], sum = left.reduce((a, c) => a + worth(c), 0);
          return (
            <tr key={r.playerId} className={r.playerId === view.meId ? 'me' : ''}>
              <th scope="row"><Face {...faceOf(view, r.playerId)} />{r.name}</th>
              <td>{r.playerId === result.winnerId ? <>+{r.points}</> : <span className="left" title={`${sum} points`}>{left.slice(0, 9).map((c) => <CardPic key={c.id} card={c} />)}<small>{left.length > 9 ? `and ${left.length - 9} more, ` : ''}{sum}</small></span>}</td>
              <td><b>{points(r.score)}</b></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  return (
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
  );
}
function Awards({ final }: { final: FinalResult }) {
  return (
    <ul className="awards">
      {final.awards.map((a) => <li key={a.title}><strong>{a.title}</strong><span>{a.name}</span><small>{a.detail}</small></li>)}
    </ul>
  );
}

export function Final({ view, final }: { view: RoomView; final: FinalResult }) {
  const host = view.meId === view.hostId;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name;
  const winners = final.standings.filter((s) => s.place === 1);
  const title = final.roundsPlayed === 0 ? 'Game ended before a round finished'
    : winners.length === 1 ? (winners[0].playerId === view.meId ? 'You win!' : `${winners[0].name} wins!`)
    : `It’s a tie: ${winners.map((w) => w.name).join(' and ')}`;
  if (usePhone()) return <PhoneFinal view={view} final={final} title={title} />;
  return (
    <main className="split results">
      <div className="window" />
      <div className="sheet">
      <h1>{title}</h1>
      <p className="lead">After {final.roundsPlayed} {final.roundsPlayed === 1 ? 'round' : 'rounds'}</p>
      {view.photos.length > 0 && <GamePicture game={final.game} />}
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
        <Awards final={final} />
      )}
      {view.photos.length > 0 && <AllPhotos title="Photos of every round" />}
      <Treats view={view} named />
      <Reactions />
      <footer className="startbar">
        {host ? <>
          {view.startProblem && <p>{view.startProblem}</p>}
          <button onClick={() => act('toLobby')}>Change settings</button>
          {final.roundsPlayed > 0 && <OneMore />}
          <button className="main" disabled={!!view.startProblem} onClick={() => act('start')}>Play again</button>
        </> : <p>Waiting for {hostName} to start another game</p>}
      </footer>
      </div>
    </main>
  );
}

// ---- on a phone ----

/** A name with what it got, as many as fit. Mine is always there. */
function Scores({ view, list, spare }: { view: RoomView; list: { id: string; name: string; score: number; gained?: number; left?: number; place?: number }[]; spare: number }) {
  const fit = Math.max(innerHeight < 500 ? 3 : 4, Math.floor(spare / 36)), mine = list.findIndex((r) => r.id === view.meId);
  const shown = list.length <= fit ? list : mine < fit ? list.slice(0, fit) : [...list.slice(0, fit - 1), list[mine]];
  return (
    <ol className="scores">
      {shown.map((r) => (
        <li key={r.id} className={r.id === view.meId ? 'me' : ''}>
          {r.place !== undefined && <i>{r.place}</i>}
          <Face {...faceOf(view, r.id)} size={36} /><b>{r.id === view.meId ? 'You' : r.name}</b>
          {r.left ? <small>{r.left} {r.left === 1 ? 'card' : 'cards'}</small> : r.gained !== undefined && <small>{r.gained < 0 ? points(r.gained) : `+${r.gained}`}</small>}
          <strong>{points(r.score)}</strong>
        </li>
      ))}
    </ol>
  );
}
/** The way to everything else about a round or a game, with its newest photo as the picture. */
function More({ children, onClick }: { children: string; onClick: () => void }) {
  const print = usePrints().at(-1);
  return <button className="more" onClick={onClick}>{print && <img src={print.url} alt="" key={print.key} />}<span>{children}</span></button>;
}
/** The whole game in one picture, a tap away from being seen and saved. */
function Whole({ onClick }: { onClick: () => void }) {
  const made = useMade(), print = usePrints().at(-1), src = made && made !== 'failed' ? made.url : print?.url;
  return <button className="whole" onClick={onClick}>{src && <img src={src} alt="" key={src} />}<span><b>All your photos in one picture</b><small>{made ? 'Save it, see the awards' : 'Putting it together…'}</small></span></button>;
}
const Sheet = ({ children }: { children: ReactNode }) => <><div className="window" /><div className="sheet">{children}</div></>;
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

/** Who won and what everyone has, straight away. The rest is one tap further. */
function PhoneRound({ view, result }: { view: RoomView; result: RoundResult }) {
  const host = view.meId === view.hostId, cards = result.game === 'cards', many = !cards && view.settings.mode === 'multi', { isLast } = result;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name;
  const [open, setOpen] = useState<'all' | 'next' | 'words' | 'place' | null>(null), shut = () => setOpen(null);
  const list = result.rows.map((r) => ({ id: r.playerId, name: r.name, score: r.score, gained: r.points - r.penalty, left: r.left?.length })).sort((a, b) => b.score - a.score);
  const place = placeOf(view.settings.room), next = chosenDecks(view).map((d) => d.name), words = next.join(', ') || 'none chosen';
  const problem = !isLast && view.startProblem;
  return (
    <main className="split results">
      <Sheet>
        <h1>{result.winnerId === view.meId ? 'You' : result.winnerName.replaceAll(' ', '\u00a0')} {DID[result.game]}</h1>
        {cards ? <p className="with">{toWinner(result)}</p> : <p className="with">with {COUNT[result.cards.length]} {many && 'from '}<b>{many ? result.setName : result.cards[0]}</b></p>}
        <Scores view={view} list={list} spare={innerHeight - 484} />
        <More onClick={() => setOpen('all')}>{cards ? 'Everyone’s cards and the photo' : list.length > 4 ? 'Everyone’s points and the photo' : 'Tap times and the photo'}</More>
        {!isLast && <div className="upnext"><p><small>Next round{!cards && `, at ${place.name}`}</small><b>{cards ? place.name : many && next.length > 2 ? `${next.length} categories` : words}</b></p>{host && <button className="link" onClick={() => setOpen(cards ? 'place' : 'next')}>Change</button>}</div>}
        {isLast && host && <div className="upnext"><p><small>Last round</small><b>Not done yet?</b></p><OneMore className="add" /></div>}
        {host && problem && <p className="note">{problem} <button className="link" onClick={() => act('addBot')}>Add a bot</button></p>}
        <Dock view={view}>{host
          ? <button className="main" disabled={!!problem} onClick={() => act('next')}>{isLast ? 'See who won' : 'Next round'}</button>
          : <p>Waiting for {hostName} to {isLast ? 'show who won' : 'start the next round'}</p>}</Dock>
      </Sheet>
      {open === 'all' && (
        <Dialog title={`Round ${view.round}`} onClose={shut}>
          {cards ? <LastCard result={result} /> : <div className="fan">{result.cards.map((w, i) => <Chit key={i} word={w} seed={w + i} />)}</div>}
          <p className="after">{cards ? `after ${result.passes} turns` : <>{many ? `${result.setName}, ` : ''}after {result.passes} {result.passes === 1 ? 'pass' : 'passes'}</>}</p>
          <Times view={view} result={result} />
          <NewPhoto round={view.round} onVisit={shut} />
        </Dialog>
      )}
      {open === 'next' && (
        <Dialog title="Next round" onClose={shut}>
          <div className="setup">
            <Line icon="Aa" label={many ? 'Categories' : 'Category'} value={words} onClick={() => setOpen('words')} />
            <Line icon={<img src={`/rooms/${place.id}.webp`} alt="" width="480" height="300" />} label="Place" value={place.name} onClick={() => setOpen('place')} />
          </div>
          <button className="main" onClick={async () => { shut(); if (await act('surprise')) void act('surprise', { what: 'place' }); }}>Surprise me with both</button>
        </Dialog>
      )}
      {open === 'words' && <Dialog title={many ? 'Next categories' : 'Next category'} onClose={shut}><Categories view={view} /></Dialog>}
      {open === 'place' && <PlaceDialog view={view} onClose={shut} />}
    </main>
  );
}

function PhoneFinal({ view, final, title }: { view: RoomView; final: FinalResult; title: string }) {
  const host = view.meId === view.hostId, hostName = view.players.find((p) => p.id === view.hostId)?.name, played = final.roundsPlayed > 0;
  const [open, setOpen] = useState(false);
  return (
    <main className="split results">
      <Sheet>
        <h1>{title}</h1>
        <p className="with">after {final.roundsPlayed} {final.roundsPlayed === 1 ? 'round' : 'rounds'}</p>
        <Scores view={view} list={final.standings.map((s) => ({ id: s.playerId, name: s.name, score: s.score, place: s.place }))} spare={innerHeight - 470} />
        {played && <Whole onClick={() => setOpen(true)} />}
        {host && view.startProblem && <p className="note">{view.startProblem}</p>}
        <Dock view={view}>{host ? <button className="main" disabled={!!view.startProblem} onClick={() => act('start')}>Play again</button> : <p>Waiting for {hostName} to start another game</p>}</Dock>
        {host && <div className="links">{played && <OneMore className="link" />}<button className="link" onClick={() => act('toLobby')}>Change settings</button></div>}
      </Sheet>
      {open && (
        <Dialog title="This game" onClose={() => setOpen(false)}>
          {view.photos.length > 0 && <GamePicture game={final.game} />}
          {final.awards.length > 0 && <Awards final={final} />}
          {final.standings.length > 5 && <Board view={view} inline />}
          {view.photos.length > 0 && <AllPhotos title="Photos of every round" />}
        </Dialog>
      )}
    </main>
  );
}
