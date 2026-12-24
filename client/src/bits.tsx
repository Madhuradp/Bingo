import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BINGO_POINTS, FALSE_TAP_PENALTY, TAP_POINTS, type RoomView } from '../../shared/types.ts';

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

/** Writes the word as large as the chit allows, on one, two or three lines. */
export function Chit({ word, category, seed = word }: { word: string; category?: string; seed?: string }) {
  const emoji = /\p{Extended_Pictographic}/u.test(word) && [...word].length <= 3;
  const room = category ? 52 : 76; // % of the chit's height the word may use
  const sizes = [1, 2, 3].map((n) => {
    const length = emoji ? 2 : Math.max(3.5, longestLine(word.split(' '), n));
    return `min(${(155 / length).toFixed(1)}cqw, ${(room / n / 1.15).toFixed(1)}cqh)`;
  });
  return (
    <span className="chit" style={{ rotate: `${wobble(seed, 2.5)}deg` }}>
      <span className="word" style={{ fontSize: `max(${sizes.join(', ')})` }}>{word}</span>
      {category && <span className="cat">{category}</span>}
    </span>
  );
}

/** A bar that empties over the time left. Give it a new `key` for each new countdown. */
export function Countdown({ msLeft, totalMs }: { msLeft: number; totalMs: number }) {
  const [start] = useState(msLeft);
  return <span className="countdown"><i style={{ animationDuration: `${totalMs}ms`, animationDelay: `${start - totalMs}ms` }} /></span>;
}

export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  // The browser scrolls to the first button, which may be at the very end. Start at the top.
  useEffect(() => { ref.current!.showModal(); ref.current!.scrollTop = 0; }, []);
  return (
    <dialog ref={ref} onClose={onClose} className={`page${wide ? ' wide' : ''}`} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to play" onClose={onClose}>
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
      <h3>While you wait</h3>
      <p>Sip your drink or have a snack with the two buttons beside the emojis. It changes nothing in the game. If someone has to step away, the host can press Pause at the top.</p>
      <button className="main" onClick={onClose}>Got it</button>
    </Dialog>
  );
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
