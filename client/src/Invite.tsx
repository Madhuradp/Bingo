import { useEffect, useState } from 'react';
import { DOOR, GAME, roomLink } from '../../shared/links.ts';
import type { RoomView } from '../../shared/types.ts';
import { Dialog } from './bits.tsx';
import { toast } from './net.ts';

/** Whether the page that never sleeps is there to lead people to the game. If not, links go straight to the game. */
let door = false;
const knock = () => (door || location.origin !== GAME ? Promise.resolve(door) : fetch(DOOR + 'share.jpg', { method: 'HEAD' }).then((r) => (door = r.ok), () => false));

function useInvite(view: RoomView) {
  const [open, setOpen] = useState(door);
  const [base, setBase] = useState(location.origin);
  const [copied, setCopied] = useState(false);
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  useEffect(() => {
    if (!isLocal) return;
    fetch('/info').then((r) => r.json()).then(({ lan }) => { if (lan) setBase(`http://${lan}:${location.port}`); }).catch(() => {});
  }, [isLocal]);
  useEffect(() => { void knock().then(setOpen); }, []);
  const link = roomLink(base, view.code, open), text = `${view.settings.game === 'cards' ? 'Let’s play Last Card!' : 'Join my Chits game!'} Room ${view.code}`;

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
  return { isLocal, copied, copy, link, text, whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text}: ${link}`)}` };
}

/** The code, and ways to send the link. */
export function Invite({ view }: { view: RoomView }) {
  const { isLocal, copied, copy, whatsapp } = useInvite(view);
  return (
    <section className="invite">
      <p>Room code</p>
      <p className="code">{view.code}</p>
      <div className="buttons">
        <button className="main" onClick={copy}>{copied ? 'Copied' : 'Copy invite link'}</button>
        <a className="button" target="_blank" rel="noreferrer" href={whatsapp}>Send on WhatsApp</a>
      </div>
      {isLocal && <p className="local">This link works for friends on the same Wi-Fi as you.</p>}
    </section>
  );
}

export function InviteDialog({ view, onClose }: { view: RoomView; onClose: () => void }) {
  return <Dialog title="Invite friends" onClose={onClose}><Invite view={view} /></Dialog>;
}

/** Opens the phone's own share menu. Where there is none, shows the code and the link instead. */
export function InviteButton({ view, className, children = 'Invite' }: { view: RoomView; className?: string; children?: string }) {
  const { link, text } = useInvite(view), [open, setOpen] = useState(false);
  async function share() {
    if (!navigator.share) return setOpen(true);
    try { await navigator.share({ title: 'Chits', text, url: link }); }
    catch (e) { if ((e as Error).name !== 'AbortError') setOpen(true); } // closing the menu without sending is fine
  }
  return <><button className={className} onClick={share}>{children}</button>{open && <InviteDialog view={view} onClose={() => setOpen(false)} />}</>;
}
