import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { previewTags, siteOf, withPreview } from '../server/preview.ts';
import { DOOR, GAME, roomLink } from '../shared/links.ts';

test('the shared link has a picture with a full address', () => {
  const tags = previewTags('https://game.example', '/');
  assert.match(tags, /property="og:image" content="https:\/\/game\.example\/share\.jpg"/);
  assert.match(tags, /name="twitter:card" content="summary_large_image"/);
});

test('an invite names the host, and a name can never add code to the page', () => {
  const tags = previewTags('https://game.example', '/r/BCDFG', { host: '"><script>x</script>', place: 'Beach bonfire', people: 1 });
  assert.match(tags, /saved you a seat/);
  assert.match(tags, /Beach bonfire\. 1 player is/);
  assert.doesNotMatch(tags, /<script/);
});

test('the address follows what the visitor used, and odd hosts are ignored', () => {
  assert.equal(siteOf('a.onrender.com', 'https', 'http'), 'https://a.onrender.com');
  assert.equal(siteOf('localhost:3000', undefined, 'http'), 'http://localhost:3000');
  assert.equal(siteOf('x"><b>', 'https', 'http'), 'https://localhost');
});

test('the tags take the place of the plain description, dollar signs and all', () => {
  assert.equal(withPreview('<head><meta name="description" content="old" /></head>', '<meta a="$&" />'), '<head><meta a="$&" /></head>');
});

test('the page behind shared links has its picture, and leads to this game', () => {
  const at = (file: string) => new URL('../' + file, import.meta.url), door = readFileSync(at('docs/index.html'), 'utf8');
  assert.ok(door.includes(`<meta property="og:image" content="${DOOR}share.jpg" />`));
  assert.ok(door.includes(`var game = '${GAME}'`));
  assert.ok(existsSync(at('docs/share.jpg')) && existsSync(at('docs/baloo.woff2')) && existsSync(at('docs/.nojekyll')));
  assert.ok(readFileSync(at('docs/share.jpg')).length < 300_000, 'WhatsApp leaves out big pictures');
});
test('room links go through that page only for this game, and only when it is there', () => {
  assert.equal(roomLink(GAME, 'KKJXG', true), `${DOOR}?room=KKJXG`);
  assert.equal(roomLink(GAME, 'KKJXG', false), `${GAME}/r/KKJXG`);
  assert.equal(roomLink('http://192.168.1.5:3000', 'KKJXG', true), 'http://192.168.1.5:3000/r/KKJXG');
});
