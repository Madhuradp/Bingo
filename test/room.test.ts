import assert from 'node:assert/strict';
import { mock, test, beforeEach, afterEach } from 'node:test';
import { BUILT_IN_DECKS } from '../shared/decks.ts';
import { Room, TIMING } from '../server/room.ts';
import { mainPlace, type Photo, type RoomEvent, type RoomId, type Settings } from '../shared/types.ts';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 }));
afterEach(() => mock.timers.reset());
const tick = (ms: number) => { for (let i = 0; i < ms; i += 100) mock.timers.tick(100); };

function game(n = 5, settings: Partial<Settings> = {}) {
  const events: RoomEvent[] = [];
  const room = new Room('TEST', () => {}, (e) => events.push(e));
  const ps = Array.from({ length: n }, (_, i) => room.join('P' + i));
  room.changeSettings(ps[0].id, settings);
  // Listed the way they sit, which is the way chits travel. The host is always first.
  return { room, ps: [...ps].sort((a, b) => a.seat - b.seat), host: ps[0].id, joined: ps, events };
}
function toPlay(room: Room, host: string) {
  room.start(host);
  tick(TIMING.pick + room.settings.lookSeconds * 1000);
  assert.equal(room.phase, 'play');
}
/** Swap cards between hands until this player holds a full set, keeping hand sizes. */
function giveSet(room: Room, pid: string) {
  const k = room.settings.cardsEach;
  const p = room.players.find((x) => x.id === pid)!;
  const group = p.hand[0].group;
  for (const o of room.players) if (o !== p) for (const c of [...o.hand]) {
    if (c.group !== group || p.hand.filter((x) => x.group === group).length >= k) continue;
    const out = p.hand.find((x) => x.group !== group)!;
    p.hand[p.hand.indexOf(out)] = c; o.hand[o.hand.indexOf(c)] = out;
  }
}

/** From the start of a round to the results. */
function playRound(room: Room, host: string, winner = host) {
  if (room.phase === 'roundEnd') room.next(host); else room.start(host);
  tick(TIMING.pick + room.settings.lookSeconds * 1000);
  giveSet(room, winner);
  room.tap(winner, {});
  tick(TIMING.bingoWindow);
  assert.equal(room.phase, 'roundEnd');
}

test('no word is in two ready-made packs, and every pack can serve 8 players', () => {
  const words = BUILT_IN_DECKS.flatMap((d) => d.words.map((w) => w.toLowerCase()));
  assert.equal(new Set(words).size, words.length);
  assert.equal(new Set(BUILT_IN_DECKS.map((d) => d.id)).size, BUILT_IN_DECKS.length);
  for (const d of BUILT_IN_DECKS) { assert.ok(d.words.length >= 8, d.name); for (const w of d.words) assert.ok([...w].length <= 24, w); }
  assert.ok(BUILT_IN_DECKS.length >= 8);
});

test('one category: 5 players, 4 chits each, 5 words with 4 copies', () => {
  for (let i = 0; i < 30; i++) {
    const { room, host } = game();
    toPlay(room, host);
    const all = room.players.flatMap((p) => p.hand);
    assert.equal(all.length, 20);
    const counts = new Map<string, number>();
    all.forEach((c) => counts.set(c.word, (counts.get(c.word) ?? 0) + 1));
    assert.deepEqual([...counts.values()], [4, 4, 4, 4, 4]);
    for (const p of room.players) { assert.equal(p.hand.length, 4); assert.ok(new Set(p.hand.map((c) => c.group)).size > 1); }
  }
});

test('many categories: one category per player, 4 different words from each', () => {
  const { room, host } = game(5, { mode: 'multi' });
  toPlay(room, host);
  const all = room.players.flatMap((p) => p.hand);
  assert.equal(new Set(all.map((c) => c.word)).size, 20);
  const groups = new Set(all.map((c) => c.group));
  assert.equal(groups.size, 5);
  for (const g of groups) assert.equal(all.filter((c) => c.group === g).length, 4);
  assert.equal(room.view(host).hand[0].category, undefined, 'category stays hidden unless the hint is on');
});

test('start is blocked with a clear reason', () => {
  const two = game(2);
  assert.throws(() => two.room.start(two.host), /1 more player/);
  const six = game(6, { mode: 'multi' });
  assert.throws(() => six.room.start(six.host), /Choose 1 more/);
});

test('passing goes one at a time to the next player, and times out after 5 seconds', () => {
  const { room, ps, host } = game();
  toPlay(room, host);
  room.pass(ps[1].id, ps[1].hand[0].id); // not their turn
  assert.equal(ps[1].hand.length, 4);
  const card = ps[0].hand[0];
  room.pass(ps[0].id, card.id);
  assert.equal(ps[0].hand.length, 3);
  assert.equal(ps[1].hand.at(-1), card);
  assert.equal(room.view(host).turn!.playerId, ps[1].id);
  tick(4900); assert.equal(room.view(host).turn!.playerId, ps[1].id);
  tick(600); assert.equal(room.view(host).turn!.playerId, ps[2].id);
  assert.equal(ps[1].hand.length, 4);
});

test('nobody is sent anyone else\'s chits', () => {
  const { room, ps, host } = game();
  toPlay(room, host);
  const seen = JSON.stringify({ ...room.view(ps[0].id), hand: [] });
  for (const c of ps[1].hand) assert.ok(!seen.includes(c.id));
});

test('bingo scores 1000, the taps 200, 150 and 100, and not tapping 0; slow internet is not punished', () => {
  const { room, ps, host } = game();
  toPlay(room, host);
  room.tap(ps[3].id, {});                      // no set yet
  assert.equal(ps[3].score, -50);
  giveSet(room, ps[2].id);
  room.tap(ps[2].id, {});
  assert.equal(room.phase, 'bingo');
  ps[0].rtt = 600;                             // arrives second but reacted first
  tick(700); room.tap(ps[1].id, { seen: true, reactionMs: 690 });
  tick(200); room.tap(ps[0].id, { seen: true, reactionMs: 400 });
  tick(300); room.tap(ps[3].id, { seen: true, reactionMs: 1 }); // impossible claim is capped
  tick(TIMING.bingoWindow);
  assert.equal(room.phase, 'roundEnd');
  assert.deepEqual(ps.map((p) => p.score), [200, 150, 1000, 50, 0]);
});

test('with a full table the slowest taps still get something, and a bingo is worth more', () => {
  const { room, ps, host } = game(8);
  toPlay(room, host);
  giveSet(room, ps[0].id);
  room.tap(ps[0].id, {});
  for (const p of ps.slice(1)) { tick(300); room.tap(p.id, { seen: true, reactionMs: 5000 }); }
  assert.deepEqual(ps.map((p) => p.score), [1600, 200, 150, 100, 50, 50, 50, 50]);
});

test('only tapping quickly, never collecting, does not win a game', () => {
  const { room, ps, host } = game();
  const quick = ps[4];
  for (let round = 0; round < 5; round++) {
    if (round) room.next(host); else room.start(host);
    tick(TIMING.pick + room.settings.lookSeconds * 1000);
    const winner = ps[round % 4];
    giveSet(room, winner.id);
    room.tap(winner.id, {});
    for (const p of [quick, ...ps.slice(0, 4)]) if (p !== winner) { tick(300); room.tap(p.id, { seen: true, reactionMs: 5000 }); }
  }
  assert.equal(quick.score, 1000, 'second every time');
  for (const p of ps.slice(0, 4)) assert.ok(p.score > quick.score, 'one real bingo beats it');
});

test('silent mode keeps passing after bingo and shows only who has tapped', () => {
  const { room, ps, host } = game(4, { silent: true });
  toPlay(room, host);
  giveSet(room, ps[0].id);
  room.tap(ps[0].id, {});
  assert.equal(room.phase, 'play');
  assert.deepEqual(room.view(ps[1].id).claim!.tapped, [ps[0].id]);
  tick(7000);
  assert.ok(room.view(host).passes > 0);
  ps.slice(1).forEach((p) => room.tap(p.id, { seen: true, reactionMs: 5000 }));
  assert.equal(room.phase, 'roundEnd');
  assert.equal(room.view(host).result!.cards.length, 4);
});

test('when the host leaves, the next person who joined becomes host', () => {
  const { room, joined: ps, host } = game();
  room.leave(host);
  assert.equal(room.hostId, ps[1].id);
  toPlay(room, ps[1].id);
  room.disconnected(ps[1].id);
  tick(5000); room.rejoin(ps[1].token);
  tick(20000); assert.equal(room.hostId, ps[1].id, 'a quick reconnect keeps the host');
  room.disconnected(ps[1].id);
  tick(TIMING.hostGrace + 100); assert.equal(room.hostId, ps[2].id);
});

test('a host sharing the invite in another app for two minutes stays host', () => {
  const room = new Room('TEST', () => {}, () => {});
  const a = room.join('A');
  room.disconnected(a.id);
  tick(60_000); room.join('B');
  tick(60_000); room.rejoin(a.token);
  assert.equal(room.hostId, a.id);
});

test('everyone gets a chair of their own, spread out, and keeps it', () => {
  const { room, joined } = game(8);
  assert.deepEqual(joined.map((p) => p.seat), [0, 4, 2, 6, 1, 5, 3, 7]);
  assert.throws(() => room.join('Ninth'), /full/);
  room.leave(joined[2].id);
  assert.equal(room.join('Late').seat, 2);
});

test('you can move to an empty chair between rounds, and chits then follow the new seating', () => {
  const { room, joined, host } = game(3);              // chairs 0, 4, 2
  const [a, b, c] = joined;
  room.sit(a.id, 5);
  assert.equal(a.seat, 5);
  assert.throws(() => room.sit(b.id, 2), /took that seat/);
  room.sit(b.id, 99); room.sit(b.id, 'x'); assert.equal(b.seat, 4);
  toPlay(room, host);
  assert.deepEqual(room.view(host).order, [c.id, b.id, a.id]);
  assert.throws(() => room.sit(c.id, 0), /round is over/);
  const late = room.join('Late');
  room.sit(late.id, 7);                                // only watching, so free to move
  assert.equal(late.seat, 7);
});

test('mascots: you get the one you ask for, nobody shares, and bots are robots', () => {
  const room = new Room('TEST', () => {}, () => {});
  const a = room.join('A', 'tiger'), b = room.join('B', 'tiger'), c = room.join('C', 'nonsense');
  room.addBot(a.id);
  assert.equal(a.mascot, 'tiger');
  assert.equal(new Set(room.players.map((p) => p.mascot)).size, 4);
  assert.match(room.players[3].mascot, /^bot\d$/);
  assert.throws(() => room.changeMascot(b.id, 'tiger'), /already/);
  const other = c.mascot === 'fox' ? 'owl' : 'fox';
  if (b.mascot !== other) { room.changeMascot(c.id, other); assert.equal(c.mascot, other); }
  room.start(a.id);
  assert.throws(() => room.changeMascot(a.id, a.mascot), /between rounds/);
});

test('one group photo for each round, gone when the next game starts or settings open', () => {
  const { room, ps, host } = game(3, { rounds: 2 });
  for (let round = 1; round <= 2; round++) {
    if (round === 1) toPlay(room, host); else { room.next(host); tick(TIMING.pick + room.settings.lookSeconds * 1000); }
    giveSet(room, ps[1].id);
    room.tap(ps[1].id, {});
    tick(TIMING.bingoWindow);
    const v = room.view(host);
    assert.equal(v.photos.length, round);
    assert.equal(v.photos[round - 1].people.length, 3);
    assert.equal(v.photos[round - 1].people.find((p) => p.won)!.name, ps[1].name);
    assert.equal(v.players.find((p) => p.id === ps[1].id)!.gained, 600);
  }
  room.next(host);
  assert.equal(room.phase, 'gameEnd');
  assert.equal(room.view(host).photos.length, 2);
  room.toLobby(host);
  assert.equal(room.view(host).photos.length, 0);
});

test('arriving while chits are being grabbed deals you into that round; later, you watch until the next', () => {
  const { room, host } = game(4);
  room.start(host);
  tick(1000);
  const early = room.join('Early');
  assert.equal(room.view(early.id).pick!.total, 20);
  tick(TIMING.pick + room.settings.lookSeconds * 1000);
  assert.equal(room.phase, 'play');
  assert.equal(early.hand.length, 4);
  assert.deepEqual(room.view(host).order, [...room.players].sort((a, b) => a.seat - b.seat).map((p) => p.id));
  const late = room.join('Late');
  const seen = room.view(late.id);
  assert.equal(seen.hand.length, 0);
  assert.ok(seen.players.find((p) => p.id === late.id)!.seat >= 0);
  assert.ok(!seen.order.includes(late.id));
});

test('a dropped player is covered by the computer and can come back', () => {
  const { room, ps, host } = game();
  toPlay(room, host);
  room.disconnected(ps[0].id);
  tick(2500);
  assert.notEqual(room.view(ps[1].id).turn!.playerId, ps[0].id);
  assert.equal(room.rejoin(ps[0].token), ps[0]);
  room.leave(ps[3].id);
  giveSet(room, ps[1].id);
  room.tap(ps[1].id, {});
  tick(TIMING.bingoWindow);
  assert.equal(room.phase, 'roundEnd');
  assert.ok(!room.players.includes(ps[3]));
});

test('custom decks: cleaned up, checked, and only the host can add them', () => {
  const { room, ps, host } = game();
  assert.throws(() => room.saveDeck(ps[1].id, { name: 'x', words: ['a', 'b', 'c'] }), /host/);
  assert.throws(() => room.saveDeck(host, { name: 'x', words: ['a', 'A ', ''] }), /at least 3/);
  const deckId = room.saveDeck(host, { name: 'Friends', words: ['Riya', 'riya', 'Aman', 'Zoya', 'Dev', 'Isha'] });
  room.changeSettings(host, { deckId });
  toPlay(room, host);
  assert.equal(new Set(ps.flatMap((p) => p.hand.map((c) => c.word))).size, 5);
});

for (const mode of ['single', 'multi'] as const) for (const silent of [false, true]) {
  test(`a whole game finishes, with no chit lost (${mode}, silent ${silent})`, () => {
    const room = new Room('BOTS', () => {}, () => {});
    const me = room.join('Me');
    for (let i = 0; i < 3; i++) room.addBot(me.id);
    room.changeSettings(me.id, { mode, silent, rounds: 3 });
    room.start(me.id);
    for (let guard = 0; room.phase !== 'gameEnd' && guard < 5000; guard++) {
      tick(1000);
      if (room.phase === 'play') assert.equal(room.players.reduce((s, p) => s + p.hand.length, 0), 16);
      if (room.phase === 'roundEnd') room.next(me.id);
    }
    assert.equal(room.phase, 'gameEnd');
    assert.equal(room.view(me.id).final!.roundsPlayed, 3);
  });
}

test('pausing stops the turn for as long as it takes, then gives that player their full time', () => {
  const { room, ps, host } = game();
  toPlay(room, host);
  tick(4000);
  assert.throws(() => room.pause(ps[1].id), /Only the host/);
  room.pause(host);
  tick(10 * 60_000);
  room.pass(ps[0].id, ps[0].hand[0].id); room.tap(ps[1].id, {});
  let v = room.view(ps[1].id);
  assert.equal(v.turn!.playerId, ps[0].id);
  assert.equal(v.passes, 0);
  assert.equal(ps[1].score, 0, 'hitting Bingo while paused costs nothing');
  assert.deepEqual(v.pause, { msLeft: null });

  assert.throws(() => room.resume(ps[1].id), /Only the host/);
  room.resume(host);
  assert.equal(room.view(host).pause!.msLeft, TIMING.getReady);
  tick(TIMING.getReady - 200); assert.ok(room.view(host).pause);
  tick(200);
  v = room.view(host);
  assert.equal(v.pause, null);
  assert.equal(v.turn!.msLeft, 5000);
  tick(4900); assert.equal(room.view(host).turn!.playerId, ps[0].id);
  tick(600); assert.equal(room.view(host).turn!.playerId, ps[1].id);
});

test('pausing while chits are grabbed or read keeps the time that was left', () => {
  const { room, ps, host } = game();
  room.start(host);
  tick(5000);
  room.pause(host);
  tick(60_000);
  room.pick(ps[0].id, 0);
  assert.equal(room.view(host).pick!.taken.length, 0);
  assert.equal(room.view(host).pick!.msLeft, TIMING.pick - 5000);
  room.resume(host); tick(TIMING.getReady);
  tick(TIMING.pick - 5100); assert.equal(room.phase, 'pick');
  tick(100); assert.equal(room.phase, 'open');
  tick(3000);
  room.pause(host); tick(60_000);
  assert.equal(room.view(host).openMsLeft, 7000);
  room.resume(host); tick(TIMING.getReady + 6900); assert.equal(room.phase, 'open');
  tick(100); assert.equal(room.phase, 'play');
});

test('bots stop too, and pressing Pause again during the countdown keeps the game stopped', () => {
  const { room, host } = game(1);
  for (let i = 0; i < 3; i++) room.addBot(host);
  toPlay(room, host);
  tick(5400); // my turn runs out; a bot is next
  room.pause(host);
  const { passes } = room.view(host);
  tick(60_000); assert.equal(room.view(host).passes, passes);
  room.resume(host); tick(1000); room.pause(host);
  tick(60_000);
  assert.deepEqual(room.view(host).pause, { msLeft: null });
  assert.equal(room.view(host).passes, passes);
  room.resume(host); tick(TIMING.getReady + 2300);
  assert.ok(room.view(host).passes > passes || room.phase !== 'play', 'the bot passed one on, or called bingo');
});

test('no pausing once bingo is called; in silent mode a pause does not count as slow tapping', () => {
  const loud = game();
  toPlay(loud.room, loud.host);
  giveSet(loud.room, loud.ps[2].id);
  loud.room.tap(loud.ps[2].id, {});
  assert.throws(() => loud.room.pause(loud.host), /just called bingo/);

  const { room, ps, host } = game(3, { silent: true });
  toPlay(room, host);
  giveSet(room, ps[0].id);
  room.tap(ps[0].id, {});
  tick(1000);
  room.pause(host); tick(5 * 60_000); room.resume(host); tick(TIMING.getReady);
  room.tap(ps[1].id, { seen: true, reactionMs: 400_000 });
  assert.equal(room.phase, 'play', 'the time to tap was held as well');
  room.tap(ps[2].id, { seen: true, reactionMs: 400_000 });
  assert.equal(room.phase, 'roundEnd');
  assert.ok(room.view(host).result!.rows[1].timeMs! <= 1100);
});

test('a paused game survives people leaving: they can come back, and a new host can carry on', () => {
  const { room, joined: [host, second, third] } = game();
  toPlay(room, host.id);
  room.pause(host.id);
  room.disconnected(third.id);
  tick(5 * 60_000);
  assert.equal(room.view(host.id).passes, 0);
  assert.equal(room.rejoin(third.token), third);
  assert.ok(room.view(third.id).pause);
  assert.equal(third.hand.length, 4);

  room.leave(host.id);
  assert.equal(room.view(second.id).players.find((p) => p.id === host.id)!.left, true);
  assert.equal(room.view(second.id).hostId, second.id);
  room.resume(second.id); tick(TIMING.getReady);
  assert.equal(room.view(second.id).pause, null);

  // Ending a paused game leaves nothing stuck for the next one.
  room.pause(second.id); room.end(second.id);
  assert.equal(room.phase, 'gameEnd');
  assert.equal(room.view(second.id).pause, null);
  toPlay(room, second.id);
});

test('everybody drops out of a paused game and one comes back', () => {
  const { room, ps, host } = game(3);
  toPlay(room, host);
  room.pause(host);
  for (const p of ps) room.disconnected(p.id);
  tick(60_000);
  const back = ps.find((p) => p.id !== host)!;
  room.rejoin(back.token);
  assert.equal(room.view(back.id).hostId, back.id);
  assert.deepEqual(room.view(back.id).pause, { msLeft: null });
  room.resume(back.id); tick(TIMING.getReady + 20_000);
  assert.ok(room.view(back.id).passes > 0);
});

test('every round brings a new category, and nothing comes back while others are unplayed', () => {
  const { room, host } = game(4, { rounds: 30 });
  const seen: string[] = [];
  for (let i = 0; i < 12; i++) {
    playRound(room, host);
    seen.push(...room.view(host).categories);
    const next = room.settings.deckId;
    assert.ok(!seen.includes(room.decks.find((d) => d.id === next)!.name), 'the next one is already chosen, and new');
  }
  assert.equal(seen[0], 'Fruits', 'the first round uses what the host chose');
  assert.equal(new Set(seen).size, 12);
});

test('many categories: each round gets a fresh set for everyone', () => {
  const { room, host } = game(5, { mode: 'multi', rounds: 30 });
  const seen: string[] = [];
  for (let i = 0; i < 6; i++) { playRound(room, host); assert.equal(room.view(host).categories.length, 5); seen.push(...room.view(host).categories); }
  assert.equal(new Set(seen).size, 30);
});

test('between rounds the host can choose the next category, and the rest of the settings stay', () => {
  const { room, ps, host } = game(4);
  room.start(host);
  assert.throws(() => room.changeSettings(host, { deckId: 'birds' }), /when this round is over/);
  assert.throws(() => room.surprise(host), /when this round is over/);
  tick(TIMING.pick + room.settings.lookSeconds * 1000);
  giveSet(room, ps[1].id); room.tap(ps[1].id, {}); tick(TIMING.bingoWindow);
  assert.throws(() => room.changeSettings(ps[1].id, { deckId: 'birds' }), /Only the host/);
  assert.throws(() => room.surprise(ps[1].id), /Only the host/);
  room.changeSettings(host, { deckId: 'birds', cardsEach: 6, rounds: 1, mode: 'multi', turnSeconds: 15 });
  assert.equal(room.settings.deckId, 'birds');
  assert.deepEqual([room.settings.cardsEach, room.settings.rounds, room.settings.mode, room.settings.turnSeconds], [4, 5, 'single', 5]);
  assert.equal(room.view(ps[1].id).settings.deckId, 'birds', 'everyone sees what is next');
  const own = room.saveDeck(host, { name: 'Our gang', words: ['Riya', 'Aman', 'Zoya', 'Dev', 'Isha'] });
  room.changeSettings(host, { deckId: own });
  room.next(host);
  assert.deepEqual(room.view(host).categories, ['Our gang']);
});

test('surprise me never repeats what is chosen now, and the host can switch new categories off', () => {
  const { room, host } = game(4, { rounds: 30 });
  playRound(room, host);
  for (let i = 0; i < 50; i++) { const was = room.settings.deckId; room.surprise(host); assert.notEqual(room.settings.deckId, was); assert.notEqual(room.settings.deckId, 'fruits'); }
  room.changeSettings(host, { freshDecks: false, deckId: 'fruits' });
  for (let i = 0; i < 3; i++) { playRound(room, host); assert.deepEqual(room.view(host).categories, ['Fruits']); }
  room.changeSettings(host, { freshDecks: true });
  assert.notEqual(room.settings.deckId, 'fruits', 'switching it on takes effect straight away');
});

test('choosing more categories than needed: they take turns', () => {
  const many = ['fruits', 'birds', 'colours', 'flowers', 'vehicles', 'languages'];
  const { room, host } = game(3, { mode: 'multi', freshDecks: false, deckIds: many, rounds: 30 });
  playRound(room, host); const first = room.view(host).categories;
  playRound(room, host); const second = room.view(host).categories;
  assert.equal(new Set([...first, ...second]).size, 6);
});

test('someone joins a many-categories game: there is a category for them too', () => {
  const { room, host } = game(5, { mode: 'multi' });
  room.start(host);
  tick(1000);
  const early = room.join('Early');
  assert.ok(room.view(early.id).order.includes(early.id), 'dealt in while chits are still being grabbed');
  assert.equal(room.view(early.id).categories.length, 6);
  tick(TIMING.pick + room.settings.lookSeconds * 1000);
  giveSet(room, host); room.tap(host, {}); tick(TIMING.bingoWindow);
  room.join('Late');
  assert.equal(room.view(host).startProblem, null);
  room.next(host);
  assert.equal(room.view(host).order.length, 7);

  // When the host chooses for themselves, they are told, instead of someone quietly being left out.
  const own = game(5, { mode: 'multi', freshDecks: false });
  playRound(own.room, own.host);
  own.room.join('Late');
  assert.throws(() => own.room.next(own.host), /Choose 1 more/);
  own.room.changeSettings(own.host, { deckIds: [...own.room.settings.deckIds, 'birds'] });
  own.room.next(own.host);
  assert.equal(own.room.view(own.host).order.length, 6);
});

test('festive wear: your own choice at any moment, kept in the photo, and bots dress like the host', () => {
  const { room, ps, host } = game(3);
  const guest = ps.find((p) => p.id !== host)!;
  room.addBot(host);
  const worn = (pid: string) => room.view(host).players.find((p) => p.id === pid)!.wear, bot = room.players[3].id;
  assert.equal(worn(host), '');
  toPlay(room, host);
  room.dressUp(host, 'santa');
  assert.equal(worn(host), 'santa'); assert.equal(worn(bot), 'santa'); assert.equal(worn(guest.id), '');
  room.dressUp(guest.id, 'party'); room.dressUp(guest.id, '<img>');
  assert.equal(worn(guest.id), '', 'anything unknown takes it off');
  giveSet(room, host); room.tap(host, {}); tick(TIMING.bingoWindow);
  room.dressUp(host, '');
  assert.equal(room.view(host).photos[0].people.filter((p) => p.wear === 'santa').length, 2);
  assert.equal(worn(bot), '');
  assert.equal(room.join('Late', 'fox', 'antlers').wear, 'antlers');
});

test('a sip or a bite: when the chits are elsewhere, at a human pace, and never instead of playing', () => {
  const { room, ps, host, events } = game();
  const treats = () => events.filter((e) => e.type === 'treat').length;
  room.start(host);
  room.treat(ps[1].id, 'sip'); assert.equal(treats(), 0, 'busy grabbing');
  tick(TIMING.pick + room.settings.lookSeconds * 1000);
  room.treat(ps[0].id, 'sip'); assert.equal(treats(), 0, 'your turn: pass a chit');
  room.treat(ps[1].id, 'sip'); room.treat(ps[1].id, 'bite'); room.treat(ps[2].id, 'poison');
  assert.deepEqual(events.filter((e) => e.type === 'treat'), [{ type: 'treat', playerId: ps[1].id, kind: 'sip' }]);
  room.pause(host); tick(5000); room.treat(ps[1].id, 'bite'); assert.equal(treats(), 1);
  room.resume(host); tick(TIMING.getReady);
  for (let i = 0; i < 3; i++) { room.treat(ps[3].id, 'bite'); tick(TIMING.treat); }
  assert.equal(treats(), 4);
  assert.ok(ps.every((p) => p.score === 0));
  room.end(host);
  assert.deepEqual(room.view(host).final!.awards.at(-1), { title: 'Here for the snacks', name: ps[3].name, detail: '3 sips and bites' });
});

test('between rounds the host can take everyone to another place, and each photo keeps its own', () => {
  const { room, ps, host } = game(4, { rounds: 4 });
  room.start(host);
  assert.throws(() => room.changeSettings(host, { room: 'beach' }), /when this round is over/);
  tick(TIMING.pick + room.settings.lookSeconds * 1000);
  assert.throws(() => room.changeSettings(host, { room: 'beach' }), /when this round is over/);
  giveSet(room, host); room.tap(host, {});
  assert.throws(() => room.changeSettings(host, { room: 'beach' }), /when this round is over/, 'not while everyone is racing to tap');
  tick(TIMING.bingoWindow);
  assert.throws(() => room.changeSettings(ps[1].id, { room: 'beach' }), /Only the host/);

  const category = room.settings.deckId, chairs = room.players.map((p) => p.seat);
  room.changeSettings(host, { room: 'beach' });
  for (const p of ps) assert.equal(room.view(p.id).settings.room, 'beach', 'everyone goes');
  assert.equal(room.settings.deckId, category, 'the next category is still the same');
  assert.deepEqual(room.players.map((p) => p.seat), chairs, 'and so are the chairs');
  assert.equal(room.view(host).photos[0].room, 'cabin', 'the photo was taken before they left');
  room.changeSettings(host, { room: 'moon' as RoomId });
  assert.equal(room.settings.room, 'beach', 'no such place');

  playRound(room, host); playRound(room, host);
  room.changeSettings(host, { room: 'attic' });
  playRound(room, host);
  assert.deepEqual(room.view(host).photos.map((p) => p.room), ['cabin', 'beach', 'beach', 'attic']);
  room.next(host);
  assert.equal(room.phase, 'gameEnd');
  assert.equal(mainPlace(room.view(host).photos), 'beach');
  assert.throws(() => room.changeSettings(host, { room: 'cabin' }), /when this round is over/);
  room.start(host); // another game begins where the last one ended
  assert.equal(room.settings.room, 'attic');
  assert.deepEqual(room.view(host).photos, []);
});

test('the final picture is set where most rounds were played, or in the first of those that are level', () => {
  const after = (...rooms: RoomId[]) => mainPlace(rooms.map((room, i): Photo => ({ round: i + 1, game: 'chits' as const, room, winner: '', setName: '', people: [] })));
  assert.equal(after('cabin', 'cabin', 'cabin'), 'cabin');
  assert.equal(after('cabin', 'beach', 'beach'), 'beach');
  assert.equal(after('rooftop', 'beach', 'attic', 'cabin'), 'rooftop', 'all different: the first one');
  assert.equal(after('cabin', 'beach', 'attic', 'attic', 'beach'), 'beach', 'two are level: the earlier of the two');
  assert.equal(after('beach', 'cabin', 'beach', 'cabin'), 'beach');
  assert.equal(after('cabin', 'beach', 'cabin', 'beach', 'beach'), 'beach', 'coming back counts');
  assert.equal(after(), undefined);
});

test('new place every round: nowhere twice while there are places left, and the host can still choose', () => {
  const { room, ps, host } = game(3, { rounds: 14, freshPlaces: true });
  for (let i = 0; i < 10; i++) playRound(room, host);
  assert.equal(new Set(room.view(host).photos.map((p) => p.room)).size, 10, 'ten rounds in ten places');
  assert.equal(room.settings.room, 'cabin', 'after all of them, the one they left longest ago');
  room.changeSettings(host, { room: 'rooftop' });
  playRound(room, host);
  assert.equal(room.view(host).photos[10].room, 'rooftop', 'the host chose this one');
  assert.notEqual(room.settings.room, 'rooftop');
  room.changeSettings(host, { freshPlaces: false, room: 'attic' });
  playRound(room, host);
  assert.equal(room.settings.room, 'attic', 'switched off: we stay');
  room.changeSettings(host, { freshPlaces: true });
  assert.notEqual(room.settings.room, 'attic', 'switched on again: off we go');
  const next = room.settings.room;
  room.changeSettings(host, { freshPlaces: false }); room.changeSettings(host, { freshPlaces: true });
  assert.equal(room.settings.room, next, 'they have only just been taken there, so there is no need to move again');
  playRound(room, host); playRound(room, host);
  assert.equal(room.view(host).result!.isLast, true);
  assert.equal(room.settings.room, room.view(host).photos[13].room, 'nobody moves after the last round');
  assert.throws(() => room.surprise(ps[1].id, 'place'), /Only the host/);
});

test('surprise me for the place: somewhere new, and the words stay', () => {
  for (let i = 0; i < 40; i++) {
    const { room, host } = game(3, { rounds: 5 });
    playRound(room, host); room.changeSettings(host, { room: 'beach' }); playRound(room, host);
    const words = room.settings.deckId;
    room.surprise(host, 'place');
    assert.ok(!['cabin', 'beach'].includes(room.settings.room), room.settings.room);
    assert.equal(room.settings.deckId, words);
    const place = room.settings.room;
    room.surprise(host);
    assert.equal(room.settings.room, place, 'and the other way round');
    assert.notEqual(room.settings.deckId, words);
  }
});

for (const cards of [false, true]) {
  const name = cards ? 'Last Card' : 'Pass the Chits';
  const two = (n = 4, more: Partial<Settings> = {}) => {
    const g = game(n, cards ? { game: 'cards', ...more } : more);
    g.room.changeSettings(g.host, cards ? { cards: { ...g.room.settings.cards, rounds: 2, ...(more.cards ?? {}) } } : { rounds: 2, ...more });
    return g;
  };
  /** A whole round, won by this player. */
  const round = (room: Room, host: string, winner = host) => {
    if (!cards) return playRound(room, host, winner);
    if (room.phase === 'roundEnd') room.next(host); else room.start(host);
    finish(room, winner);
  };
  const finish = (room: Room, winner: string) => {
    if (!cards) { tick(TIMING.pick + room.settings.lookSeconds * 1000); giveSet(room, winner); room.tap(winner, {}); tick(TIMING.bingoWindow); }
    else {
      tick(TIMING.deal);
      const t = (room as any).table, top = t.pile.at(-1), hand = t.hands.get(winner);
      t.at = t.order.indexOf(winner); t.owed = null; t.drawnId = null; t.colour = 'red';
      t.pack.unshift(...hand.splice(0)); const i = t.pack.findIndex((c: any) => c.colour === 'red' && c.kind === '5' && c !== top); hand.push(...t.pack.splice(i, 1));
      room.card(winner, { do: 'play', id: hand[0].id }); tick(TIMING.over);
    }
    assert.equal(room.phase, 'roundEnd');
  };

  test(`${name}: one more round, asked for while the last one is running`, () => {
    const { room, host, ps, events } = two();
    room.start(host);
    assert.equal(room.view(host).rounds, 2);
    room.more(host); // this isn't the last round yet
    assert.equal(room.view(host).rounds, 2);
    finish(room, host); room.next(host);
    assert.throws(() => room.more(ps.find((p) => p.id !== host)!.id), /host/i);
    room.more(host);
    assert.equal(room.view(host).rounds, 3);
    room.more(host); // pressed twice, or too late: one is enough
    assert.equal(room.view(host).rounds, 3);
    assert.equal(events.filter((e) => e.type === 'more').length, 1);
    finish(room, host);
    assert.equal(room.view(host).result!.isLast, false);
    round(room, host);
    assert.equal(room.view(host).result!.isLast, true);
    room.next(host);
    assert.equal(room.view(host).final!.roundsPlayed, 3);
    assert.equal(room.view(host).photos.length, 3);
    // the next game is as long as the settings say
    room.start(host);
    assert.equal(room.view(host).rounds, 2);
  });

  test(`${name}: one more round after the last one, again and again, with points and photos kept`, () => {
    const { room, host } = two();
    round(room, host); round(room, host);
    for (let n = 3; n <= 5; n++) {
      const scores = room.view(host).players.map((p) => p.score);
      assert.equal(room.view(host).result!.isLast, true);
      room.more(host);
      assert.deepEqual([room.phase, room.view(host).result!.isLast, room.view(host).rounds], ['roundEnd', false, n]);
      room.changeSettings(host, { room: 'beach' }); // the usual choices between rounds are there
      assert.deepEqual(room.view(host).players.map((p) => p.score), scores);
      round(room, host);
      assert.equal(room.view(host).photos.length, n);
      assert.equal(room.view(host).round, n);
    }
  });

  test(`${name}: one more round when the winner is already on the screen, or the game was broken off`, () => {
    const { room, host } = two();
    round(room, host); round(room, host); room.next(host);
    assert.equal(room.phase, 'gameEnd');
    const before = room.view(host).final!.standings;
    room.more(host);
    assert.deepEqual([room.phase, room.view(host).final, room.view(host).rounds, room.view(host).photos.length], ['roundEnd', null, 3, 2]);
    round(room, host);
    assert.equal(room.view(host).round, 3);
    assert.ok(room.view(host).players.find((p) => p.id === host)!.score > before[0].score);
    room.more(host); room.next(host); room.end(host); // in the middle of round 4
    assert.deepEqual([room.phase, room.view(host).final!.roundsPlayed], ['gameEnd', 3]);
    room.more(host);
    assert.deepEqual([room.phase, room.view(host).round, room.view(host).result!.isLast], ['roundEnd', 3, false]);
    round(room, host);
    assert.deepEqual([room.view(host).round, room.view(host).photos.length], [4, 4]);
    room.next(host); room.start(host); room.end(host); // nothing finished, so there is nothing to go on with
    room.more(host);
    assert.equal(room.phase, 'gameEnd');
    room.toLobby(host); room.more(host);
    assert.equal(room.phase, 'lobby');
  });

  test(`${name}: one more round in a game for points`, () => {
    const g = game(4, cards ? { game: 'cards' } : {}), { room, host } = g;
    room.changeSettings(host, cards ? { cards: { ...room.settings.cards, endBy: 'points', targetScore: 100 } } : { endBy: 'points', targetScore: 500 });
    room.start(host);
    room.more(host); // nobody knows yet whether this is the last one
    assert.equal(room.view(host).rounds, null);
    finish(room, host);
    for (let i = 0; !room.view(host).result!.isLast && i < 20; i++) round(room, host);
    const n = room.view(host).round;
    room.more(host);
    assert.equal(room.view(host).result!.isLast, false);
    round(room, host);
    assert.deepEqual([room.view(host).round, room.view(host).result!.isLast], [n + 1, true]);
  });
}

test('one more round brings a new category and a new place when the game chooses them', () => {
  const { room, host } = game(4, { rounds: 1, freshDecks: true, freshPlaces: true });
  playRound(room, host);
  const { deckId, room: place } = room.settings;
  room.more(host);
  assert.notEqual(room.settings.deckId, deckId); assert.notEqual(room.settings.room, place);
  playRound(room, host); room.next(host);
  const next = { deckId: room.settings.deckId, room: room.settings.room };
  room.more(host);
  assert.equal(room.settings.deckId, next.deckId, 'already chosen when the game ended');
  assert.notEqual(room.settings.room, next.room);
});
