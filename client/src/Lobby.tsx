import { useState, type CSSProperties } from 'react';
import { LIMITS, ending, minPlayers, type RoomView, type Settings } from '../../shared/types.ts';
import { Dialog } from './bits.tsx';
import { Face } from './Board.tsx';
import { Categories, chosenDecks } from './Decks.tsx';
import { Wardrobe, wear } from './Festive.tsx';
import { CardRulesForm, GamePick } from './GamePick.tsx';
import { Invite, InviteButton } from './Invite.tsx';
import { MascotDialog } from './MascotPicker.tsx';
import { Line } from './Phone.tsx';
import { PlaceDialog, Places, placeOf } from './Places.tsx';
import { Choice, Row, Stepper, Toggle } from './controls.tsx';
import { act } from './net.ts';
import { usePhone, useUi } from './ui.ts';

const change = (patch: Partial<Settings>) => act('settings', patch);

export function Lobby({ view }: { view: RoomView }) {
  const host = view.meId === view.hostId;
  const s = view.settings;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name;
  const [choosing, setChoosing] = useState(false);
  const me = view.players.find((p) => p.id === view.meId);
  const n = view.players.length;
  if (usePhone()) return <PhoneLobby view={view} />;

  return (
    <main className="split lobby">
      <div className="window" />
      <div className="sheet">
      <Invite view={view} />

      <section>
        <h2>What are we playing?</h2>
        <GamePick view={view} />
      </section>

      <section>
        <h2>Players <small>{n} of {LIMITS.maxPlayers}</small></h2>
        <People view={view} />
        <button className="link change" onClick={() => setChoosing(true)}>Change your mascot</button>
        {me && <Wardrobe value={me.wear} onWear={wear} />}
      </section>

      <section>
        <h2>Where you’re sitting</h2>
        <p className="words">Drag the scene to look around. Tap an empty chair to move there.</p>
        <Places view={view} />
      </section>

      <section className="settings">
        <h2>Game settings</h2>
        {!host && <p>{hostName} is the host and can change these.</p>}

        {s.game === 'cards' ? <CardRulesForm view={view} /> : <>
          <Modes view={view} />

          <h3>{s.mode === 'single' ? 'Category' : 'Categories'}</h3>
          <Categories view={view} />

          <Rules view={view} />
        </>}
      </section>

      <footer className="startbar">
        {host
          ? <>
              {view.startProblem && <p>{view.startProblem}</p>}
              <button className="main" disabled={!!view.startProblem} onClick={() => act('start')}>Start game</button>
            </>
          : <p>Waiting for {hostName} to start the game</p>}
      </footer>
      </div>

      {choosing && <MascotDialog view={view} onClose={() => setChoosing(false)} />}
    </main>
  );
}

function People({ view }: { view: RoomView }) {
  const host = view.meId === view.hostId;
  return (
    <ul className="people">
      {view.players.map((p) => (
        <li key={p.id} className={p.connected ? '' : 'away'}>
          <Face id={p.mascot} wear={p.wear} size={40} />
          {p.name}
          {p.id === view.meId && <small>you</small>}
          {p.id === view.hostId && <small>host</small>}
          {p.isBot && <small>bot</small>}
          {!p.connected && <small>away</small>}
          {host && p.id !== view.meId && <button className="x" aria-label={`Remove ${p.name}`} onClick={() => act('remove', { id: p.id })}>×</button>}
        </li>
      ))}
      {host && view.players.length < LIMITS.maxPlayers && <li className="add"><button onClick={() => act('addBot')}>Add a bot</button></li>}
    </ul>
  );
}

function Modes({ view }: { view: RoomView }) {
  const s = view.settings, host = view.meId === view.hostId;
  return (
    <div className="modes" role="group" aria-label="Type of game">
      <ModeCard on={s.mode === 'single'} host={host} onClick={() => change({ mode: 'single' })}
        title="One category" text="Collect the same word." sample={['Mango', 'Mango', 'Mango', 'Mango']} />
      <ModeCard on={s.mode === 'multi'} host={host} onClick={() => change({ mode: 'multi' })}
        title="Many categories" text="Collect words that belong together." sample={['Rose', 'Lily', 'Tulip', 'Daisy']} />
    </div>
  );
}

/** Everything about how a game goes, except what it's about. */
function Rules({ view }: { view: RoomView }) {
  const s = view.settings, host = view.meId === view.hostId;
  return <>
    <Row label="Chits for each player" value={s.cardsEach}>
      {host && <Stepper label="Chits for each player" value={s.cardsEach} min={LIMITS.minCards} max={LIMITS.maxCards} onChange={(cardsEach) => change({ cardsEach })} />}
    </Row>
    <Row label="Time to look at your chits" hint="Before the first pass, so everyone can read and arrange them." value={`${s.lookSeconds} seconds`}>
      {host && <Choice label="Time to look at your chits" value={s.lookSeconds} options={[[6, '6s'], [10, '10s'], [15, '15s'], [20, '20s']]} onChange={(lookSeconds) => change({ lookSeconds })} />}
    </Row>
    <Row label="Time for each pass" value={`${s.turnSeconds} seconds`}>
      {host && <Choice label="Time for each pass" value={s.turnSeconds} options={[[3, '3s'], [5, '5s'], [8, '8s'], [12, '12s']]} onChange={(turnSeconds) => change({ turnSeconds })} />}
    </Row>
    <Row label="Game ends after" value={s.endBy === 'rounds' ? `${s.rounds} ${s.rounds === 1 ? 'round' : 'rounds'}` : `someone gets ${s.targetScore} points`}>
      {host && <>
        <Choice label="Game ends by" value={s.endBy} options={[['rounds', 'Rounds'], ['points', 'Points']]} onChange={(endBy) => change({ endBy })} />
        {s.endBy === 'rounds'
          ? <Stepper label="Rounds" value={s.rounds} min={1} max={30} onChange={(rounds) => change({ rounds })} />
          : <Stepper label="Points" value={s.targetScore} min={500} max={10000} step={500} onChange={(targetScore) => change({ targetScore })} />}
      </>}
    </Row>
    <Row label="Silent bingo" hint="No alarm when someone gets a set. Only a small hand appears by their name, so keep looking up." value={s.silent ? 'On' : 'Off'}>
      {host && <Toggle label="Silent bingo" on={s.silent} onChange={(silent) => change({ silent })} />}
    </Row>
    {s.mode === 'multi' && (
      <Row label="Show category on chits" hint="Easier. Helpful when a word could fit two categories." value={s.showCategory ? 'On' : 'Off'}>
        {host && <Toggle label="Show category on chits" on={s.showCategory} onChange={(showCategory) => change({ showCategory })} />}
      </Row>
    )}
  </>;
}

function ModeCard({ on, host, onClick, title, text, sample }: { on: boolean; host: boolean; onClick: () => void; title: string; text: string; sample: string[] }) {
  if (!host && !on) return null;
  return (
    <button className="mode" aria-pressed={on} disabled={!host} onClick={onClick}>
      <strong>{title}</strong>
      <span>{text}</span>
      <span className="sample">{sample.map((w, i) => <i key={i}>{w}</i>)}</span>
    </button>
  );
}

/** The lobby on one phone screen: who's here, what we'll play, and Start. Each line opens a page of its own. */
function PhoneLobby({ view }: { view: RoomView }) {
  const { settings: s, players, startProblem } = view, host = view.meId === view.hostId, least = minPlayers(s.game), few = players.length < least, { simple } = useUi(), cards = s.game === 'cards', end = ending(s);
  const [open, setOpen] = useState<'people' | 'mascot' | 'place' | 'words' | 'rules' | null>(null), shut = () => setOpen(null);
  const hostName = players.find((p) => p.id === view.hostId)?.name, only = !host && <p className="words">{hostName} is the host and can change these.</p>;
  const words = chosenDecks(view).map((d) => d.name).join(', ') || 'None chosen yet';
  const place = placeOf(s.room);
  return (
    <main className="split lobby">
      <div className="window" />
      <div className="sheet">
        <button className="faces" aria-label={`Players, ${players.length} of ${LIMITS.maxPlayers}`} onClick={() => setOpen('people')} style={{ '--n': players.length } as CSSProperties}>
          {players.map((p) => <span key={p.id} className={p.connected ? '' : 'away'}><Face id={p.mascot} wear={p.wear} size={48} /></span>)}
          {players.length < LIMITS.maxPlayers && <i className="more">+</i>}
        </button>
        <GamePick view={view} short />
        <div className="setup">
          <Line icon={<img src={`/rooms/${place.id}.webp`} alt="" width="480" height="300" />} label="Place" value={place.name + (s.freshPlaces ? ', new one every round' : '')} onClick={host ? () => setOpen('place') : undefined} />
          {!cards && <Line icon="Aa" label={s.mode === 'single' ? 'Words from one category' : 'Words from many categories'} value={words + (s.freshDecks ? ', new every round' : '')} onClick={() => setOpen('words')} />}
          <Line icon={end.endBy === 'rounds' ? end.rounds : <Flag />} label="Rules" value={`${end.endBy === 'rounds' ? `${end.rounds} ${end.rounds === 1 ? 'round' : 'rounds'}` : `First to ${end.targetScore}`}, ${cards ? `${s.cards.startCards} cards, ${s.cards.turnSeconds}s a turn` : `${s.cardsEach} chits, ${s.turnSeconds}s a pass`}`} onClick={() => setOpen('rules')} />
        </div>
        {host ? startProblem && <p className="note">{few ? `${least - players.length} more ${least - players.length === 1 ? 'player' : 'players'} needed` : startProblem}</p> : <p className="note">Waiting for {hostName} to start the game</p>}
        <div className="go">
          {host && few && <button onClick={() => act('addBot')}>Add a bot</button>}
          <InviteButton view={view} className={few || !host ? 'main' : ''}>{few || !host ? 'Invite friends' : 'Invite'}</InviteButton>
          {host && !few && <button className="main" disabled={!!startProblem} onClick={() => act('start')}>Start game</button>}
        </div>
      </div>
      {open === 'people' && (
        <Dialog title={`Players, ${players.length} of ${LIMITS.maxPlayers}`} onClose={shut}>
          <People view={view} />
          <InviteButton view={view} className="main">Invite friends</InviteButton>
          <button onClick={() => setOpen('mascot')}>Change your mascot or cap</button>
          {!simple && <p className="words">To sit somewhere else, tap the ring on an empty chair.</p>}
        </Dialog>
      )}
      {open === 'mascot' && <MascotDialog view={view} onClose={shut} />}
      {open === 'place' && <PlaceDialog view={view} onClose={shut} />}
      {open === 'words' && <Dialog title="Words" onClose={shut}>{only}<Modes view={view} /><Categories view={view} /></Dialog>}
      {open === 'rules' && <Dialog title="Rules" onClose={shut}>{only}{cards ? <CardRulesForm view={view} /> : <Rules view={view} />}</Dialog>}
    </main>
  );
}
const Flag = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4h11l-2.500 4 2.500 4H6" /></svg>;
