import { useEffect, useRef, useState, type ReactNode } from 'react';
import { mainPlace, type FinalResult, type Photo, type RoomId, type RoomView } from '../../shared/types.ts';
import { Dialog, isFree, points } from './bits.tsx';
import { placeOf } from './Places.tsx';
import { addPrint, download, hasPrint, keepPrints, keyOf, save, simplePhoto, useCamera, usePrints } from './photo.ts';
import { sound } from './sound.ts';
import { useUi } from './ui.ts';

const NONE: Photo[] = [];
/** The place on this screen. When the host picks another one, nobody gets up before the photos taken here are done. */
export function usePlace(view: RoomView | null, door: RoomId): RoomId {
  const prints = usePrints(), here = useRef(door);
  const smile = view?.photos.some((p) => p.room === here.current && !prints.some((q) => q.key === keyOf(p)));
  const room = !view ? door : smile ? here.current : view.settings.room;
  useEffect(() => { here.current = room; }, [room]);
  return room;
}

/** One photo at a time, even when another one becomes due in the meantime. */
let darkroom = Promise.resolve();
/** Counts down when a round ends, then takes the group photo. Anyone who comes back later gets the earlier ones without the countdown. */
export function Photographer({ view, room }: { view: RoomView | null; room: RoomId }) {
  const photos = view?.photos ?? NONE, camera = useCamera(), { simple } = useUi();
  const [count, setCount] = useState(0);
  const [ready, setReady] = useState(photos.length);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]), stop = () => timers.current.forEach(clearTimeout);
  const last = useRef<{ n: number; phase?: string }>({ n: photos.length });

  useEffect(() => {
    const n = photos.length, before = last.current;
    // Only when I was there while the round ended.
    if (n !== before.n + 1 || view?.phase !== 'roundEnd' || !before.phase) { if (n !== before.n) { setReady(n); setCount(0); } return; }
    setReady(n - 1);
    timers.current = [3, 2, 1].map((c, i) => setTimeout(() => { setCount(c); sound.count(c === 1); }, 500 + i * 750));
    timers.current.push(setTimeout(() => { setCount(0); camera?.flash(); sound.shutter(); setReady(n); }, 2750));
    return stop;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the countdown belongs to the photo, not to the camera
  }, [photos.length]);
  // Leaving the results early must not lose the picture.
  useEffect(() => { if (view?.phase !== 'roundEnd') { stop(); setCount(0); setReady(photos.length); } }, [view?.phase, photos.length]);

  useEffect(() => { last.current = { n: photos.length, phase: view?.phase }; }, [view?.phase, photos.length]);

  // After coming back late, photos from places we have left mean putting those up again. That can wait until this player has nothing to do.
  const list = JSON.stringify(photos), free = !!view && isFree(view);
  useEffect(() => {
    const all: Photo[] = JSON.parse(list);
    keepPrints(all.map(keyOf));
    const due = all.slice(0, ready).filter((p) => !hasPrint(keyOf(p)) && (simple || free || p.room === room))
      .sort((a, b) => Number(b.room === room) - Number(a.room === room) || a.room.localeCompare(b.room)); // place by place, this one first
    if (!due.length || (!simple && !camera)) return;
    let off = false;
    darkroom = darkroom.then(async () => {
      await document.fonts.load('700 40px Kalam').catch(() => {});
      for (const p of due) {
        await new Promise((r) => setTimeout(r, 60)); // let the screen breathe between pictures
        if (off) break;
        if (!hasPrint(keyOf(p))) addPrint(keyOf(p), p.round, await (simple ? simplePhoto(p) : camera!.snap(p).catch(() => simplePhoto(p))));
      }
      camera?.rest();
    }).catch(console.warn);
    return () => { off = true; };
  }, [list, ready, camera, simple, room, free]);

  return count > 0 ? <div className="cheese" role="status"><b key={count}>{count}</b><span>Say cheese!</span></div> : null;
}

/** The newest photo, on the results page. */
export function NewPhoto({ round, onVisit }: { round: number; onVisit?: () => void }) {
  const print = usePrints().find((p) => p.round === round), camera = useCamera(), { simple } = useUi();
  return (
    <figure className={`polaroid${print ? '' : ' wait'}`}>
      {print ? <img src={print.url} alt={`Group photo of round ${round}`} width="1200" height="1020" /> : <span>Smile! The group photo is next.</span>}
      {print && <figcaption>
        {!simple && camera && <button onClick={() => { onVisit?.(); camera.visit(round); }}>See it on the wall</button>}
        <button onClick={() => download(print)}>Download</button>
      </figcaption>}
    </figure>
  );
}
/** All of this game's photos. */
export function AllPhotos({ title = 'Photos', children }: { title?: string; children?: ReactNode }) {
  const prints = usePrints();
  return (
    <section className="album">
      {title && <h2>{title}</h2>}
      <p>These disappear when the next game starts, so download the ones you want to keep.</p>
      {children}
      <ul>{prints.map((p) => <li key={p.key}><img src={p.url} alt={`Round ${p.round}`} width="1200" height="1020" /><button onClick={() => download(p)} aria-label={`Download round ${p.round}`}>Download</button></li>)}</ul>
    </section>
  );
}
/** The whole game in one picture, ready once the last photo is. It is set in the place where most rounds were played. */
export function GamePicture({ view, final, title }: { view: RoomView; final: FinalResult; title: string }) {
  const prints = usePrints(), [made, setMade] = useState<{ blob: Blob; url: string } | null>(null);
  const whole = prints.length > 0 && prints.length === view.photos.length;
  useEffect(() => {
    if (!whole) return;
    let off = false, url = '';
    const room = mainPlace(view.photos)!, places = new Set(view.photos.map((p) => p.room)).size, n = final.roundsPlayed, date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    void import('./keepsake.ts').then(({ keepsake }) => keepsake(prints, {
      title, room, place: placeOf(room).name, date, rounds: `${n} ${n === 1 ? 'round' : 'rounds'}${places > 1 ? ` in ${places} places` : ''}`,
      scores: final.standings.map((s) => { const p = view.players.find((x) => x.id === s.playerId); return { place: s.place, name: s.name, points: `${points(s.score)} points`, mascot: p?.mascot ?? 'ghost', wear: p?.wear ?? '' }; }),
    })).then((blob) => { if (blob && !off) { url = URL.createObjectURL(blob); setMade({ blob, url }); } });
    return () => { off = true; if (url) URL.revokeObjectURL(url); setMade(null); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- scores no longer change once the game is over
  }, [prints, whole, title]);
  return (
    <figure className="keepsake">
      {made ? <img src={made.url} alt="Every photo from this game in one picture, with the final scores" /> : <span>Putting the photos together…</span>}
      <button className="main" disabled={!made} onClick={() => made && save(made.blob, `chits-game-${new Date().toLocaleDateString('sv')}.jpg`)}>Download all in one picture</button>
    </figure>
  );
}
export function Album({ onClose }: { onClose: () => void }) {
  return <Dialog title="Our photos" onClose={onClose}><AllPhotos title="" /><button className="main" onClick={onClose}>Close</button></Dialog>;
}

/** What you can do while standing at the photo wall. */
export function WallBar({ at }: { at: number | null }) {
  const prints = usePrints(), camera = useCamera();
  const hung = prints.slice(-9), i = hung.findIndex((p) => p.round === at), print = hung[i];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') camera?.visit(at === null ? false : null);
      if (e.key === 'ArrowRight' && hung.length) camera?.visit(hung[(i + 1) % hung.length].round);
      if (e.key === 'ArrowLeft' && hung.length) camera?.visit(hung[(i + hung.length - (i < 0 ? 0 : 1)) % hung.length].round);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  return (
    <div className="wallbar">
      {print ? <>
        <button aria-label="Previous photo" disabled={i === 0} onClick={() => camera?.visit(hung[i - 1].round)}>‹</button>
        <button className="main" onClick={() => download(print)}>Download</button>
        <button aria-label="Next photo" disabled={i === hung.length - 1} onClick={() => camera?.visit(hung[i + 1].round)}>›</button>
        <button onClick={() => camera?.visit(null)}>All photos</button>
      </> : <p>{hung.length ? 'Tap a photo to go closer.' : 'A group photo is taken after every round. They’ll hang here.'}</p>}
      <button onClick={() => camera?.visit(false)}>Back to the table</button>
    </div>
  );
}
