import { randomBytes, randomInt } from 'node:crypto';

/** Something a player should be told, in words for them. */
export class GameError extends Error {}

export const id = () => randomBytes(8).toString('hex');
export const between = (lo: number, hi: number) => randomInt(lo, hi + 1);
export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
