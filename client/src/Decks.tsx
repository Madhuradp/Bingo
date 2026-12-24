import { useState, type ReactNode } from 'react';
import { BUILT_IN_DECKS, DECK_GROUPS } from '../../shared/decks.ts';
import { LIMITS, type Deck, type RoomView, type Settings } from '../../shared/types.ts';
import { Dialog } from './bits.tsx';
import { Row, Toggle } from './controls.tsx';
import { act, ask, rememberDeck } from './net.ts';

/** What the next round is played with, from the ready-made decks and the host's own. */
export function chosenDecks({ settings: s, customDecks }: RoomView) {
  return [...customDecks, ...BUILT_IN_DECKS].filter((d) => (s.mode === 'single' ? d.id === s.deckId : s.deckIds.includes(d.id)));
}

/** Choosing what to play with: in the lobby for the first round, and between rounds for the next one. */
export function Categories({ view }: { view: RoomView }) {
  const s = view.settings, single = s.mode === 'single', host = view.meId === view.hostId, lobby = view.phase === 'lobby';
  const [editing, setEditing] = useState<Deck | 'new' | null>(null);
  const change = (patch: Partial<Settings>) => act('settings', patch);
  const n = view.players.length, need = Math.max(n, LIMITS.minPlayers), picked = chosenDecks(view);
  const chosen = (d: Deck) => picked.includes(d);
  const tooSmall = (d: Deck) => d.words.length < (single ? need : s.cardsEach);
  const choose = (d: Deck) => change(single ? { deckId: d.id } : { deckIds: chosen(d) ? s.deckIds.filter((x) => x !== d.id) : [...s.deckIds, d.id] });

  return (
    <div className="categories">
      {!single && <p className="words">{picked.length} chosen, {need} needed</p>}
      {host
        ? <DeckPicker decks={[...view.customDecks, ...BUILT_IN_DECKS]} chosen={chosen} tooSmall={tooSmall} choose={choose} onEdit={setEditing} onNew={() => setEditing('new')}
            onSurprise={() => act('surprise')} onClear={!single && picked.length > 0 ? () => change({ deckIds: [] }) : null} picked={picked} />
        : <ul className="decks">{picked.map((d) => <li key={d.id}><span className="on">{d.name}</span></li>)}</ul>}
      {picked.length === 1 && <p className="words">{picked[0].words.join(', ')}</p>}
      {!single && picked.length > n && n >= LIMITS.minPlayers && <p className="words">{!lobby ? 'The next round' : s.freshDecks ? 'Round 1' : 'Each round'} uses {n} of these, chosen at random.</p>}
      <Row label="New categories every round" hint={`When a round ends, the game picks ${single ? 'one' : 'some'} you haven’t played yet. The host can still choose others.`} value={s.freshDecks ? 'On' : 'Off'}>
        {host && <Toggle label="New categories every round" on={s.freshDecks} onChange={(freshDecks) => change({ freshDecks })} />}
      </Row>
      {editing && <DeckEditor deck={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
        onSaved={(id) => { if (editing === 'new') change(single ? { deckId: id } : { deckIds: [...s.deckIds, id] }); }} />}
    </div>
  );
}

/** All the decks, by topic. Searching looks at names and at the words inside. */
function DeckPicker({ decks, picked, chosen, tooSmall, choose, onEdit, onNew, onSurprise, onClear }: {
  decks: Deck[]; picked: Deck[]; chosen: (d: Deck) => boolean; tooSmall: (d: Deck) => boolean; choose: (d: Deck) => void;
  onEdit: (d: Deck) => void; onNew: () => void; onSurprise: () => void; onClear: (() => void) | null;
}) {
  const [find, setFind] = useState('');
  const q = find.trim().toLowerCase();
  const item = (d: Deck) => (
    <li key={d.id}>
      <button aria-pressed={chosen(d)} disabled={tooSmall(d) && !chosen(d)} onClick={() => choose(d)} title={d.words.join(', ')}>
        {d.name}{tooSmall(d) && <small>{d.words.length} words</small>}
      </button>
      {d.custom && <button className="edit" aria-label={`Edit ${d.name}`} onClick={() => onEdit(d)}>Edit</button>}
    </li>
  );
  const hits = q ? decks.filter((d) => d.name.toLowerCase().includes(q) || d.words.some((w) => w.toLowerCase().includes(q))) : [];
  const mine = decks.filter((d) => d.custom);
  return (
    <div className="picker">
      {picked.length > 0 && <ul className="decks">{picked.map(item)}</ul>}
      <div className="buttons">
        <button onClick={onSurprise}>Surprise me</button>
        <button onClick={onNew}>Make your own deck</button>
        {onClear && <button className="link" onClick={onClear}>Clear all</button>}
      </div>
      <label>Find a category
        <input type="search" value={find} placeholder="Try dance, planets or mango" onChange={(e) => setFind(e.target.value)} />
      </label>
      {q
        ? hits.length ? <ul className="decks">{hits.map(item)}</ul> : <p className="words">Nothing matches “{find.trim()}”. You can make your own deck for it.</p>
        : <div className="topics">
            {mine.length > 0 && <Topic name="Your decks" decks={mine} chosen={chosen} item={item} />}
            {DECK_GROUPS.map((g) => <Topic key={g} name={g} decks={decks.filter((d) => d.group === g)} chosen={chosen} item={item} />)}
          </div>}
    </div>
  );
}
function Topic({ name, decks, chosen, item }: { name: string; decks: Deck[]; chosen: (d: Deck) => boolean; item: (d: Deck) => ReactNode }) {
  const on = decks.filter(chosen).length;
  return (
    <details name="topic">
      <summary><span>{name}</span><small>{on ? `${on} chosen of ${decks.length}` : decks.length}</small></summary>
      <ul className="decks">{decks.map(item)}</ul>
    </details>
  );
}

function DeckEditor({ deck, onClose, onSaved }: { deck: Deck | null; onClose: () => void; onSaved: (id: string) => void }) {
  const [name, setName] = useState(deck?.name ?? '');
  const [text, setText] = useState(deck?.words.join('\n') ?? '');
  const [error, setError] = useState('');
  const words = [...new Map(text.split(/[\n,]/).map((w) => w.trim()).filter(Boolean).map((w) => [w.toLowerCase(), w])).values()];
  const long = words.find((w) => [...w].length > LIMITS.maxWordLength);

  async function save() {
    if (long) return setError(`“${long}” is too long. Keep words under ${LIMITS.maxWordLength} letters.`);
    const res = await ask<{ id: string }>('saveDeck', { id: deck?.id, name, words });
    if (!res.ok) return setError(res.error);
    rememberDeck(deck?.name ?? null, { name: name.trim(), words });
    onSaved(res.id);
    onClose();
  }
  async function remove() {
    if (!deck || !confirm(`Delete the deck “${deck.name}”?`)) return;
    if (await act('deleteDeck', { id: deck.id })) { rememberDeck(deck.name, null); onClose(); }
  }
  return (
    <Dialog title={deck ? 'Edit deck' : 'Make your own deck'} onClose={onClose}>
      <label>Deck name
        <input value={name} maxLength={24} placeholder="Our gang" onChange={(e) => setName(e.target.value)} />
      </label>
      <label>Words, one on each line
        <textarea rows={8} value={text} placeholder={'Riya\nAman\nZoya\nDev\nIsha'} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="words">{words.length} {words.length === 1 ? 'word' : 'words'}. For a one-category game you need one for each player. With many categories you need one for each chit in a hand.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="buttons">
        <button className="main" onClick={save}>Save deck</button>
        <button onClick={onClose}>Cancel</button>
        {deck && <button className="danger" onClick={remove}>Delete deck</button>}
      </div>
    </Dialog>
  );
}
