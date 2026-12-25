import { useEffect, useRef, useState, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { BINGO_POINTS, FALSE_TAP_PENALTY, GAME_NAMES, TAP_POINTS, type Game, type RoomView } from '../../shared/types.ts';
import { usePhone } from './ui.ts';

/** Steady pseudo-random number for a position, so chits don't jump about between updates. */
export const wobble = (seed: string | number, range: number) => {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 1274126177); h ^= h >>> 16;
  return (((h >>> 0) % 1000) / 1000 - 0.5) * 2 * range;
};

export const points = (n: number) => (n < 0 ? `−${-n}` : String(n));

/** Any time except in the middle of your own round. */
export const isFree = (view: RoomView) => ['lobby', 'roundEnd', 'gameEnd'].includes(view.phase) || !view.order.includes(view.meId);

/** Length of the longest line when these words are split over at most `lines` lines. */
function longestLine(words: string[], lines: number): number {
  const whole = [...words.join(' ')].length;
  if (lines === 1 || words.length === 1) return whole;
  return Math.min(whole, ...words.slice(1).map((_, i) =>
    Math.max([...words.slice(0, i + 1).join(' ')].length, longestLine(words.slice(i + 1), lines - 1))));
}

/** Writes the word as large as the chit allows, on one, two or three lines, or in the `size` it is given. */
export function Chit({ word, category, seed = word, size }: { word: string; category?: string; seed?: string; size?: number }) {
  const emoji = /\p{Extended_Pictographic}/u.test(word) && [...word].length <= 3;
  const room = category ? 52 : 76; // % of the chit's height the word may use
  const sizes = [1, 2, 3].map((n) => {
    const length = emoji ? 2 : Math.max(3.5, longestLine(word.split(' '), n));
    return `min(${(155 / length).toFixed(1)}cqw, ${(room / n / 1.15).toFixed(1)}cqh)`;
  });
  return (
    <span className="chit" style={{ rotate: `${wobble(seed, 2.5)}deg` }}>
      <span className="word" style={{ fontSize: size ?? `max(${sizes.join(', ')})` }}>{word}</span>
      {category && <span className="cat">{category}</span>}
    </span>
  );
}

/** A bar that empties over the time left. Give it a new `key` for each new countdown. */
export function Countdown({ msLeft, totalMs }: { msLeft: number; totalMs: number }) {
  const [start] = useState(msLeft);
  return <span className="countdown"><i style={{ animationDuration: `${totalMs}ms`, animationDelay: `${start - totalMs}ms` }} /></span>;
}

/** A page over the game. On a phone it slides up from the bottom, and goes away with a swipe down or a tap beside it. */
export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), body = useRef<HTMLDivElement>(null), phone = usePhone();
  // The browser scrolls to the first button, which may be at the very end. Start at the top.
  useEffect(() => { ref.current!.showModal(); ref.current!.scrollTop = 0; if (body.current) body.current.scrollTop = 0; }, []);
  useSwipe(ref, body, phone);
  const closed = (e: SyntheticEvent) => { if (e.target === ref.current) onClose(); }; // not when a page on top of this one closes
  if (phone) return (
    <dialog ref={ref} onClose={closed} className="page" aria-label={title} onClick={(e) => { if (e.target === ref.current) slideAway(ref.current!); }}>
      <header><h2>{title}</h2><button className="shut" aria-label="Close" onClick={() => slideAway(ref.current!)}>×</button></header>
      <div className="body" ref={body}>{children}</div>
    </dialog>
  );
  return (
    <dialog ref={ref} onClose={closed} className={`page${wide ? ' wide' : ''}`} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
function slideAway(box: HTMLDialogElement) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.animate([{ transform: box.style.transform || 'none' }, { transform: 'translateY(100%)' }], { duration: calm ? 1 : 170, easing: 'ease-in', fill: 'forwards' }).onfinish = () => box.close();
}
/** Pull a panel down to close it: by its top any time, by its contents once they are scrolled to the start. */
function useSwipe(box: RefObject<HTMLDialogElement | null>, body: RefObject<HTMLDivElement | null>, on: boolean) {
  useEffect(() => {
    const el = box.current;
    if (!on || !el) return;
    let from: { x: number; y: number; t: number } | null = null, pulling = false;
    const start = (e: TouchEvent) => {
      const at = e.target as HTMLElement;
      const busy = at === el || at.closest('dialog') !== el || at.closest('input[type=range], textarea') || (body.current!.contains(at) && body.current!.scrollTop > 0);
      from = e.touches.length === 1 && !busy ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp } : null; pulling = false;
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      const dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y;
      if (!pulling) {
        if (Math.hypot(dx, dy) < 8) return;
        if (dy < Math.abs(dx)) { from = null; return; } // scrolling, not pulling
        pulling = true;
      }
      if (e.cancelable) e.preventDefault();
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
    };
    const end = (e: TouchEvent) => {
      if (!from || !pulling) return;
      const dy = e.changedTouches[0].clientY - from.y, fast = dy / Math.max(1, e.timeStamp - from.t) > 0.5;
      from = null;
      if (e.type === 'touchend' && (dy > 110 || (fast && dy > 30))) return slideAway(el);
      el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); el.style.transform = '';
    };
    el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
  }, [box, body, on]);
}

/** `game`: the one being played here. The other one is a tap away. */
export function HowToPlay({ game = 'chits', onClose }: { game?: Game; onClose: () => void }) {
  const phone = usePhone(), [about, setAbout] = useState(game);
  return (
    <Dialog title="How to play" onClose={onClose}>
      <span className="choice" role="group" aria-label="Which game">{(['chits', 'cards'] as const).map((g) => <button key={g} aria-pressed={g === about} onClick={() => setAbout(g)}>{GAME_NAMES[g]}</button>)}</span>
      {about === 'cards' ? <CardsHelp phone={phone} /> : <ChitsHelp phone={phone} />}
      <button className="main" onClick={onClose}>Got it</button>
    </Dialog>
  );
}
const MORE = 'In the last round, and after it, the host can press One more round. Everyone keeps their points and photos. When the game is over, all the photos come together in one picture to save.';
function CardsHelp({ phone }: { phone: boolean }) {
  return <>
    <ol className="steps">
      <li>Everyone gets seven cards. On your turn, play one that matches the top card: the same colour, the same number or the same sign.</li>
      <li>Nothing fits? Draw a card. If that one fits, you can play it straight away. You can also draw when you’d rather not play.</li>
      <li>Down to your last two cards? Press “Last card!” before you play the first of them, or right after. If someone notices first and presses Catch, you pick up two.</li>
      <li>Whoever plays their last card wins the round and gets points for every card the others still have.</li>
    </ol>
    <h3>Special cards</h3>
    <ul className="signs">
      <li><b>Skip</b> The next player misses a turn.</li>
      <li><b>Reverse</b> Now it goes round the other way. With two players it works like a skip.</li>
      <li><b>+2</b> The next player picks up two cards and misses a turn.</li>
      <li><b>Wild</b> Fits on anything, and you choose the colour.</li>
      <li><b>Wild +4</b> You choose the colour, and the next player picks up four. You may only play it when you have no card of the colour on the table. You can bluff, but if the next player doesn’t believe you and is right, you pick up the four yourself. If they’re wrong, they pick up six.</li>
    </ul>
    <h3>Points</h3>
    <p>Number cards are worth their number, Skip, Reverse and +2 are worth 20, and wild cards 50.</p>
    <h3>House rules</h3>
    <p>The host can turn on passing on +2 and +4, drawing until something fits, jumping in with the same card, and swapping hands with a 7 or a 0. You’ll find them {phone ? 'under Rules' : 'in the game settings'} before the game.</p>
    <p>The arrows round the cards show which way the turns go, and their colour is the colour that counts.</p>
    <h3>Still having fun?</h3>
    <p>{MORE}</p>
  </>;
}
function ChitsHelp({ phone }: { phone: boolean }) {
  return <>
      <ol className="steps">
        <li>Folded chits are tossed on the floor. Grab yours, then everyone opens them together.</li>
        <li>Players take turns passing one chit to the next person. Run out of time and a random one goes.</li>
        <li>Drag your chits to arrange them any way you like, so the ones you’re keeping sit together.</li>
        <li>Collect a full set. In a one-category game that means the same word on every chit. With many categories it means every chit is from one category.</li>
        <li>Got a set? Hit Bingo. The game won’t tell you, so watch your chits.</li>
        <li>Everyone else taps as fast as they can. The quicker you are, the more points you get. Not tapping gets you nothing.</li>
      </ol>
      <h3>Points</h3>
      <p>Bingo is worth {BINGO_POINTS} points for every player at the table, so {BINGO_POINTS * 5} with five. After that the quickest tap gets {TAP_POINTS[0]}, then {TAP_POINTS[1]} and {TAP_POINTS[2]}, and {TAP_POINTS[3]} for everyone else in time. Hitting Bingo without a set costs {FALSE_TAP_PENALTY}.</p>
      <h3>Between rounds</h3>
      <p>The host can choose what the next round is about, and take everyone to another place. The final picture is set in the place where you played the most rounds.</p>
      <h3>Still having fun?</h3>
      <p>{MORE}</p>
      <h3>While you wait</h3>
      <p>{phone ? 'Sip your drink or have a snack with the button on the right of Bingo, or send an emoji with the one on the left.' : 'Sip your drink or have a snack with the two buttons beside the emojis.'} It changes nothing in the game. If someone has to step away, the host can press Pause {phone ? 'in the menu' : 'at the top'}.</p>
  </>;
}

export function AppleInstall({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Install on iPhone or iPad" onClose={onClose}>
      <ol className="steps">
        <li>Tap the Share button in your browser.</li>
        <li>Choose Add to Home Screen.</li>
        <li>Open Chits from your home screen, and join with the room code.</li>
      </ol>
      <button className="main" onClick={onClose}>Got it</button>
    </Dialog>
  );
}
