// What people see when a link to the game is shared in a chat or a post: a picture, a title and a line of text.
// Chat apps read these tags without running the game, and need full addresses, so the server writes them into the page.

export interface Invite { host: string; place: string; people: number; cards?: boolean }

const TITLE = 'Chits: pass, collect, call bingo!';
const TEXT = 'Two games around a cozy 3D table: pass the chits and call bingo, or be the first to play your last card. Pick a mascot and play with up to 8 friends, right in the browser.';
const PICTURE = { file: '/share.jpg', width: 1200, height: 630, about: 'A frog, a tiger, a unicorn, a panda and a samosa hold up paper chits that spell BINGO, under a cherry blossom tree.' };

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** `site` is the address of the game, such as https://example.com. With an invite, the words are about that room. */
export function previewTags(site: string, path: string, invite?: Invite | null): string {
  const title = invite ? `${invite.host} saved you a seat` : TITLE;
  const text = invite ? `Join the table at the ${invite.place}. ${invite.people} ${invite.people === 1 ? 'player is' : 'players are'} already there. Pick a mascot${invite.cards ? ' and be the first to play your last card!' : ', pass the chits and call bingo!'}` : TEXT;
  const tags: [string, string, string | number][] = [
    ['name', 'description', text],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Chits'],
    ['property', 'og:url', site + path],
    ['property', 'og:title', title],
    ['property', 'og:description', text],
    ['property', 'og:image', site + PICTURE.file],
    ['property', 'og:image:type', 'image/jpeg'],
    ['property', 'og:image:width', PICTURE.width],
    ['property', 'og:image:height', PICTURE.height],
    ['property', 'og:image:alt', PICTURE.about],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', text],
    ['name', 'twitter:image', site + PICTURE.file],
    ['name', 'twitter:image:alt', PICTURE.about],
  ];
  return tags.map(([kind, name, value]) => `<meta ${kind}="${name}" content="${safe(String(value))}" />`).join('\n    ');
}

/** The address this request came to. Hosts such as Render say in a header that the visitor used https. */
export function siteOf(host: string | undefined, forwarded: string | undefined, protocol: string): string {
  const proto = forwarded?.split(',')[0].trim() === 'https' ? 'https' : protocol;
  return `${proto}://${host && /^[\w.-]+(:\d+)?$/.test(host) ? host : 'localhost'}`;
}

/** Puts the tags in place of the plain description in the built page. */
export const withPreview = (page: string, tags: string) => page.replace(/<meta name="description"[^>]*>/, () => tags);
