/** Where the game runs. */
export const GAME = 'https://bingo-gds2.onrender.com';
/**
 * The page behind the links that people send: docs/index.html, on GitHub Pages. It never sleeps, so chat apps always find its
 * picture. (A free server on Render does sleep, and then tells them that they may not read the page.) It leads on to the game.
 */
export const DOOR = 'https://madhuradp.github.io/Bingo/';

/** The link to a room. `door`: the page above is there. A copy of the game at any other address sends its own links. */
export const roomLink = (base: string, code: string, door: boolean) => (door && base === GAME ? `${DOOR}?room=${code}` : `${base}/r/${code}`);
