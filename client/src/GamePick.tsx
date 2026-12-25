import type { CardRules } from '../../shared/cards.ts';
import { GAME_NAMES, type Game, type RoomView } from '../../shared/types.ts';
import { CardPic } from './cardplay.tsx';
import { Choice, Row, Stepper, Toggle } from './controls.tsx';
import { act } from './net.ts';

const GAMES: { id: Game; about: string }[] = [
  { id: 'chits', about: 'Collect a set, call bingo, and don’t be the last to tap.' },
  { id: 'cards', about: 'Match colours and numbers, and be the first to play your last card.' },
];
const Picture = ({ game }: { game: Game }) => (
  <span className={`gamepic ${game}`} aria-hidden="true">
    {game === 'cards' ? <><CardPic card={{ colour: 'blue', kind: '7' }} /><CardPic card={{ colour: 'yellow', kind: 'reverse' }} /><CardPic card={{ colour: null, kind: 'wild4' }} /></> : ['Mango', 'Mango', 'Mango'].map((w, i) => <i key={i}>{w}</i>)}
  </span>
);
/** The two games you can play at this table. `short`: on a phone there is only room for the names. */
export function GamePick({ view, short = false }: { view: RoomView; short?: boolean }) {
  const host = view.meId === view.hostId, now = view.settings.game;
  return (
    <div className={`games${short ? ' short' : ''}`} role="group" aria-label="Which game">
      {GAMES.filter((g) => host || g.id === now).map((g) => (
        <button key={g.id} className="game" aria-pressed={g.id === now} disabled={!host} onClick={() => act('settings', { game: g.id })}>
          <Picture game={g.id} /><strong>{GAME_NAMES[g.id]}</strong>{!short && <span>{g.about}</span>}
        </button>
      ))}
    </div>
  );
}

/** How Last Card is played. By the book, unless the host turns on a house rule. */
export function CardRulesForm({ view }: { view: RoomView }) {
  const s = view.settings.cards, host = view.meId === view.hostId, change = (patch: Partial<CardRules>) => act('settings', { cards: { ...s, ...patch } });
  const house = (key: 'stack' | 'drawUntil' | 'jumpIn' | 'swap', label: string, hint: string) => (
    <Row label={label} hint={hint} value={s[key] ? 'On' : 'Off'}>{host && <Toggle label={label} on={s[key]} onChange={(on) => change({ [key]: on })} />}</Row>
  );
  return <>
    <Row label="Cards to start with" value={s.startCards}>
      {host && <Stepper label="Cards to start with" value={s.startCards} min={5} max={10} onChange={(startCards) => change({ startCards })} />}
    </Row>
    <Row label="Time for each turn" hint="Out of time? Then you draw a card." value={`${s.turnSeconds} seconds`}>
      {host && <Choice label="Time for each turn" value={s.turnSeconds} options={[[10, '10s'], [15, '15s'], [20, '20s'], [30, '30s']]} onChange={(turnSeconds) => change({ turnSeconds })} />}
    </Row>
    <Row label="Game ends after" value={s.endBy === 'rounds' ? `${s.rounds} ${s.rounds === 1 ? 'round' : 'rounds'}` : `someone gets ${s.targetScore} points`}>
      {host && <>
        <Choice label="Game ends by" value={s.endBy} options={[['rounds', 'Rounds'], ['points', 'Points']]} onChange={(endBy) => change({ endBy })} />
        {s.endBy === 'rounds'
          ? <Stepper label="Rounds" value={s.rounds} min={1} max={30} onChange={(rounds) => change({ rounds })} />
          : <Stepper label="Points" value={s.targetScore} min={100} max={2000} step={100} onChange={(targetScore) => change({ targetScore })} />}
      </>}
    </Row>
    <h3>House rules</h3>
    <p className="words">With all of these off, you play by the book.</p>
    {house('stack', 'Pass on +2 and +4', 'Answer a +2 with a +2, or either with a +4. The cards add up for the next player.')}
    {house('drawUntil', 'Draw until it fits', 'Nothing to play? Keep drawing until you get a card that fits.')}
    {house('jumpIn', 'Jump in', 'Got exactly the card that was just played? Put it down, even if it isn’t your turn.')}
    {house('swap', 'Swapping 7s and 0s', 'A 7 lets you swap hands with someone. With a 0, everyone passes their cards on.')}
  </>;
}
