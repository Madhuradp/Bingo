import { DRAWS, fits, wholePack, worth, type CardEvent, type CardRules, type CardsView, type Colour, type PlayCard } from '../shared/cards.ts';
import { GameError, id, shuffle } from './util.ts';

export interface CardStats { drew: number; hit: number; caught: number; spotted: number }

/**
 * One round of Last Card: who holds what, whose turn it is and what they may do.
 * It knows nothing about time or bots. The room asks it for moves and tells everyone what happened.
 */
export class CardRound {
  readonly hands = new Map<string, PlayCard[]>();
  readonly stats = new Map<string, CardStats>();
  pack: PlayCard[];
  pile: PlayCard[] = [];
  colour: Colour | null = null;
  direction: 1 | -1 = 1;
  /** Cards the player whose turn it is has to pick up. `proof`: a card that shows the +4 before it was a bluff. */
  owed: { count: number; byId: string | null; canDoubt: boolean; proof: PlayCard | null } | null = null;
  drawnId: string | null = null;
  /** Said "last card" in time. */
  called = new Set<string>();
  /** Down to one card without a word. */
  silentId: string | null = null;
  winnerId: string | null = null;
  /** Counts everything that ends or restarts somebody's time to think. */
  moves = 0;
  private at = 0;
  private stuck = 0; // turns in a row in which nobody could do anything

  /** `order`: the players, clockwise. `first` is the one who would start. `pack` is only given in tests. */
  constructor(readonly order: string[], first: number, private rules: CardRules, private emit: (e: CardEvent) => void = () => {}, pack?: PlayCard[]) {
    this.pack = pack ?? shuffle(wholePack().map((c) => ({ ...c, id: id() })));
    for (const pid of order) { this.hands.set(pid, []); this.stats.set(pid, { drew: 0, hit: 0, caught: 0, spotted: 0 }); }
    for (let i = 0; i < rules.startCards; i++) for (const pid of order) this.hands.get(pid)!.push(this.pack.pop()!);
    // The first card counts as if the dealer had played it. A +4 goes back into the pack.
    while (this.pack.at(-1)!.kind === 'wild4') { const c = this.pack.pop()!; this.pack.splice(Math.floor(this.pack.length / 2), 0, c); }
    const top = this.pack.pop()!, n = order.length;
    this.pile = [top]; this.colour = top.colour; this.at = first % n;
    if (top.kind === 'skip') this.step(1);
    if (top.kind === 'reverse') { this.direction = -1; this.step(1); } // the dealer goes first
    if (top.kind === 'draw2') this.owed = { count: 2, byId: null, canDoubt: false, proof: null };
  }

  get top() { return this.pile.at(-1)!; }
  get turnId() { return this.order[this.at]; }
  get nextId() { return this.order[this.after(1)]; }
  hand(pid: string) { return this.hands.get(pid) ?? []; }
  private after(steps: number) { const n = this.order.length; return (((this.at + this.direction * steps) % n) + n) % n; }
  private step(steps: number) { this.at = this.after(steps); }

  /** Everything this player could put down right now. */
  playable(pid: string): PlayCard[] {
    const hand = this.hand(pid);
    if (this.winnerId) return [];
    if (pid !== this.turnId) return this.rules.jumpIn && !this.owed ? hand.filter((c) => c.colour && c.colour === this.top.colour && c.kind === this.top.kind) : [];
    if (this.drawnId) return hand.filter((c) => c.id === this.drawnId);
    if (this.owed) return this.rules.stack ? hand.filter((c) => c.kind === 'wild4' || (c.kind === 'draw2' && this.top.kind === 'draw2')) : [];
    return hand.filter((c) => fits(c, this.top, this.colour));
  }
  private mustBe(pid: string) {
    if (this.winnerId || pid !== this.turnId) throw new GameError('It’s not your turn.');
  }

  play(pid: string, cardId: string, wish: { colour?: Colour; withId?: string } = {}) {
    const hand = this.hand(pid), card = hand.find((c) => c.id === cardId), n = this.order.length;
    if (!card || this.winnerId) return;
    const jumped = pid !== this.turnId;
    if (!this.playable(pid).includes(card)) {
      if (jumped) this.mustBe(pid);
      throw new GameError(this.drawnId ? 'Only the card you just drew can go now.' : this.owed ? `Pick up ${this.owed.count} first.` : 'That card doesn’t fit. Match the colour, the number or the sign.');
    }
    if (!card.colour && !wish.colour) throw new GameError('Choose a colour first.');
    const swaps = this.rules.swap && card.kind === '7' && hand.length > 1;
    if (swaps && (!wish.withId || wish.withId === pid || !this.hands.has(wish.withId))) throw new GameError('Choose who to swap with.');

    if (jumped) this.at = this.order.indexOf(pid);
    const before = this.colour, left = hand.filter((c) => c !== card);
    this.hands.set(pid, left);
    this.pile.push(card);
    this.colour = card.colour ?? wish.colour!;
    this.drawnId = null; this.stuck = 0; this.moves++;
    if (this.silentId === pid) this.silentId = null;

    const draws = DRAWS[card.kind] ?? 0, alone = n === 2;
    if (card.kind === 'reverse') this.direction = this.direction === 1 ? -1 : 1;
    const jumps = card.kind === 'skip' || (card.kind === 'reverse' && alone);
    const skipped = jumps ? this.nextId : null;
    this.emit({ type: 'played', playerId: pid, card, colour: card.colour ? null : this.colour, jumped, skipped });

    if (!left.length) {
      // The last card still does its work: whoever is next picks up, and that counts.
      if (draws) { this.step(1); this.give(this.turnId, draws + (this.owed?.count ?? 0), 'owed'); }
      this.owed = null;
      this.winnerId = pid;
      return;
    }
    if (left.length === 1 && !this.called.has(pid)) this.silentId = pid;
    if (swaps) this.trade(pid, wish.withId!);
    if (this.rules.swap && card.kind === '0') this.passHands(pid);

    if (draws) {
      this.stats.get(pid)!.hit += draws;
      // Playing a +4 while you still have the colour is a bluff. An answer to another card never is.
      const proof = card.kind === 'wild4' && !this.owed ? left.find((c) => c.colour === before && before) ?? null : null;
      this.owed = { count: draws + (this.owed?.count ?? 0), byId: pid, canDoubt: card.kind === 'wild4' && !this.owed, proof };
    } else this.owed = null;
    this.step(jumps ? 2 : 1);
    this.tidy();
  }

  /** Take one from the pack, or with the house rule as many as it takes. The last one can be played at once if it fits. */
  draw(pid: string) {
    this.mustBe(pid);
    if (this.owed) return this.take(pid);
    if (this.drawnId) throw new GameError('Play the card you drew, or keep it.');
    const got: PlayCard[] = [];
    let card: PlayCard | undefined;
    do { card = this.pull(); if (card) { got.push(card); this.hand(pid).push(card); } } while (this.rules.drawUntil && card && !fits(card, this.top, this.colour));
    this.moves++; this.called.delete(pid);
    if (got.length) { this.stats.get(pid)!.drew += got.length; this.stuck = 0; this.emit({ type: 'drew', playerId: pid, count: got.length, why: 'turn' }); }
    else if (++this.stuck > this.order.length) return this.giveUp();
    const last = got.at(-1);
    if (last && fits(last, this.top, this.colour)) { this.drawnId = last.id; this.tidy(); } else { this.step(1); this.tidy(); }
  }
  /** Not playing the card just drawn. */
  keep(pid: string) {
    this.mustBe(pid);
    if (!this.drawnId) return;
    this.drawnId = null; this.moves++;
    this.step(1); this.tidy();
  }
  /** Pick up what is owed, and miss the turn. */
  take(pid: string) {
    this.mustBe(pid);
    if (!this.owed) return;
    const { count } = this.owed;
    this.owed = null; this.moves++;
    this.give(pid, count, 'owed');
    this.step(1); this.tidy();
  }
  /** "I don't believe you had no other card": right, and they pick up. Wrong, and it costs two more. */
  doubt(pid: string) {
    this.mustBe(pid);
    const { owed } = this;
    if (!owed?.canDoubt || !owed.byId) return;
    this.owed = null; this.moves++;
    this.emit({ type: 'doubted', playerId: owed.byId, byId: pid, bluff: !!owed.proof, proof: owed.proof });
    if (owed.proof) this.give(owed.byId, owed.count, 'bluff');
    else { this.give(pid, owed.count + 2, 'doubt'); this.step(1); }
    this.tidy();
  }
  /** Is it time for this player to say it? With two cards and one that fits, or with one and nobody has noticed. */
  canCall(pid: string) {
    if (this.winnerId || this.called.has(pid)) return false;
    return this.silentId === pid || (pid === this.turnId && this.hand(pid).length === 2 && this.playable(pid).length > 0);
  }
  call(pid: string) {
    if (!this.canCall(pid)) return;
    this.called.add(pid);
    if (this.silentId === pid) this.silentId = null;
    this.emit({ type: 'called', playerId: pid });
  }
  /** Someone noticed first. */
  catchOut(byId: string) {
    const pid = this.silentId;
    if (!pid || pid === byId || !this.hands.has(byId) || this.winnerId) return;
    this.silentId = null;
    this.stats.get(pid)!.caught++; this.stats.get(byId)!.spotted++;
    this.emit({ type: 'caught', playerId: pid, byId });
    this.give(pid, 2, 'caught');
  }

  /** The points in this player's hand. */
  held(pid: string) { return this.hand(pid).reduce((sum, c) => sum + worth(c), 0); }

  private give(pid: string, count: number, why: 'owed' | 'caught' | 'bluff' | 'doubt') {
    let got = 0;
    for (let card; got < count && (card = this.pull()); got++) this.hand(pid).push(card);
    this.stats.get(pid)!.drew += got;
    this.called.delete(pid);
    this.emit({ type: 'drew', playerId: pid, count: got, why });
  }
  /** The next card. When the pack is empty, everything under the top card is shuffled back in. */
  private pull(): PlayCard | undefined {
    if (!this.pack.length) { this.pack = shuffle(this.pile.slice(0, -1)); this.pile = this.pile.slice(-1); }
    return this.pack.pop();
  }
  /** House rule: a 7 swaps hands with someone. */
  private trade(a: string, b: string) {
    const mine = this.hand(a);
    this.hands.set(a, this.hand(b)); this.hands.set(b, mine);
    this.emit({ type: 'swapped', playerId: a, withId: b });
    this.moved();
  }
  /** House rule: with a 0 everyone passes their cards on. */
  private passHands(pid: string) {
    const n = this.order.length, all = this.order.map((p) => this.hand(p));
    this.order.forEach((p, i) => this.hands.set(p, all[(((i - this.direction) % n) + n) % n]));
    this.emit({ type: 'swapped', playerId: pid, withId: null });
    this.moved();
  }
  /** Whoever gets a single card this way has nothing to say: everyone saw it. */
  private moved() {
    this.silentId = null;
    for (const pid of this.order) if (this.hand(pid).length === 1) this.called.add(pid);
  }
  private tidy() {
    for (const pid of this.called) if (this.hand(pid).length > (pid === this.turnId ? 2 : 1)) this.called.delete(pid);
    if (this.silentId && this.hand(this.silentId).length !== 1) this.silentId = null;
  }
  /** Every card is in somebody's hand and nothing fits. The lightest hand wins. */
  private giveUp() { this.winnerId = [...this.order].sort((a, b) => this.held(a) - this.held(b))[0]; }

  view(pid: string): CardsView {
    const mine = pid === this.turnId, { owed } = this, can = this.playable(pid).map((c) => c.id);
    return {
      hand: this.hand(pid), playable: can, top: this.top, colour: this.colour, direction: this.direction, deckLeft: this.pack.length,
      owed: owed && { count: owed.count, byId: owed.byId, canDoubt: mine && owed.canDoubt, canAnswer: mine && can.length > 0 },
      drawnId: mine ? this.drawnId : null, silentId: this.silentId, called: this.called.has(pid), canCall: this.canCall(pid),
    };
  }
}
