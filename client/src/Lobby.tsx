import { useEffect, useState } from 'react';
import { LIMITS, ROOMS, type RoomView, type Settings } from '../../shared/types.ts';
import { Face } from './Board.tsx';
import { Categories } from './Decks.tsx';
import { Wardrobe, wear } from './Festive.tsx';
import { MascotDialog } from './MascotPicker.tsx';
import { Choice, Row, Stepper, Toggle } from './controls.tsx';
import { act, toast } from './net.ts';

export function Lobby({ view }: { view: RoomView }) {
  const host = view.meId === view.hostId;
  const s = view.settings;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name;
  const [choosing, setChoosing] = useState(false);
  const me = view.players.find((p) => p.id === view.meId);
  const change = (patch: Partial<Settings>) => act('settings', patch);
  const n = view.players.length;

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
              <Face id={p.mascot} wear={p.wear} size={40} />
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
        {me && <Wardrobe value={me.wear} onWear={wear} />}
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

        <h3>{s.mode === 'single' ? 'Category' : 'Categories'}</h3>
        <Categories view={view} />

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

      {choosing && <MascotDialog view={view} onClose={() => setChoosing(false)} />}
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
