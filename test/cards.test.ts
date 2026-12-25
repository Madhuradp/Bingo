import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { CARD_RULES, COLOURS, wholePack, worth, type CardEvent, type CardRules, type Colour, type Kind, type PlayCard } from '../shared/cards.ts';
import type { RoomEvent, Settings } from '../shared/types.ts';
import { CardRound } from '../server/cards.ts';
import { Room, TIMING } from '../server/room.ts';

let n = 0;
/** "red 5", "blue draw2" or "wild4" */
const card = (text: string): PlayCard => { const [a, b] = text.split(' '); return { id: `c${n++}`, colour: b ? (a as Colour) : null, kind: (b ?? a) as Kind }; };
/** A round where we know everything: the hands (first player first), the card on the table and what comes next from the pack. */
function round(hands: string[][], top: string, pack: string[] = [], rules: Partial<CardRules> = {}) {
  const size = hands[0].length, order = hands.map((_, i) => 'ABCDEFGH'[i]), events: CardEvent[] = [];
  assert.ok(hands.every((h) => h.length === size));
  const dealt = Array.from({ length: size }, (_, i) => hands.map((h) => card(h[i]))).flat();
  const r = new CardRound(order, 0, { ...CARD_RULES, ...rules, startCards: size }, (e) => events.push(e), [...pack.map(card), ...Array.from({ length: 0 }, () => card('red 1'))].reverse().concat(card(top), dealt.reverse()));
  const find = (pid: string, text: string) => r.hand(pid).find((c) => `${c.colour ? c.colour + ' ' : ''}${c.kind}` === text)!.id;
  return { r, events, find, put: (pid: string, text: string, wish?: { colour?: Colour; withId?: string }) => r.play(pid, find(pid, text), wish), count: () => order.map((p) => r.hand(p).length).join() };
}
const X = ['red 1', 'red 2', 'red 3'], plenty = Array.from({ length: 30 }, (_, i) => `green ${i % 10}`);

test('the pack has 108 cards: 25 of each colour and 8 wild ones, worth 1240 points', () => {
  const pack = wholePack();
  assert.equal(pack.length, 108);
  for (const c of COLOURS) assert.equal(pack.filter((x) => x.colour === c).length, 25);
  assert.equal(pack.filter((x) => x.kind === '0').length, 4);
  for (const k of ['7', 'skip', 'reverse', 'draw2']) assert.equal(pack.filter((x) => x.kind === k).length, 8);
  assert.equal(pack.filter((x) => !x.colour).length, 8);
  assert.equal(pack.reduce((sum, c) => sum + worth(c), 0), 1240);
});

test('match the colour, the number or the sign; anything else is refused', () => {
  const { r, put, count } = round([['red 5', 'blue 5', 'green 8', 'wild'], [...X, 'blue 9'], [...X, 'blue 1']], 'red 9', plenty);
  assert.deepEqual(r.playable('A').map((c) => c.kind), ['5', 'wild']);
  assert.throws(() => put('A', 'green 8'), /doesn’t fit/);
  assert.throws(() => put('B', 'blue 9'), /not your turn/);
  put('A', 'red 5');
  assert.equal(r.turnId, 'B'); assert.equal(count(), '3,4,4');
  put('B', 'red 1'); put('C', 'blue 1'); // the same number in another colour
  assert.equal(r.colour, 'blue'); assert.equal(r.turnId, 'A');
});

test('skip, reverse and +2, also with only two players', () => {
  const a = round([['red skip', 'red reverse', 'red 3'], X, X, X], 'red 9', plenty);
  a.put('A', 'red skip'); assert.equal(a.r.turnId, 'C');
  a.put('C', 'red 1'); a.put('D', 'red 1'); a.put('A', 'red reverse');
  assert.equal(a.r.turnId, 'D'); assert.equal(a.r.nextId, 'C');
  const b = round([['red draw2', 'red 4', 'red 5'], X, X], 'red 9', plenty);
  b.put('A', 'red draw2');
  assert.equal(b.r.turnId, 'B'); assert.deepEqual(b.r.playable('B'), []);
  assert.throws(() => b.put('B', 'red 1'), /Pick up 2/);
  b.r.take('B'); assert.equal(b.r.turnId, 'C'); assert.equal(b.count(), '2,5,3');
  for (const kind of ['skip', 'reverse']) { const two = round([[`red ${kind}`, 'red 4', 'red 5'], X], 'red 9', plenty); two.put('A', `red ${kind}`); assert.equal(two.r.turnId, 'A'); }
  const d = round([['red draw2', 'red 4', 'red 5'], X], 'red 9', plenty); d.put('A', 'red draw2'); d.r.take('B'); assert.equal(d.r.turnId, 'A');
});

test('the first card counts too', () => {
  assert.equal(round([X, X, X], 'red skip', plenty).r.turnId, 'B');
  const back = round([X, X, X], 'red reverse', plenty).r; assert.equal(back.turnId, 'C'); assert.equal(back.nextId, 'B');
  assert.equal(round([X, X], 'red reverse', plenty).r.turnId, 'B');
  const two = round([X, X, X], 'red draw2', plenty); assert.equal(two.r.owed?.count, 2); two.r.take('A'); assert.equal(two.r.turnId, 'B');
  assert.equal(round([['blue 1', 'green 2', 'red 3'], X, X], 'wild', plenty).r.playable('A').length, 3);
  for (let i = 0; i < 200; i++) assert.notEqual(new CardRound(['A', 'B'], 0, CARD_RULES).top.kind, 'wild4');
});

test('drawing: one card, which you may play at once, but nothing else', () => {
  const { r, put, count } = round([['blue 1', 'blue 2', 'red 3'], X, X], 'red 9', ['blue 4', 'red 7', 'yellow 1', 'green 2']);
  r.draw('A'); // blue 4: doesn't fit
  assert.equal(r.turnId, 'B'); assert.equal(count(), '4,3,3');
  r.draw('B'); // red 7
  assert.equal(r.turnId, 'B'); assert.equal(r.playable('B').length, 1);
  assert.throws(() => put('B', 'red 1'), /you just drew/);
  assert.throws(() => r.draw('B'), /or keep it/);
  put('B', 'red 7'); assert.equal(r.turnId, 'C');
  r.draw('C'); r.draw('A'); assert.equal(count(), '5,3,4'); // both unlucky
});
test('keeping the card you drew ends your turn', () => {
  const { r } = round([X, X], 'red 9', ['red 7']);
  r.draw('A'); r.keep('A'); assert.equal(r.turnId, 'B'); assert.equal(r.hand('A').length, 4);
});

test('a wild card needs a colour, and that colour counts from then on', () => {
  const { r, put } = round([['wild', 'blue 2', 'red 3'], ['green 1', 'red 1', 'red 2'], X], 'red 9', plenty);
  assert.throws(() => put('A', 'wild'), /Choose a colour/);
  put('A', 'wild', { colour: 'green' });
  assert.deepEqual(r.playable('B').map((c) => c.colour), ['green']);
});

test('+4: taking it, doubting an honest one, and catching a bluff', () => {
  const start = (second: string) => { const g = round([['wild4', second, 'blue 3'], X, X], 'red 9', plenty); g.put('A', 'wild4', { colour: 'blue' }); return g; };
  const a = start('red 2'); a.r.take('B'); assert.equal(a.count(), '2,7,3'); assert.equal(a.r.turnId, 'C');
  const honest = start('green 2'); honest.r.doubt('B'); assert.equal(honest.count(), '2,9,3'); assert.equal(honest.r.turnId, 'C');
  const bluff = start('red 2'); bluff.r.doubt('B');
  assert.equal(bluff.count(), '6,3,3'); assert.equal(bluff.r.turnId, 'B'); assert.equal(bluff.r.owed, null); assert.equal(bluff.r.colour, 'blue');
  const said = bluff.events.find((e) => e.type === 'doubted'); assert.ok(said?.type === 'doubted' && said.bluff && said.proof?.kind === '2');
  // the others can't see that it is a bluff
  const v = start('red 2').r.view('C'); assert.deepEqual(Object.keys(v.owed!).sort(), ['byId', 'canAnswer', 'canDoubt', 'count']); assert.equal(v.owed!.canDoubt, false);
});

test('last card: say it before or right after, or be caught for two', () => {
  const start = () => round([['red 5', 'red 6'], ['red 1', 'red 2'], ['red 1', 'red 2']], 'red 9', plenty);
  const good = start(); assert.ok(good.r.canCall('A')); assert.ok(!good.r.canCall('B'));
  good.r.call('A'); good.put('A', 'red 5'); assert.equal(good.r.silentId, null); good.r.catchOut('B'); assert.equal(good.count(), '1,2,2');
  const late = start(); late.put('A', 'red 5'); assert.equal(late.r.silentId, 'A'); late.r.call('A'); late.r.catchOut('B'); assert.equal(late.count(), '1,2,2');
  const caught = start(); caught.put('A', 'red 5'); caught.r.catchOut('A'); assert.equal(caught.r.silentId, 'A'); // not by yourself
  caught.r.catchOut('C'); caught.r.catchOut('B'); assert.equal(caught.count(), '3,2,2'); assert.equal(caught.r.turnId, 'B'); // once is enough, and the turn goes on
  // saying it and then picking up means saying it again next time
  const again = round([['red 5', 'red 6'], X.slice(0, 2)], 'red 9', plenty); again.r.call('A'); again.r.draw('A'); assert.ok(!again.r.called.has('A'));
});

test('going out: a last +2 still makes the next player pick up, and the winner gets what is left', () => {
  const { r, put } = round([['red 5', 'red draw2'], ['blue 9', 'wild'], ['red skip', 'red 2']], 'red 9', plenty);
  r.call('A'); put('A', 'red 5'); r.draw('B'); if (r.turnId === 'B') r.keep('B'); r.draw('C'); if (r.turnId === 'C') r.keep('C');
  put('A', 'red draw2');
  assert.equal(r.winnerId, 'A'); assert.equal(r.hand('B').length, 5); assert.ok(r.held('B') >= 59); assert.equal(r.held('A'), 0);
  assert.deepEqual(r.playable('B'), []); assert.throws(() => r.draw('B'));
});

test('house rule: stacking passes the cards on, and they add up', () => {
  const { r, put, count } = round([['red draw2', 'red 1', 'red 3'], ['blue draw2', 'red 2', 'red 3'], ['wild4', 'red 1', 'red 2'], ['blue draw2', 'red 1', 'red 1']], 'red 9', plenty, { stack: true });
  put('A', 'red draw2'); put('B', 'blue draw2'); put('C', 'wild4', { colour: 'red' });
  assert.equal(r.owed?.count, 8); assert.equal(r.owed?.canDoubt, false);
  assert.deepEqual(r.playable('D'), []); // a +2 can't answer a +4
  r.take('D'); assert.equal(count(), '2,2,2,11'); assert.equal(r.turnId, 'A');
});
test('house rule: keep drawing until something fits', () => {
  const { r, count } = round([['blue 1', 'blue 2'], X.slice(0, 2)], 'red 9', ['blue 4', 'green 7', 'yellow 1', 'red 2', 'red 3'], { drawUntil: true });
  r.draw('A'); assert.equal(count(), '6,2'); assert.equal(r.playable('A')[0].kind, '2'); assert.equal(r.turnId, 'A');
});
test('house rule: jump in with exactly the same card, and the turn goes on from there', () => {
  const start = (jumpIn: boolean) => round([['red 5', 'red 1', 'red 2'], X, ['red 5', 'red 1', 'red 1'], X], 'red 9', plenty, { jumpIn });
  const off = start(false); off.put('A', 'red 5'); assert.throws(() => off.put('C', 'red 5'), /not your turn/);
  const on = start(true); on.put('A', 'red 5'); on.put('C', 'red 5'); assert.equal(on.r.turnId, 'D'); assert.equal(on.count(), '2,3,2,3');
  assert.throws(() => on.put('B', 'red 1'), /not your turn/);
});
test('house rule: a 7 swaps hands, a 0 passes every hand on', () => {
  const seven = round([['red 7', 'red 1', 'red 1'], X, ['blue 1', 'blue 2', 'blue 3']], 'red 9', plenty, { swap: true });
  assert.throws(() => seven.put('A', 'red 7'), /who to swap/); assert.throws(() => seven.put('A', 'red 7', { withId: 'A' }), /who to swap/);
  seven.put('A', 'red 7', { withId: 'C' }); assert.equal(seven.count(), '3,3,2'); assert.equal(seven.r.hand('A')[0].colour, 'blue'); assert.equal(seven.r.turnId, 'B');
  const zero = round([['red 0', 'red 1', 'red 1'], X, ['blue 1', 'blue 2', 'blue 3']], 'red 9', plenty, { swap: true });
  zero.put('A', 'red 0'); assert.equal(zero.count(), '3,2,3'); assert.equal(zero.r.hand('A')[0].colour, 'blue');
  const last = round([['red 7'], ['red 1']], 'red 9', plenty, { swap: true }); last.put('A', 'red 7'); assert.equal(last.r.winnerId, 'A');
});

test('when the pack runs out, the played cards come back, and no card is ever lost', () => {
  for (let i = 0; i < 1500; i++) {
    const size = 2 + (i % 7), flag = (b: number) => ((i >> b) & 1) === 1, order = 'ABCDEFGH'.slice(0, size).split('');
    const r = new CardRound(order, i % size, { ...CARD_RULES, stack: flag(3), drawUntil: flag(4), jumpIn: flag(5), swap: flag(6), startCards: 5 + (i % 6) });
    const all = () => new Set([...order.flatMap((p) => r.hand(p)), ...r.pack, ...r.pile].map((c) => c.id)).size;
    for (let t = 0; t < 40_000 && !r.winnerId; t++) {
      const pid = r.turnId, can = r.playable(pid), dice = Math.random();
      if (r.silentId && dice < 0.3) { if (dice < 0.15) r.catchOut(order.find((p) => p !== r.silentId)!); else r.call(r.silentId); }
      const jumper = order.find((p) => p !== pid && r.playable(p).length);
      if (jumper && dice > 0.6) r.play(jumper, r.playable(jumper)[0].id, { withId: order.find((p) => p !== jumper) });
      else if (r.owed && (!can.length || dice < 0.2)) { if (r.owed.canDoubt && dice < 0.5) r.doubt(pid); else r.take(pid); }
      else if (can.length && dice > 0.08) r.play(pid, can[Math.floor(Math.random() * can.length)].id, { colour: COLOURS[t % 4], withId: order.find((p) => p !== pid) });
      else if (r.drawnId) r.keep(pid); else r.draw(pid);
      assert.equal(all(), 108);
      assert.equal(r.top.id, r.pile.at(-1)!.id);
    }
    assert.ok(r.winnerId, `game ${i} never ended: ${order.map((p) => r.hand(p).length)} pack ${r.pack.length} pile ${r.pile.length} owed ${r.owed?.count} top ${r.top.colour} ${r.top.kind}`);
  }
});

// ---- at the table, with time and bots ----

const trouble: unknown[] = [];
beforeEach(() => { mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 }); mock.method(console, 'error', (e: unknown) => trouble.push(e)); });
afterEach(() => { mock.timers.reset(); mock.restoreAll(); assert.deepEqual(trouble, []); });
const tick = (ms: number) => { for (let i = 0; i < ms; i += 100) mock.timers.tick(100); };
function table(people = 3, bots = 0, cards: Partial<CardRules> = {}, more: Partial<Settings> = {}) {
  const events: RoomEvent[] = [], room = new Room('CARDS', () => {}, (e) => events.push(e));
  const ps = Array.from({ length: people }, (_, i) => room.join('P' + i));
  room.changeSettings(ps[0].id, { game: 'cards', cards: cards as CardRules, ...more });
  for (let i = 0; i < bots; i++) room.addBot(ps[0].id);
  return { room, ps, host: ps[0].id, events };
}

test('two players are enough for cards, three for chits', () => {
  const { room, host } = table(2);
  assert.equal(room.startProblem(), null);
  room.changeSettings(host, { game: 'chits' }); assert.match(room.startProblem()!, /1 more player needed/);
});

test('seven cards each, a first look, then 15 seconds a turn; out of time draws a card and moves on', () => {
  const { room, host } = table(3);
  room.start(host);
  let v = room.view(host);
  assert.equal(v.phase, 'open'); assert.equal(v.cards!.hand.length, 7); assert.equal(v.turn, null);
  tick(TIMING.deal);
  v = room.view(host); assert.equal(v.phase, 'play'); assert.equal(v.turn!.totalMs, 15000);
  const who = v.turn!.playerId, owed = v.cards!.owed; if (owed) return; // then it moves on by itself
  tick(15000 + TIMING.turnGrace);
  v = room.view(host); assert.notEqual(v.turn!.playerId, who); assert.equal(v.players.find((p) => p.id === who)!.cardCount, 8);
});

test('nobody is sent anyone else’s cards', () => {
  const { room, ps, host } = table(4);
  room.start(host); tick(TIMING.deal);
  for (const p of ps) {
    const seen = JSON.stringify(room.view(p.id));
    for (const q of ps) if (q !== p) for (const c of room.view(q.id).cards!.hand) assert.ok(!seen.includes(c.id));
  }
});

test('bots play whole games by themselves with every house rule, and points add up', () => {
  for (let i = 0; i < 24; i++) {
    const f = (b: number) => ((i >> b) & 1) === 1;
    const { room, ps, host, events } = table(1, 1 + (i % 7), { rounds: 2, stack: f(0), drawUntil: f(1), jumpIn: f(2), swap: f(3), turnSeconds: 5 });
    room.start(host);
    for (let round = 1; round <= 2; round++) {
      for (let t = 0; t < 40_000 && room.phase !== 'roundEnd'; t++) {
        // the one person here plays like someone in a hurry
        const v = room.view(ps[0].id), c = v.cards;
        if (c && v.turn?.playerId === ps[0].id && t % 8 === 0) {
          if (c.canCall) room.card(ps[0].id, { do: 'call' });
          if (c.playable.length) room.card(ps[0].id, { do: 'play', id: c.playable[0], colour: 'red', withId: v.order.find((x) => x !== ps[0].id) });
          else room.card(ps[0].id, { do: c.owed ? 'take' : c.drawnId ? 'keep' : 'draw' });
        }
        mock.timers.tick(200);
      }
      const v = room.view(host), rows = v.result!.rows;
      assert.equal(v.phase, 'roundEnd'); assert.equal(v.result!.game, 'cards'); assert.equal(rows[0].left!.length, 0);
      assert.equal(rows[0].points, rows.slice(1).flatMap((x) => x.left!).reduce((sum, c) => sum + worth(c), 0));
      assert.equal(v.cards, null); assert.equal(v.photos.length, round); assert.equal(v.photos[0].game, 'cards');
      assert.equal(v.result!.isLast, round === 2);
      room.next(host);
    }
    const v = room.view(host); assert.equal(v.phase, 'gameEnd'); assert.equal(v.final!.game, 'cards');
    assert.ok(v.final!.awards.some((a) => a.title === 'Card collector' || a.title === 'Merciless'));
    assert.ok(events.some((e) => e.type === 'played') && events.some((e) => e.type === 'drew'));
  }
});

test('a pause stops the cards, and the player gets the full time again', () => {
  const { room, host } = table(3); room.start(host); tick(TIMING.deal);
  if (room.view(host).cards!.owed) tick(TIMING.owed);
  const who = room.view(host).turn!.playerId; tick(9000); room.pause(host); tick(60_000);
  assert.equal(room.view(host).turn!.playerId, who); room.card(who, { do: 'draw' }); assert.equal(room.view(host).players.find((p) => p.id === who)!.cardCount, 7);
  room.resume(host); tick(TIMING.getReady + 200); assert.equal(room.view(host).turn!.playerId, who); assert.ok(room.view(host).turn!.msLeft > 14000);
});

test('whoever drops out is covered by the computer, and gets the cards back on return', () => {
  const { room, ps, host } = table(3); room.start(host); tick(TIMING.deal + 200);
  for (let i = 0; i < 3; i++) { const id = room.view(host).turn?.playerId; if (id === ps[1].id) break; if (id) room.card(id, room.view(id).cards!.owed ? { do: 'take' } : { do: 'draw' }); if (room.view(id!).cards?.drawnId) room.card(id!, { do: 'keep' }); tick(1600); }
  room.disconnected(ps[1].id); tick(6000);
  assert.notEqual(room.view(host).turn?.playerId, ps[1].id);
  assert.ok(room.rejoin(ps[1].token)); assert.ok(room.view(ps[1].id).cards!.hand.length > 0);
});

test('the game can’t be changed in the middle, and the chits keep their own settings', () => {
  const { room, host } = table(3); room.start(host);
  assert.throws(() => room.changeSettings(host, { game: 'chits' }), /round is over/);
  room.end(host); assert.equal(room.phase, 'gameEnd'); room.toLobby(host);
  room.changeSettings(host, { game: 'chits', cards: { startCards: 99, rounds: 0, stack: 'yes' } as unknown as CardRules });
  assert.equal(room.settings.cards.startCards, 10); assert.equal(room.settings.cards.rounds, 1); assert.equal(room.settings.cards.stack, false); assert.equal(room.settings.turnSeconds, 5);
  room.start(host); assert.equal(room.phase, 'pick'); assert.equal(room.view(host).cards, null);
});
