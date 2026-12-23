import { useEffect, useState, type ReactNode } from 'react';
import { BUILT_IN_DECKS, DECK_GROUPS } from '../../shared/decks.ts';
import { LIMITS, ROOMS, type Deck, type RoomView, type Settings } from '../../shared/types.ts';
import { Face } from './Board.tsx';
import { MascotDialog } from './MascotPicker.tsx';
import { Dialog } from './bits.tsx';
import { act, ask, rememberDeck, toast } from './net.ts';

export function Lobby({ view }: { view: RoomView }) {
  const host = view.meId === view.hostId;
  const s = view.settings;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name;
  const [editing, setEditing] = useState<Deck | 'new' | null>(null);
  const [choosing, setChoosing] = useState(false);
  const me = view.players.find((p) => p.id === view.meId);
  const change = (patch: Partial<Settings>) => act('settings', patch);
  const n = view.players.length;
  const need = Math.max(n, LIMITS.minPlayers);

  const chosen = (d: Deck) => (s.mode === 'single' ? d.id === s.deckId : s.deckIds.includes(d.id));
  const tooSmall = (d: Deck) => d.words.length < (s.mode === 'single' ? need : s.cardsEach);
  const choose = (d: Deck) => change(s.mode === 'single' ? { deckId: d.id }
    : { deckIds: chosen(d) ? s.deckIds.filter((x) => x !== d.id) : [...s.deckIds, d.id] });
  const decks = [...view.customDecks, ...BUILT_IN_DECKS];
  const picked = decks.filter(chosen);

  return (
    <main className="split lobby">
      <div className="window" />
      <div className="sheet">
      <Invite view={view} />

      <section>
        <h2>Players <small>{n} of {LIMITS.maxPlayers}</small></h2>
        <ul className="people">
          {view.players.map((p) => (
            <li key={p.id} className={p.connected ? '' : 'away'}>
              <Face id={p.mascot} size={40} />
              {p.name}
              {p.id === view.meId && <small>you</small>}
              {p.id === view.hostId && <small>host</small>}
              {p.isBot && <small>bot</small>}
              {!p.connected && <small>away</small>}
              {host && p.id !== view.meId && <button className="x" aria-label={`Remove ${p.name}`} onClick={() => act('remove', { id: p.id })}>×</button>}
            </li>
          ))}
          {host && n < LIMITS.maxPlayers && <li className="add"><button onClick={() => act('addBot')}>Add a bot</button></li>}
        </ul>
        <button className="link change" onClick={() => setChoosing(true)}>Change your mascot</button>
      </section>

      <section>
        <h2>Where you’re sitting</h2>
        <p className="words">Drag the scene to look around. Tap an empty chair to move there.</p>
        {([['Indoors', false], ['Outdoors', true]] as const).map(([title, outside]) => {
          const list = ROOMS.filter((r) => r.outside === outside && (host || r.id === s.room));
          return list.length > 0 && (
            <div key={title}>
              {host && <h3>{title}</h3>}
              <ul className="rooms">
                {list.map((r) => (
                  <li key={r.id}>
                    <button aria-pressed={r.id === s.room} disabled={!host} onClick={() => change({ room: r.id })}>
                      <img src={`/rooms/${r.id}.webp`} alt="" width="480" height="300" loading="lazy" />
                      <strong>{r.name}</strong>
                      <span>{r.about}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section className="settings">
        <h2>Game settings</h2>
        {!host && <p>{hostName} is the host and can change these.</p>}

        <div className="modes" role="group" aria-label="Type of game">
          <ModeCard on={s.mode === 'single'} host={host} onClick={() => change({ mode: 'single' })}
            title="One category" text="Collect the same word." sample={['Mango', 'Mango', 'Mango', 'Mango']} />
          <ModeCard on={s.mode === 'multi'} host={host} onClick={() => change({ mode: 'multi' })}
            title="Many categories" text="Collect words that belong together." sample={['Rose', 'Lily', 'Tulip', 'Daisy']} />
        </div>

        <h3>{s.mode === 'single' ? 'Category' : 'Categories'}
          {s.mode === 'multi' && <small>{picked.length} chosen, {need} needed</small>}</h3>
        {host
          ? <DeckPicker decks={decks} chosen={chosen} tooSmall={tooSmall} choose={choose} onEdit={setEditing} onNew={() => setEditing('new')}
              onSurprise={() => {
                const pool = BUILT_IN_DECKS.filter((d) => d.words.length >= (s.mode === 'single' ? need : s.cardsEach)).sort(() => Math.random() - 0.5);
                change(s.mode === 'single' ? { deckId: pool[0].id } : { deckIds: pool.slice(0, LIMITS.maxPlayers).map((d) => d.id) });
              }} onClear={s.mode === 'multi' && picked.length > 0 ? () => change({ deckIds: [] }) : null} picked={picked} />
          : <ul className="decks">{picked.map((d) => <li key={d.id}><span className="on">{d.name}</span></li>)}</ul>}
        {picked.length === 1 && <p className="words">{picked[0].words.join(', ')}</p>}
        {s.mode === 'multi' && picked.length > n && n >= LIMITS.minPlayers && <p className="words">Each round uses {n} of these, chosen at random.</p>}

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

      {choosing && me && <MascotDialog mine={me.mascot} taken={view.players.map((p) => p.mascot)} onClose={() => setChoosing(false)} />}
      {editing && <DeckEditor deck={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
        onSaved={(id) => { if (editing === 'new') change(s.mode === 'single' ? { deckId: id } : { deckIds: [...s.deckIds, id] }); }} />}
    </main>
  );
}

function Invite({ view }: { view: RoomView }) {
  const [base, setBase] = useState(location.origin);
  const [copied, setCopied] = useState(false);
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  useEffect(() => {
    if (!isLocal) return;
    fetch('/info').then((r) => r.json()).then(({ lan }) => { if (lan) setBase(`http://${lan}:${location.port}`); }).catch(() => {});
  }, [isLocal]);
  const link = `${base}/r/${view.code}`;

  async function copy() {
    try { await navigator.clipboard.writeText(link); }
    catch {
      const box = Object.assign(document.createElement('textarea'), { value: link });
      document.body.append(box); box.select();
      const ok = document.execCommand('copy'); box.remove();
      if (!ok) return toast(link);
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  return (
    <section className="invite">
      <p>Room code</p>
      <p className="code">{view.code}</p>
      <div className="buttons">
        <button className="main" onClick={copy}>{copied ? 'Copied' : 'Copy invite link'}</button>
        <a className="button" target="_blank" rel="noreferrer"
          href={`https://wa.me/?text=${encodeURIComponent(`Join my Chits game! Room ${view.code}: ${link}`)}`}>Send on WhatsApp</a>
      </div>
      {isLocal && <p className="local">This link works for friends on the same Wi-Fi as you.</p>}
    </section>
  );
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

function Row({ label, hint, value, children }: { label: string; hint?: string; value: ReactNode; children?: ReactNode }) {
  return (
    <div className="row">
      <div><span>{label}</span>{hint && <small>{hint}</small>}</div>
      <div className="control">{children || <b>{value}</b>}</div>
    </div>
  );
}
function Stepper({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button aria-label="Less" disabled={value <= min} onClick={() => onChange(value - step)}>−</button>
      <b aria-live="polite">{value}</b>
      <button aria-label="More" disabled={value >= max} onClick={() => onChange(value + step)}>+</button>
    </span>
  );
}
function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <span className="choice" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </span>
  );
}
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return <button className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button>;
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
