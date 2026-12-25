import { useEffect, useState, type FormEvent } from 'react';
import { ROOMS, type RoomId } from '../../shared/types.ts';
import { AppleInstall, Dialog, HowToPlay } from './bits.tsx';
import { Face } from './Board.tsx';
import { Wardrobe } from './Festive.tsx';
import { MascotPicker, mascotName } from './MascotPicker.tsx';
import type { Look } from './RoomScene.tsx';
import { ask, codeInUrl, enter, local, saved, savedToken, useStore } from './net.ts';
import { install, isApple, usePhone, useUi } from './ui.ts';

interface Peek { host: string; count: number; seat: string | null; room: RoomId; taken: string[] }

export function Home({ room: scene, onRoom, look, onMascot, onWear }: { room: RoomId; onRoom: (r: RoomId) => void; look: Look; onMascot: (id: string) => void; onWear: (id: string) => void }) {
  const { mascot, wear } = look;
  const { online, notice } = useStore();
  const [name, setName] = useState(() => saved.get(local, 'name'));
  const [invited, setInvited] = useState(codeInUrl);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<'help' | 'apple' | 'mascot' | null>(null);
  const { canInstall, installed } = useUi(), phone = usePhone();
  // The free server sleeps when nobody plays, and takes about a minute to wake.
  const [waited, setWaited] = useState(0);
  useEffect(() => { if (online) return setWaited(0); const t = setInterval(() => setWaited((s) => s + 1), 1000); return () => clearInterval(t); }, [online]);
  const lost = !online && waited >= 3 && (!navigator.onLine || waited > 120);
  const [room, setRoom] = useState<Peek | null>(null);

  useEffect(() => {
    if (!invited || !online) return;
    ask<Peek>('peek', { code: invited, token: savedToken(invited) }).then((r) => {
      if (r.ok) { setRoom(r); onRoom(r.room); }
      else { setError(r.error); setInvited(''); history.replaceState(null, '', '/'); }
    });
  }, [invited, online, onRoom]);

  async function go(how: 'create' | 'join' | 'rejoin', data: object) {
    if (how !== 'rejoin' && !name.trim()) return setError('Type your name first.');
    setBusy(true); setError('');
    saved.set(local, 'name', name.trim()); saved.set(local, 'mascot', mascot);
    setError(await enter(how, { name, mascot, wear, ...data }));
    setBusy(false);
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (invited) go('join', { code: invited });
    else if (code.trim()) go('join', { code: code.trim() });
    else go('create', { room: scene });
  };

  const taken = room?.taken?.includes(mascot) && 'Someone in the room is already this one. Pick another, or you’ll get one that’s free.';
  const title = <><h1>Chits</h1><p className="lead">Pull up a chair. Pass the chits and call bingo, or be the first to play your last card.</p></>;
  const yourName = (
    <label>Your name
      <input value={name} maxLength={14} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
    </label>
  );
  const picker = <>
    <p className="chosen"><Face id={mascot} wear={wear} size={72} /><b>{mascotName(mascot)}</b>{taken && <small>{taken}</small>}</p>
    <Wardrobe value={wear} onWear={onWear} />
    <MascotPicker value={mascot} taken={room?.taken ?? []} onPick={onMascot} />
  </>;

  return (
    <main className="split home">
      {phone && <div className="title">{title}</div>}
      <div className="window">{!phone && title}</div>
      <div className="sheet"><form onSubmit={submit}>
        {notice && <p>{notice}</p>}
        {invited && room && <p>{room.host} saved you a seat. Today’s spot is the {ROOMS.find((r) => r.id === room.room)?.name.toLowerCase()}. {room.count} {room.count === 1 ? 'player is' : 'players are'} in the room.</p>}
        {invited && room?.seat && (
          <button type="button" className="main" disabled={busy} onClick={() => go('rejoin', { code: invited, token: savedToken(invited) })}>
            Continue as {room.seat}
          </button>
        )}
        {phone ? (
          <div className="whoami">
            <button type="button" aria-label={`Change your mascot, ${mascotName(mascot)}`} onClick={() => setDialog('mascot')}><Face id={mascot} wear={wear} size={72} /><i>Change</i></button>
            {yourName}
            {taken && <small>{taken}</small>}
          </div>
        ) : <>
          {yourName}
          <fieldset>
            <legend>Your mascot</legend>
            {picker}
          </fieldset>
        </>}
        {!online && waited >= 3 && !lost && <p className="waking" role="status"><i />Waking the game up. It sleeps when nobody is playing and needs about a minute. You can get ready meanwhile.</p>}
        {invited
          ? <button className={room?.seat ? '' : 'main'} disabled={busy || !online}>Join room {invited}</button>
          : <>
              <button type="button" className="main" disabled={busy || !online} onClick={() => go('create', { room: scene })}>Create a room</button>
              <div className="joinrow">
                <label>Or join with a code
                  <input value={code} maxLength={5} autoCapitalize="characters" autoComplete="off" spellCheck={false}
                    onChange={(e) => setCode(e.target.value.toUpperCase())} />
                </label>
                <button type="button" disabled={busy || !online || code.trim().length < 5} onClick={() => go('join', { code: code.trim() })}>Join</button>
              </div>
            </>}
        {error && <p className="error" role="alert">{error}</p>}
        {lost && <p className="error" role="status">Can’t reach the game. You need internet to play, so check your connection.</p>}
      </form>
      <div className="buttons">
        <button className="link" onClick={() => setDialog('help')}>How to play</button>
        {canInstall && <button className="link" onClick={install}>Install the app</button>}
        {!canInstall && isApple && !installed && <button className="link" onClick={() => setDialog('apple')}>Install the app</button>}
      </div></div>
      {dialog === 'mascot' && <Dialog title="Pick your mascot" onClose={() => setDialog(null)}>{picker}</Dialog>}
      {dialog === 'help' && <HowToPlay onClose={() => setDialog(null)} />}
      {dialog === 'apple' && <AppleInstall onClose={() => setDialog(null)} />}
    </main>
  );
}
