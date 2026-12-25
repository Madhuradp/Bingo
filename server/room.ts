import { randomInt } from 'node:crypto';
import { CARD_RULES, COLOURS, type CardRules, type Colour, type PlayCard } from '../shared/cards.ts';
import { isFestive } from '../shared/festive.ts';
import { MASCOTS, isMascot } from '../shared/mascots.ts';
import { CardRound, type CardStats } from './cards.ts';
import { BUILT_IN_DECKS } from './decks.ts';
import { GameError, between, id, shuffle } from './util.ts';
import {
  BINGO_POINTS, FALSE_TAP_PENALTY, GAME_NAMES, LIMITS, REACTIONS, ROOMS, SEATS, TAP_POINTS, ending, minPlayers,
  type Award, type Deck, type FinalResult, type Phase, type Photo, type RoomEvent, type RoomView, type RoundResult, type Settings,
} from '../shared/types.ts';

// ---- Things you may want to tune after playing with friends (milliseconds) ----
export const TIMING = {
  pick: 15_000,            // time to grab chits off the floor
  turnGrace: 400,          // extra time so a last-moment pass isn't lost to lag
  bingoWindow: 8_000,      // time to tap after someone calls bingo
  silentWindow: 25_000,    // same, in silent mode
  hostGrace: 15_000,       // a host who drops out mid-game has this long to come back
  lobbyGrace: 180_000,     // before a game: long enough to go and share the invite in another app
  falseTapCooldown: 1_500,
  getReady: 3_000,         // after a pause, a moment for everyone to look up
  treat: 2_000,            // nobody drinks faster than this
  // Last Card
  deal: 4_500,             // the cards fly to everyone, and you get a first look at yours
  owed: 1_500,             // when you have to pick up and there is no way out, a moment to take it in
  slip: 4_500,             // time to catch someone who didn't say "last card"
  over: 1_600,             // the last card lands before the points come up
};

/** Something that will happen at a moment on the room's own clock. */
interface Job { due: number; fn: () => void; timer?: NodeJS.Timeout }
interface Card { id: string; word: string; group: string; groupName: string }

export interface Player {
  id: string;
  token: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  left: boolean;           // pressed Leave; the computer finishes the round for them
  score: number;
  seat: number;
  mascot: string;
  wear: string;            // something festive, or ''
  lastTreat: number;
  gained: number | null;
  hand: Card[];
  newCardId: string | null;
  rtt: number;
  // per round
  penalty: number;
  lastFalseTap: number;
  // per game, for awards
  bingos: number;
  lasts: number;
  falseTaps: number;
  reactions: number[];
  treats: number;
  wins: number;            // rounds of Last Card
  cards: CardStats;
}
const noCards = (): CardStats => ({ drew: 0, hit: 0, caught: 0, spotted: 0 });

export { GameError };

const clean = (s: unknown, max: number) =>
  [...String(s ?? '').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
const whole = (v: unknown, lo: number, hi: number, fallback: number) =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v as number))) : fallback;

/** People spread out around the table first, then fill the gaps. */
const SEAT_ORDER = [0, 4, 2, 6, 1, 5, 3, 7];

const BOT_NAMES = ['Chintu', 'Pinky', 'Bablu', 'Guddu', 'Munni', 'Golu', 'Sweety', 'Raju'];

export class Room {
  phase: Phase = 'lobby';
  players: Player[] = [];  // always in joining order
  hostId = '';
  customDecks: Deck[] = [];
  settings: Settings = {
    game: 'chits', cards: { ...CARD_RULES }, room: 'cabin', freshPlaces: false, mode: 'single', deckId: 'fruits',
    deckIds: ['fruits', 'colours', 'flowers', 'vehicles', 'languages'], freshDecks: true,
    cardsEach: 4, turnSeconds: 5, lookSeconds: 10, endBy: 'rounds', rounds: 5, targetScore: 2500,
    silent: false, showCategory: false,
  };
  emptySince: number | null = Date.now();

  private round = 0;
  private order: string[] = [];
  private categories: string[] = [];
  private played: string[] = [];           // every deck used in this room, the latest last
  private deal: Card[] = [];
  private taken = new Map<number, string>();
  private turnIdx = 0;
  private passes = 0;
  private deadline = 0;
  private waiting = false;                 // everybody has gone, so turns stand still
  private stoppedAt: number | null = null; // the host pressed Pause
  private resumeAt: number | null = null;  // ...and then Resume: the game goes on at this moment
  private restart: NodeJS.Timeout | undefined;
  private lost = 0;                        // time spent paused so far
  private claim: { byId: string; at: number; until: number; cards: Card[]; taps: Map<string, number> } | null = null;
  private table: CardRound | null = null;  // a round of Last Card
  private result: RoundResult | null = null;
  private newest: RoundResult | null = null; // the last round that was finished, also while the next one is running
  private extra = 0;                       // rounds added with "One more round"
  private final: FinalResult | null = null;
  private photos: Photo[] = [];
  private main: Job | undefined;           // the one that moves the round along
  private jobs = new Set<Job>();
  private graces = new Map<string, NodeJS.Timeout>();

  constructor(
    readonly code: string,
    private changed: () => void,
    private emit: (e: RoomEvent) => void,
  ) {}

  // ---- the room's own clock ----

  /** In milliseconds, like Date.now(), but it stands still while the game is paused. */
  private now() { return (this.stoppedAt ?? Date.now()) - this.lost; }
  /** Everything timed in a round goes through here, so a pause can hold all of it. */
  private later(ms: number, fn: () => void) {
    const job: Job = { due: this.now() + ms, fn };
    this.jobs.add(job);
    if (this.stoppedAt === null) this.run(job);
    return job;
  }
  private run(job: Job) {
    job.timer = setTimeout(() => {
      this.jobs.delete(job);
      try { job.fn(); } catch (e) { console.error(e); } // trouble in one room must never stop the others
    }, job.due - this.now());
  }
  private cancel(job: Job | undefined) {
    if (!job) return;
    clearTimeout(job.timer);
    this.jobs.delete(job);
  }
  private clearTimers() { this.jobs.forEach((job) => this.cancel(job)); }

  /** Turns, bots and every countdown stop where they are. */
  pause(pid: string) {
    this.requireHost(pid);
    if (this.phase === 'bingo') throw new GameError('Someone just called bingo. You can pause after this round.');
    if (this.idle) return;
    clearTimeout(this.restart);
    this.resumeAt = null;
    if (this.stoppedAt === null) {
      this.stoppedAt = Date.now();
      this.jobs.forEach((job) => clearTimeout(job.timer));
    }
    this.changed();
  }
  resume(pid: string) {
    this.requireHost(pid);
    if (this.stoppedAt === null || this.resumeAt !== null) return;
    this.resumeAt = Date.now() + TIMING.getReady;
    this.restart = setTimeout(() => {
      this.startClock();
      this.beginTurn(); // whoever's turn it is gets the full time again
      this.changed();
    }, TIMING.getReady);
    this.changed();
  }
  private startClock() {
    clearTimeout(this.restart);
    this.resumeAt = null;
    if (this.stoppedAt === null) return;
    this.lost += Date.now() - this.stoppedAt;
    this.stoppedAt = null;
    this.jobs.forEach((job) => this.run(job));
  }

  // ---- people ----

  private find(pid: string) {
    const p = this.players.find((x) => x.id === pid);
    if (!p) throw new GameError('You are no longer in this room.');
    return p;
  }
  private get humans() { return this.players.filter((p) => !p.isBot && p.connected); }
  private get idle() { return this.phase === 'lobby' || this.phase === 'roundEnd' || this.phase === 'gameEnd'; }
  /** The computer is playing this seat: a bot, or someone who dropped out. */
  private auto(p: Player) { return p.isBot || !p.connected; }
  /** Whose turn it is, in either game. */
  private get turnId() { return this.table ? this.table.turnId : this.order[this.turnIdx]; }
  private requireHost(pid: string) {
    if (pid !== this.hostId) throw new GameError('Only the host can do that.');
  }
  private requireIdle() {
    if (!this.idle) throw new GameError('Wait for this round to finish.');
  }

  /** Is anyone else already this mascot? */
  private isTaken(id: string, except?: Player) { return this.players.some((p) => p !== except && p.mascot === id); }
  /** The mascot asked for, or if someone already has it, another that is free. */
  private freeMascot(wish: unknown): string {
    if (isMascot(wish) && !this.isTaken(wish)) return wish;
    const left = MASCOTS.filter((m) => !this.isTaken(m.id));
    return left[randomInt(left.length)].id;
  }
  changeMascot(pid: string, id: unknown) {
    const p = this.find(pid);
    if (!isMascot(id)) return;
    if (this.isTaken(id, p)) throw new GameError('Someone else is already that one.');
    if (!this.idle) throw new GameError('You can change your mascot between rounds.');
    p.mascot = id;
    this.changed();
  }
  /** Put something festive on, or take it off. Fine at any moment: it changes nothing in the game. */
  dressUp(pid: string, wear: unknown) {
    this.find(pid).wear = isFestive(wear) ? wear : '';
    this.changed();
  }
  /** Bots dress like the host. */
  private wearOf(p: Player) { return (p.isBot ? this.players.find((x) => x.id === this.hostId) : p)?.wear ?? ''; }

  private add(name: string, isBot: boolean, wish?: unknown, wear?: unknown): Player {
    if (this.players.length >= LIMITS.maxPlayers) throw new GameError(`This room is full (${LIMITS.maxPlayers} players).`);
    const taken = new Set(this.players.map((p) => p.name.toLowerCase()));
    let unique = name;
    for (let n = 2; taken.has(unique.toLowerCase()); n++) unique = `${name} ${n}`;
    const p: Player = {
      id: id(), token: id() + id(), name: unique, isBot, connected: true, left: false, score: 0,
      seat: SEAT_ORDER.find((n) => !this.players.some((p) => p.seat === n)) ?? SEATS - 1,
      mascot: isBot ? 'bot' + ([0, 1, 2, 3, 4, 5, 6, 7].find((n) => !this.isTaken('bot' + n)) ?? 0) : this.freeMascot(wish),
      wear: isFestive(wear) ? wear : '', lastTreat: 0, gained: null,
      hand: [], newCardId: null, rtt: 100, penalty: 0, lastFalseTap: 0,
      bingos: 0, lasts: 0, falseTaps: 0, reactions: [], treats: 0, wins: 0, cards: noCards(),
    };
    this.players.push(p);
    if (this.phase === 'pick' || this.phase === 'roundEnd' || this.phase === 'gameEnd') this.addCategories();
    return p;
  }

  join(rawName: unknown, mascot?: unknown, wear?: unknown): Player {
    const name = clean(rawName, 14);
    if (!name) throw new GameError('Type your name first.');
    const p = this.add(name, false, mascot, wear);
    if (this.phase === 'pick') this.dealIn(p);
    this.arrived(p);
    return p;
  }

  /** Move to an empty chair. Not in the middle of your own round: chits are travelling chair to chair. */
  sit(pid: string, seat: unknown) {
    const p = this.find(pid);
    if (!Number.isInteger(seat) || (seat as number) < 0 || (seat as number) >= SEATS) return;
    if (!this.idle && this.order.includes(pid)) throw new GameError('You can change seats when this round is over.');
    if (this.players.some((x) => x !== p && x.seat === seat)) throw new GameError('Someone just took that seat.');
    p.seat = seat as number;
    this.changed();
  }

  /** Someone walked in while chits are still being grabbed: toss in more and let them play this round. */
  private dealIn(p: Player) {
    if (this.order.length >= this.capacity()) return;
    this.order = this.bySeat([...this.order, p.id]);
    this.deal = this.makeCards(this.order.length);
    this.deadline = Math.max(this.deadline, this.now() + TIMING.pick / 2);
    this.cancel(this.main);
    this.main = this.later(this.deadline - this.now(), () => this.allPicked());
  }
  /** Chits go round the table chair by chair. */
  private bySeat(ids: string[]) { return [...ids].sort((a, b) => this.find(a).seat - this.find(b).seat); }

  seatFor(token: unknown) {
    return this.players.find((x) => !x.isBot && !x.left && x.token === token) ?? null;
  }

  rejoin(token: unknown): Player | null {
    const p = this.seatFor(token);
    if (!p) return null;
    p.connected = true;
    this.arrived(p);
    return p;
  }

  private arrived(p: Player) {
    clearTimeout(this.graces.get(p.id));
    this.graces.delete(p.id);
    this.emptySince = null;
    const host = this.players.find((x) => x.id === this.hostId);
    if (!host || (!host.connected && !this.graces.has(host.id))) this.hostId = p.id;
    if (this.waiting) { this.waiting = false; this.beginTurn(); }
    this.changed();
  }

  disconnected(pid: string) {
    const p = this.players.find((x) => x.id === pid);
    if (!p || !p.connected) return;
    p.connected = false;
    const wait = this.phase === 'lobby' || pid !== this.hostId ? TIMING.lobbyGrace : TIMING.hostGrace;
    this.graces.set(pid, setTimeout(() => {
      this.graces.delete(pid);
      if (pid === this.hostId) this.passHostOn();
      if (this.phase === 'lobby') this.drop(p);
      this.changed();
    }, wait));
    this.afterAbsence(p);
  }

  leave(pid: string) {
    const p = this.find(pid);
    p.left = true;
    p.connected = false;
    if (pid === this.hostId) this.passHostOn();
    if (this.idle || !this.order.includes(pid)) this.drop(p);
    this.afterAbsence(p);
  }

  remove(by: string, pid: string) {
    this.requireHost(by); this.requireIdle();
    if (pid === by) throw new GameError('Use Leave to go.');
    this.drop(this.find(pid));
    this.changed();
  }

  addBot(by: string) {
    this.requireHost(by); this.requireIdle();
    const used = new Set(this.players.map((p) => p.name));
    this.add(BOT_NAMES.find((n) => !used.has(n)) ?? 'Bot', true);
    this.changed();
  }

  /** The next connected person, in the order they joined, becomes host. */
  private passHostOn() {
    const next = this.humans.find((p) => p.id !== this.hostId);
    if (next) this.hostId = next.id;
  }
  private drop(p: Player) {
    clearTimeout(this.graces.get(p.id));
    this.graces.delete(p.id);
    this.players = this.players.filter((x) => x !== p);
  }

  private afterAbsence(p: Player) {
    if (!this.humans.length) this.emptySince = Date.now();
    // Hand their seat to the computer straight away.
    if (this.phase === 'pick') this.botPicks(p);
    if (this.phase === 'play' && this.turnId === p.id) this.beginTurn();
    if (this.claim && !this.claim.taps.has(p.id) && this.order.includes(p.id)) this.botTap(p);
    this.changed();
  }

  // ---- settings and decks ----

  get decks() { return [...BUILT_IN_DECKS, ...this.customDecks]; }

  /** The categories and the place can be chosen before a game, and between rounds for the next one. Never while a round is running. */
  private requireChoosing(pid: string) {
    this.requireHost(pid);
    if (this.phase !== 'lobby' && this.phase !== 'roundEnd') throw new GameError('You can change that when this round is over.');
  }

  changeSettings(pid: string, patch: Partial<Settings>) {
    this.requireChoosing(pid);
    const s = this.settings;
    let p = (patch && typeof patch === 'object' ? patch : {}) as Partial<Settings>;
    // The rest of the settings stay as they are until the game is over.
    if (this.phase === 'roundEnd') p = { room: p.room, freshPlaces: p.freshPlaces, deckId: p.deckId, deckIds: p.deckIds, freshDecks: p.freshDecks };
    const known = new Set(this.decks.map((d) => d.id));
    const c = (p.cards && typeof p.cards === 'object' ? p.cards : {}) as Partial<CardRules>, flag = (v: unknown, old: boolean) => (typeof v === 'boolean' ? v : old);
    this.settings = {
      game: p.game === 'chits' || p.game === 'cards' ? p.game : s.game,
      cards: {
        startCards: whole(c.startCards, 5, 10, s.cards.startCards),
        turnSeconds: whole(c.turnSeconds, 5, 60, s.cards.turnSeconds),
        endBy: c.endBy === 'rounds' || c.endBy === 'points' ? c.endBy : s.cards.endBy,
        rounds: whole(c.rounds, 1, 30, s.cards.rounds),
        targetScore: whole(c.targetScore, 100, 2000, s.cards.targetScore),
        stack: flag(c.stack, s.cards.stack), drawUntil: flag(c.drawUntil, s.cards.drawUntil), jumpIn: flag(c.jumpIn, s.cards.jumpIn), swap: flag(c.swap, s.cards.swap),
      },
      room: ROOMS.find((r) => r.id === p.room)?.id ?? s.room,
      freshPlaces: typeof p.freshPlaces === 'boolean' ? p.freshPlaces : s.freshPlaces,
      mode: p.mode === 'single' || p.mode === 'multi' ? p.mode : s.mode,
      deckId: p.deckId && known.has(p.deckId) ? p.deckId : s.deckId,
      deckIds: Array.isArray(p.deckIds) ? [...new Set(p.deckIds)].filter((d) => known.has(d)) : s.deckIds,
      freshDecks: typeof p.freshDecks === 'boolean' ? p.freshDecks : s.freshDecks,
      cardsEach: whole(p.cardsEach, LIMITS.minCards, LIMITS.maxCards, s.cardsEach),
      turnSeconds: whole(p.turnSeconds, 3, 15, s.turnSeconds),
      lookSeconds: whole(p.lookSeconds, 5, 30, s.lookSeconds),
      endBy: p.endBy === 'rounds' || p.endBy === 'points' ? p.endBy : s.endBy,
      rounds: whole(p.rounds, 1, 30, s.rounds),
      targetScore: whole(p.targetScore, 500, 10_000, s.targetScore),
      silent: typeof p.silent === 'boolean' ? p.silent : s.silent,
      showCategory: typeof p.showCategory === 'boolean' ? p.showCategory : s.showCategory,
    };
    // Switching these on counts for the next round already, unless the host has just chosen a place for it.
    if (this.phase === 'roundEnd' && this.settings.freshDecks && !s.freshDecks) this.chooseFresh();
    if (this.phase === 'roundEnd' && this.settings.freshPlaces && !s.freshPlaces && this.photos.at(-1)?.room === this.settings.room) this.goElsewhere();
    this.changed();
  }

  /** The host pressed Surprise me, for the words or for the place. */
  surprise(pid: string, what?: unknown) {
    this.requireChoosing(pid);
    if (what === 'place') this.goElsewhere(); else this.chooseFresh();
    this.changed();
  }
  /** First any place this game hasn't been to, then the one it left longest ago. */
  private goElsewhere() {
    const been = this.photos.map((p) => p.room);
    this.settings.room = shuffle(ROOMS.map((r) => r.id).filter((r) => r !== this.settings.room))
      .sort((a, b) => been.lastIndexOf(a) - been.lastIndexOf(b))[0];
  }
  /** Everything that would fit: first what this room has never played, then what it played longest ago. */
  private leastPlayed() {
    const { mode, cardsEach, deckId, deckIds } = this.settings;
    const words = mode === 'multi' ? cardsEach : this.phase === 'lobby' ? LIMITS.maxPlayers : this.players.length; // before a game more people may still come
    const seen = [...this.played, ...(mode === 'single' ? [deckId] : deckIds)]; // what is chosen now counts as just played
    return shuffle(this.decks.filter((d) => d.words.length >= words)).map((d) => d.id)
      .sort((a, b) => seen.lastIndexOf(a) - seen.lastIndexOf(b));
  }
  private chooseFresh() {
    const ids = this.leastPlayed();
    const n = this.phase === 'lobby' ? LIMITS.maxPlayers : Math.max(this.players.length, LIMITS.minPlayers);
    if (this.settings.mode === 'single') this.settings.deckId = ids[0]; else this.settings.deckIds = ids.slice(0, n);
  }
  /** Someone arrived and there is no category for them: when the game does the choosing, it finds one more. */
  private addCategories() {
    const s = this.settings, short = this.players.length - this.capacity();
    if (!s.freshDecks || s.mode === 'single' || short <= 0) return;
    s.deckIds = [...s.deckIds, ...this.leastPlayed().filter((d) => !s.deckIds.includes(d)).slice(0, short)];
  }

  saveDeck(pid: string, input: { id?: unknown; name?: unknown; words?: unknown }): string {
    this.requireChoosing(pid);
    const name = clean(input.name, 24);
    if (!name) throw new GameError('Give the deck a name.');
    const seen = new Set<string>();
    const words: string[] = [];
    for (const raw of Array.isArray(input.words) ? input.words.slice(0, 200) : []) {
      const w = clean(raw, LIMITS.maxWordLength);
      if (w && !seen.has(w.toLowerCase())) { seen.add(w.toLowerCase()); words.push(w); }
    }
    if (words.length < LIMITS.minWords) throw new GameError(`Add at least ${LIMITS.minWords} different words.`);
    if (words.length > LIMITS.maxWords) throw new GameError(`A deck can have up to ${LIMITS.maxWords} words.`);
    const old = this.customDecks.find((d) => d.id === input.id);
    if (this.decks.some((d) => d !== old && d.name.toLowerCase() === name.toLowerCase())) {
      throw new GameError('There is already a deck with that name.');
    }
    if (old) { old.name = name; old.words = words; this.changed(); return old.id; }
    if (this.customDecks.length >= LIMITS.maxCustomDecks) throw new GameError('Delete a deck before adding another.');
    const deck: Deck = { id: 'c-' + id(), name, words, custom: true };
    this.customDecks.push(deck);
    this.changed();
    return deck.id;
  }

  deleteDeck(pid: string, deckId: string) {
    this.requireChoosing(pid);
    this.customDecks = this.customDecks.filter((d) => d.id !== deckId);
    const known = new Set(this.decks.map((d) => d.id));
    this.settings.deckIds = this.settings.deckIds.filter((d) => known.has(d));
    if (!known.has(this.settings.deckId)) this.settings.deckId = BUILT_IN_DECKS[0].id;
    this.changed();
  }

  private usableDecks() {
    return this.decks.filter((d) => this.settings.deckIds.includes(d.id) && d.words.length >= this.settings.cardsEach);
  }
  /** Most players the chosen words can serve. */
  private capacity() {
    if (this.settings.game === 'cards') return LIMITS.maxPlayers;
    return this.settings.mode === 'single'
      ? this.decks.find((d) => d.id === this.settings.deckId)!.words.length
      : this.usableDecks().length;
  }

  startProblem(): string | null {
    const n = this.players.length, least = minPlayers(this.settings.game);
    if (n < least) {
      const need = least - n;
      return `${need} more ${need === 1 ? 'player' : 'players'} needed. Share the invite or add a bot.`;
    }
    const cap = this.capacity();
    if (cap < n) {
      return this.settings.mode === 'single'
        ? `${n} players need a deck with ${n} words. This one has ${cap}.`
        : `${n} players need ${n} categories. Choose ${n - cap} more.`;
    }
    return null;
  }

  // ---- a game ----

  start(pid: string) {
    this.requireHost(pid);
    if (this.phase !== 'lobby' && this.phase !== 'gameEnd') throw new GameError('A game is already running.');
    const problem = this.startProblem();
    if (problem) throw new GameError(problem);
    this.round = 0; this.extra = 0;
    this.final = null; this.newest = null;
    this.photos = [];
    for (const p of this.players) Object.assign(p, { score: 0, bingos: 0, lasts: 0, falseTaps: 0, reactions: [], treats: 0, gained: null, wins: 0, cards: noCards() });
    this.startRound();
  }

  next(pid: string) {
    this.requireHost(pid);
    if (this.phase !== 'roundEnd') return;
    if (this.result?.isLast) return this.finishGame();
    const problem = this.startProblem();
    if (problem) throw new GameError(problem);
    this.startRound();
  }

  /** How many rounds this game has, or null when it goes on until someone has enough points. */
  private get rounds() { const { endBy, rounds } = ending(this.settings); return endBy === 'rounds' ? rounds + this.extra : null; }

  /** One more round: during the last one, after it, or when the winner is already known. Points and photos stay. */
  more(pid: string) {
    this.requireHost(pid);
    const { settings: s, newest } = this;
    if (this.idle) {
      if (this.phase === 'lobby' || !newest || (this.phase === 'roundEnd' && !newest.isLast)) return;
      const over = this.phase === 'gameEnd';
      // Back to the results of that round, where the host chooses what comes next. A round that was broken off doesn't count.
      this.phase = 'roundEnd'; this.final = null; this.round = this.photos.length;
      this.result = this.newest = { ...newest, isLast: false };
      if (s.game === 'chits' && s.freshDecks && !over) this.chooseFresh();
      if (s.freshPlaces && this.photos.at(-1)?.room === s.room) this.goElsewhere();
    } else if (this.rounds === null || this.round < this.rounds) return;
    if (this.rounds !== null) this.extra += Math.max(0, this.round + 1 - this.rounds);
    this.emit({ type: 'more', byId: pid });
    this.changed();
  }

  end(pid: string) {
    this.requireHost(pid);
    if (this.phase === 'lobby' || this.phase === 'gameEnd') return;
    this.finishGame();
  }

  toLobby(pid: string) {
    this.requireHost(pid);
    if (this.phase !== 'gameEnd') return;
    this.phase = 'lobby';
    this.final = null; this.result = this.newest = null; this.photos = []; this.extra = 0;
    this.players.filter((p) => !p.isBot && !p.connected).forEach((p) => this.drop(p));
    this.changed();
  }

  /** Builds one group of cards per player. */
  private makeCards(n: number): Card[] {
    const { mode, cardsEach: k } = this.settings;
    if (mode === 'single') {
      const deck = this.decks.find((d) => d.id === this.settings.deckId)!;
      this.categories = [deck.name];
      this.remember([deck]);
      return shuffle(deck.words).slice(0, n).flatMap((word) =>
        Array.from({ length: k }, () => ({ id: id(), word, group: word, groupName: word })));
    }
    // With more chosen than needed, take turns, so nothing comes back while others are waiting.
    const chosen = shuffle(this.usableDecks()).sort((a, b) => this.played.indexOf(a.id) - this.played.indexOf(b.id)).slice(0, n);
    this.categories = chosen.map((d) => d.name).sort();
    this.remember(chosen);
    const used = new Set<string>();
    return chosen.flatMap((d) => {
      // Avoid the same word turning up from two (custom) decks when possible.
      const words = shuffle(d.words);
      const fresh = words.filter((w) => !used.has(w.toLowerCase()));
      const pick = [...fresh, ...words.filter((w) => !fresh.includes(w))].slice(0, k);
      pick.forEach((w) => used.add(w.toLowerCase()));
      return pick.map((word) => ({ id: id(), word, group: d.id, groupName: d.name }));
    });
  }

  private remember(decks: Deck[]) {
    const ids = decks.map((d) => d.id);
    this.played = [...this.played.filter((d) => !ids.includes(d)), ...ids];
  }

  private startRound() {
    this.clearTimers();
    this.startClock();
    this.round++;
    this.order = this.bySeat(this.players.slice(0, this.capacity()).map((p) => p.id));
    for (const p of this.players) Object.assign(p, { hand: [], newCardId: null, penalty: 0, lastFalseTap: 0 });
    this.claim = null; this.result = null; this.passes = 0; this.waiting = false; this.table = null;
    this.taken.clear();
    if (this.settings.game === 'cards') return this.dealCards();
    this.deal = this.makeCards(this.order.length);
    this.phase = 'pick';
    this.deadline = this.now() + TIMING.pick;
    this.main = this.later(TIMING.pick, () => this.allPicked());
    for (const pid of this.order) { const p = this.find(pid); if (this.auto(p)) this.botPicks(p); }
    this.changed();
  }

  private picksOf(pid: string) { return [...this.taken.values()].filter((x) => x === pid).length; }

  pick(pid: string, index: number) {
    if (this.phase !== 'pick' || this.stoppedAt !== null || !this.order.includes(pid)) return;
    if (!Number.isInteger(index) || index < 0 || index >= this.deal.length) return;
    if (this.taken.has(index) || this.picksOf(pid) >= this.settings.cardsEach) return;
    this.taken.set(index, pid);
    if (this.taken.size === this.deal.length) this.allPicked(); else this.changed();
  }

  private botPicks(p: Player) {
    if (!this.order.includes(p.id)) return;
    this.later(between(500, 1400), () => {
      if (this.phase !== 'pick' || !this.auto(p) || this.picksOf(p.id) >= this.settings.cardsEach) return;
      const free = this.deal.map((_, i) => i).filter((i) => !this.taken.has(i));
      if (free.length) this.pick(p.id, free[randomInt(free.length)]);
      if (this.phase === 'pick') this.botPicks(p);
    });
  }

  /** Chits open together once all are picked. Nobody may start with a full set. */
  private allPicked() {
    this.clearTimers();
    const k = this.settings.cardsEach;
    for (let tries = 0; tries < 500; tries++) {
      const cards = shuffle(this.deal);
      this.order.forEach((pid, i) => { this.find(pid).hand = cards.slice(i * k, (i + 1) * k); });
      if (!this.order.some((pid) => this.fullSet(this.find(pid)))) break;
    }
    this.phase = 'open';
    const look = this.settings.lookSeconds * 1000;
    this.deadline = this.now() + look;
    this.main = this.later(look, () => {
      this.phase = 'play';
      this.turnIdx = (this.round - 1) % this.order.length; // a new person starts each round
      this.beginTurn();
      this.changed();
    });
    this.changed();
  }

  private groups(p: Player) {
    const m = new Map<string, Card[]>();
    for (const c of p.hand) m.set(c.group, [...(m.get(c.group) ?? []), c]);
    return m;
  }
  private fullSet(p: Player): Card[] | null {
    for (const cards of this.groups(p).values()) if (cards.length >= this.settings.cardsEach) return cards;
    return null;
  }

  // ---- passing, one player at a time ----

  private beginTurn() {
    if (this.phase !== 'play') return;
    this.cancel(this.main);
    if (!this.humans.length) { this.waiting = true; return; }
    if (this.table) return this.cardTurn(this.table);
    const p = this.find(this.order[this.turnIdx]);
    const total = this.settings.turnSeconds * 1000;
    this.deadline = this.now() + total;

    if (this.claim?.taps.has(p.id)) {
      // Silent mode: someone who has already tapped just lets chits go past.
      this.main = this.later(between(600, 1400), () => this.autoPass(p));
    } else if (this.auto(p)) {
      this.main = this.later(between(900, 2200), () => {
        if (!this.claim && this.fullSet(p)) this.tap(p.id, { seen: false, reactionMs: 0 });
        else this.move(p, this.botChoice(p));
      });
    } else {
      this.main = this.later(total + TIMING.turnGrace, () => this.autoPass(p));
    }
  }

  /** Out of time: a random chit goes, but never one from a finished set if there's a spare. */
  private autoPass(p: Player) {
    const set = this.fullSet(p);
    if (this.claim?.taps.has(p.id) && p.hand.length <= this.settings.cardsEach) return this.move(p, null);
    const spare = set ? p.hand.filter((c) => !set.includes(c)) : p.hand;
    const from = spare.length ? spare : p.hand;
    this.move(p, from.length ? from[randomInt(from.length)] : null);
  }

  private botChoice(p: Player): Card | null {
    if (!p.hand.length) return null;
    const groups = shuffle([...this.groups(p).values()]).sort((a, b) => b.length - a.length);
    // Now and then a bot changes its mind, so it doesn't sit on the same chits forever.
    const wavers = groups.length > 1 && groups[0].length < this.settings.cardsEach - 1 && randomInt(100) < 15;
    const keep = groups[wavers ? 1 : 0];
    const spare = p.hand.filter((c) => !keep.includes(c));
    const from = spare.length ? spare : p.hand;
    return from[randomInt(from.length)];
  }

  pass(pid: string, cardId: string) {
    if (this.phase !== 'play' || this.table || this.stoppedAt !== null || this.order[this.turnIdx] !== pid || this.claim?.taps.has(pid)) return;
    const p = this.find(pid);
    const card = p.hand.find((c) => c.id === cardId);
    if (card) this.move(p, card);
  }

  private move(p: Player, card: Card | null) {
    this.turnIdx = (this.turnIdx + 1) % this.order.length;
    const next = this.find(this.order[this.turnIdx]);
    p.newCardId = null;
    if (card) {
      p.hand = p.hand.filter((c) => c !== card);
      next.hand.push(card);
      next.newCardId = card.id;
      this.passes++;
      this.emit({ type: 'passed', from: p.id, to: next.id });
      this.botTreat();
    }
    this.beginTurn();
    this.changed();
  }

  // ---- bingo ----

  /**
   * `seen`: the alert was on this player's screen when they tapped.
   * `reactionMs`: how long it had been there, by their own clock, so that a slow
   * connection costs nothing. It is checked against what the server saw.
   */
  tap(pid: string, info: { seen?: unknown; reactionMs?: unknown }) {
    if ((this.phase !== 'play' && this.phase !== 'bingo') || this.table || this.stoppedAt !== null || !this.order.includes(pid)) return;
    if (this.claim?.taps.has(pid)) return;
    const p = this.find(pid);
    const now = this.now();
    const set = this.fullSet(p);

    if (!this.claim) {
      if (!set) return this.falseTap(p, now);
      const windowMs = this.settings.silent ? TIMING.silentWindow : TIMING.bingoWindow;
      this.claim = { byId: pid, at: now, until: now + windowMs, cards: set.slice(0, this.settings.cardsEach), taps: new Map([[pid, 0]]) };
      p.bingos++;
      this.later(windowMs, () => this.finishRound());
      if (!this.settings.silent) { this.cancel(this.main); this.phase = 'bingo'; }
      else if (this.order[this.turnIdx] === pid) this.beginTurn();
      for (const other of this.order.map((x) => this.find(x))) if (other !== p && this.auto(other)) this.botTap(other);
      return this.changed();
    }

    // Tapped before the alert reached them: a guess, not a reaction.
    if (!this.settings.silent && !info.seen && !set) return this.falseTap(p, now);
    const elapsed = now - this.claim.at;
    const reported = info.seen && Number.isFinite(info.reactionMs) ? (info.reactionMs as number) : elapsed;
    const time = Math.max(80, Math.min(elapsed, Math.max(reported, elapsed - p.rtt - 250)));
    this.claim.taps.set(pid, time);
    if (!this.auto(p)) p.reactions.push(time);
    if (this.claim.taps.size === this.order.length) this.finishRound(); else this.changed();
  }

  private falseTap(p: Player, now: number) {
    if (now - p.lastFalseTap < TIMING.falseTapCooldown) return;
    p.lastFalseTap = now;
    p.penalty += FALSE_TAP_PENALTY;
    p.score -= FALSE_TAP_PENALTY;
    p.falseTaps++;
    this.emit({ type: 'falseTap', playerId: p.id });
    this.changed();
  }

  private botTap(p: Player) {
    const [lo, hi] = this.settings.silent ? [4000, 12000] : [1200, 3800];
    this.later(between(lo, hi), () => { if (this.claim && this.auto(p)) this.tap(p.id, { seen: true }); });
  }

  private finishRound() {
    if (!this.claim) return;
    this.clearTimers();
    const { taps, byId, cards } = this.claim;
    const n = this.order.length;
    const ranked = [...taps].sort((a, b) => (a[0] === byId ? -1 : b[0] === byId ? 1 : a[1] - b[1])).map(([pid]) => pid);
    // Collecting a set has to be worth far more than being quick after somebody else did it.
    const points = new Map(ranked.map((pid, i) => [pid, i ? TAP_POINTS[Math.min(i, TAP_POINTS.length) - 1] : BINGO_POINTS * n]));
    for (const [pid, pts] of points) this.find(pid).score += pts;
    const missed = this.order.filter((pid) => !taps.has(pid));
    (missed.length ? missed : ranked.slice(-1)).forEach((pid) => this.find(pid).lasts++);

    const rows = [...ranked, ...missed].map((pid) => {
      const p = this.find(pid);
      return { playerId: pid, name: p.name, points: points.get(pid) ?? 0, penalty: p.penalty, timeMs: taps.get(pid) ?? null, score: p.score };
    });
    this.claim = null;
    this.showResult({ winnerId: byId, setName: cards[0].groupName, cards: cards.map((c) => c.word), passes: this.passes, rows });
  }
  /** The end of a round, in either game: the points, the photo and what comes next. */
  private showResult(r: Pick<RoundResult, 'winnerId' | 'setName' | 'cards' | 'passes' | 'rows' | 'lastCard'>) {
    const s = this.settings, { game } = s, winner = this.find(r.winnerId);
    this.players.forEach((p) => { const row = r.rows.find((x) => x.playerId === p.id); p.gained = row ? row.points - row.penalty : null; });
    // Everyone in the room is in the picture, also those who only watched. Mascots at the time are kept.
    this.photos.push({
      round: this.round, game, room: s.room, winner: winner.name, setName: r.setName,
      people: this.players.filter((p) => !p.left).sort((a, b) => a.seat - b.seat).map((p) => ({ name: p.name, mascot: p.mascot, wear: this.wearOf(p), won: p === winner })),
    });
    this.result = this.newest = { ...r, game, winnerName: winner.name, isLast: this.rounds !== null ? this.round >= this.rounds : r.rows.some((x) => x.score >= ending(s).targetScore) };
    this.phase = 'roundEnd';
    this.players.filter((p) => p.left).forEach((p) => this.drop(p));
    if (game === 'chits' && s.freshDecks && !this.result.isLast) this.chooseFresh();
    if (s.freshPlaces && !this.result.isLast) this.goElsewhere();
    this.changed();
  }

  private finishGame() {
    this.clearTimers();
    this.startClock();
    this.claim = null; this.waiting = false; this.table = null;
    this.players.filter((p) => p.left).forEach((p) => this.drop(p));
    const sorted = [...this.players].sort((a, b) => b.score - a.score);
    const most = (title: string, value: (p: Player) => number, detail: (v: number) => string): Award[] => {
      const top = Math.max(0, ...this.players.map(value));
      const who = this.players.filter((p) => value(p) === top);
      return top > 0 && who.length <= 2 ? [{ title, name: who.map((p) => p.name).join(' and '), detail: detail(top) }] : [];
    };
    const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
    const quick = this.players.filter((p) => p.reactions.length)
      .map((p) => ({ p, avg: p.reactions.reduce((a, b) => a + b, 0) / p.reactions.length }))
      .sort((a, b) => a.avg - b.avg)[0];
    this.final = {
      standings: sorted.map((p) => ({
        playerId: p.id, name: p.name, score: p.score, place: 1 + sorted.filter((q) => q.score > p.score).length,
      })),
      game: this.settings.game,
      awards: [
        ...(this.settings.game === 'cards' ? [
          ...most('Out in a flash', (p) => p.wins, (v) => `Played the last card ${times(v)}`),
          ...most('Merciless', (p) => p.cards.hit, (v) => `Made others pick up ${v}`),
          ...most('Card collector', (p) => p.cards.drew, (v) => `Picked up ${v} cards`),
          ...most('Eagle eye', (p) => p.cards.spotted, (v) => `Caught someone ${times(v)}`),
          ...most('Lost for words', (p) => p.cards.caught, (v) => `Forgot to say last card ${times(v)}`),
        ] : [
          ...most('Set collector', (p) => p.bingos, (v) => `Called bingo ${times(v)}`),
          ...(quick ? [{ title: 'Fastest hand', name: quick.p.name, detail: `${(quick.avg / 1000).toFixed(2)}s average tap` }] : []),
          ...most('Always last', (p) => p.lasts, (v) => `Last to tap ${times(v)}`),
          ...most('Too excited', (p) => p.falseTaps, (v) => `Tapped too early ${times(v)}`),
        ]),
        ...most('Here for the snacks', (p) => (p.isBot || p.treats < 3 ? 0 : p.treats), (v) => `${v} sips and bites`),
      ],
      roundsPlayed: this.phase === 'roundEnd' ? this.round : this.round - 1,
    };
    this.phase = 'gameEnd';
    if (this.settings.game === 'chits' && this.settings.freshDecks) this.chooseFresh(); // for another game
    this.changed();
  }

  // ---- Last Card ----

  private dealCards() {
    this.categories = [];
    // A new person starts each round.
    const table = this.table = new CardRound(this.order, (this.round - 1) % this.order.length, this.settings.cards, (e) => this.emit(e));
    this.phase = 'open';
    this.deadline = this.now() + TIMING.deal;
    this.main = this.later(TIMING.deal, () => { this.phase = 'play'; this.beginTurn(); this.changed(); });
    this.order.forEach((pid) => { this.find(pid).hand = []; });
    this.watched = null;
    if (table.winnerId) this.cardsOver(table); // can't happen, but then the round is simply over
    this.changed();
  }
  private watched: Job | null = null;       // someone may be caught until this runs out

  /** Starts the clock for whoever's turn it is, and lets the computer play for bots and people who dropped out. */
  private cardTurn(table: CardRound) {
    if (table.winnerId) return this.cardsOver(table);
    const p = this.find(table.turnId), total = this.settings.cards.turnSeconds * 1000, wayOut = table.owed && (table.owed.canDoubt || table.playable(p.id).length > 0);
    this.deadline = this.now() + total;
    if (table.owed && !wayOut) this.main = this.later(TIMING.owed, () => this.moveCard(() => table.take(p.id)));
    else if (this.auto(p)) this.main = this.later(table.drawnId ? between(500, 1000) : between(1100, 2600), () => this.botCard(table, p));
    else this.main = this.later(total + TIMING.turnGrace, () => this.moveCard(() => {
      // Out of time: pick up, or draw one and keep it.
      if (!table.drawnId) table.draw(p.id);
      if (table.turnId === p.id && table.drawnId) table.keep(p.id);
    }));
  }

  /** Something a player does with the cards. */
  card(pid: string, d: { do?: unknown; id?: unknown; colour?: unknown; withId?: unknown }) {
    const { table } = this;
    if (!table || this.phase !== 'play' || this.stoppedAt !== null || !this.order.includes(pid) || table.winnerId) return;
    const colour = COLOURS.find((c) => c === d.colour);
    if (d.do === 'call') { table.call(pid); return this.changed(); }
    if (d.do === 'catch') { table.catchOut(pid); return this.changed(); }
    this.moveCard(() => {
      if (d.do === 'play') table.play(pid, String(d.id), { colour, withId: String(d.withId ?? '') });
      if (d.do === 'draw') table.draw(pid);
      if (d.do === 'keep') table.keep(pid);
      if (d.do === 'take') table.take(pid);
      if (d.do === 'doubt') table.doubt(pid);
    });
  }
  /** After any move: the next turn, or the end of the round. */
  private moveCard(act: () => void) {
    const table = this.table!, before = table.moves, silent = table.silentId;
    act();
    if (table.moves === before) return;
    this.passes = table.moves;
    if (table.winnerId) { this.cardsOver(table); return this.changed(); }
    if (table.silentId && table.silentId !== silent) this.watch(table, table.silentId);
    this.beginTurn();
    this.botTreat();
    // House rule: a bot with exactly this card may beat everyone to it.
    for (const pid of this.settings.cards.jumpIn ? this.order.filter((x) => this.auto(this.find(x))) : []) {
      const mine = () => (this.table === table && table.turnId !== pid && this.auto(this.find(pid)) ? table.playable(pid)[0] : undefined);
      if (mine() && randomInt(100) < 40) this.later(between(700, 1500), () => { const c = mine(); if (c) this.botPlays(table, pid, c); });
    }
    this.changed();
  }
  /** Someone put down their second last card without a word. For a moment, anyone can catch them. */
  private watch(table: CardRound, pid: string) {
    this.cancel(this.watched ?? undefined);
    const still = () => this.table === table && table.silentId === pid;
    this.watched = this.later(TIMING.slip, () => { if (still()) { table.silentId = null; this.changed(); } });
    if (this.auto(this.find(pid)) && randomInt(100) < 55) this.later(between(1300, 3400), () => { if (still()) { table.call(pid); this.changed(); } });
    const bots = this.order.filter((x) => x !== pid && this.auto(this.find(x)));
    if (bots.length && randomInt(100) < 50) this.later(between(2400, 4200), () => { if (still()) { table.catchOut(bots[randomInt(bots.length)]); this.changed(); } });
  }

  private botCard(table: CardRound, p: Player) {
    if (this.table !== table || table.turnId !== p.id || !this.auto(p)) return;
    const hand = table.hand(p.id), can = table.playable(p.id), next = table.nextId;
    if (table.owed && !can.length) return this.moveCard(() => (table.owed!.canDoubt && randomInt(100) < 24 ? table.doubt(p.id) : table.take(p.id)));
    if (!can.length) return this.moveCard(() => (table.drawnId ? table.keep(p.id) : table.draw(p.id)));
    const many = (c: Colour | null) => hand.filter((x) => x.colour === c).length, nasty = table.hand(next).length <= 2;
    const honest = !hand.some((c) => c.colour === table.colour);
    const like = (c: PlayCard) => (c.kind === 'wild4' ? (table.owed || honest ? (nasty ? 60 : 4) : randomInt(100) < 6 ? 70 : -50)
      : c.kind === 'wild' ? 6 : 20 + many(c.colour) * 3 + (/^\d$/.test(c.kind) ? 0 : nasty ? 40 : 4)) + randomInt(6);
    const best = can.map((c) => ({ c, v: like(c) })).sort((a, b) => b.v - a.v)[0];
    if (best.v < 0) return this.moveCard(() => (table.drawnId ? table.keep(p.id) : table.draw(p.id)));
    if (table.canCall(p.id) && randomInt(100) < 72) table.call(p.id);
    this.botPlays(table, p.id, best.c);
  }
  /** Down it goes. The colour it asks for is the one it has most of, and it swaps with whoever has the fewest cards. */
  private botPlays(table: CardRound, pid: string, card: PlayCard) {
    const count = (c: Colour) => table.hand(pid).filter((x) => x !== card && x.colour === c).length;
    const colour = shuffle(COLOURS).sort((a, b) => count(b) - count(a))[0];
    const withId = this.order.filter((x) => x !== pid).sort((a, b) => table.hand(a).length - table.hand(b).length)[0];
    this.moveCard(() => table.play(pid, card.id, { colour, withId }));
  }

  private cardsOver(table: CardRound) {
    this.clearTimers();
    this.main = this.later(TIMING.over, () => this.finishCards(table));
  }
  /** Whoever went out gets what the others are still holding. */
  private finishCards(table: CardRound) {
    this.clearTimers();
    const winner = this.find(table.winnerId!), rest = table.order.filter((pid) => pid !== winner.id).sort((a, b) => table.held(a) - table.held(b));
    const total = rest.reduce((sum, pid) => sum + table.held(pid), 0);
    winner.score += total; winner.wins++;
    for (const [pid, s] of table.stats) { const mine = this.find(pid).cards; mine.drew += s.drew; mine.hit += s.hit; mine.caught += s.caught; mine.spotted += s.spotted; }
    const rows = [winner.id, ...rest].map((pid) => {
      const p = this.find(pid);
      return { playerId: pid, name: p.name, points: pid === winner.id ? total : 0, penalty: 0, timeMs: null, score: p.score, left: table.hand(pid) };
    });
    const { top } = table;
    this.table = null;
    this.showResult({ winnerId: winner.id, setName: GAME_NAMES.cards, cards: [], passes: table.moves, rows, lastCard: top });
  }

  react(pid: string, emoji: string) {
    if (REACTIONS.includes(emoji)) this.emit({ type: 'reaction', playerId: this.find(pid).id, emoji });
  }

  /** A sip or a bite while the chits are with the others. Only to look at, but your turn and the race to tap come first. */
  treat(pid: string, kind: unknown) {
    const p = this.find(pid), now = Date.now();
    if (kind !== 'sip' && kind !== 'bite') return;
    if (this.stoppedAt !== null || this.phase === 'pick' || this.phase === 'bingo' || now - p.lastTreat < TIMING.treat) return;
    if (this.phase === 'play' && this.turnId === pid && !this.claim?.taps.has(pid)) return;
    p.lastTreat = now;
    p.treats++;
    this.emit({ type: 'treat', playerId: pid, kind });
  }
  /** Bots get peckish now and then. */
  private botTreat() {
    const bots = this.order.filter((pid) => this.find(pid).isBot);
    if (!bots.length || randomInt(100) >= 22) return;
    this.later(between(200, 900), () => this.treat(bots[randomInt(bots.length)], randomInt(2) ? 'sip' : 'bite'));
  }

  destroy() {
    this.clearTimers();
    clearTimeout(this.restart);
    this.graces.forEach((t) => clearTimeout(t));
  }

  // ---- what one player is allowed to see ----

  view(pid: string): RoomView {
    const me = this.find(pid);
    const left = Math.max(0, this.deadline - this.now());
    const s = this.settings;
    return {
      code: this.code, phase: this.phase, meId: pid, hostId: this.hostId,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, isBot: p.isBot, connected: p.connected, left: p.left, score: p.score, seat: p.seat, mascot: p.mascot, wear: this.wearOf(p), gained: p.gained,
        inRound: this.order.includes(p.id),
        cardCount: this.phase === 'pick' ? this.picksOf(p.id) : this.table ? this.table.hand(p.id).length : p.hand.length,
      })),
      settings: s, customDecks: this.customDecks, startProblem: this.idle ? this.startProblem() : null,
      round: this.round, rounds: this.rounds, order: this.order, categories: this.categories, passes: this.passes,
      turn: this.phase === 'play' && this.table ? (this.table.winnerId ? null : { playerId: this.table.turnId, nextId: this.table.nextId, msLeft: left, totalMs: s.cards.turnSeconds * 1000 }) : this.phase === 'play' ? {
        playerId: this.order[this.turnIdx], nextId: this.order[(this.turnIdx + 1) % this.order.length],
        msLeft: left, totalMs: s.turnSeconds * 1000,
      } : null,
      hand: me.hand.map((c) => ({
        id: c.id, word: c.word, ...(s.mode === 'multi' && s.showCategory ? { category: c.groupName } : {}),
      })),
      newCardId: me.newCardId,
      cards: this.table && this.table.view(pid),
      pick: this.phase === 'pick'
        ? { total: this.deal.length, taken: [...this.taken].map(([i, by]) => ({ i, by })), mine: this.picksOf(pid), msLeft: left } : null,
      photos: this.photos,
      pause: this.stoppedAt === null ? null : { msLeft: this.resumeAt === null ? null : Math.max(0, this.resumeAt - Date.now()) },
      openMsLeft: this.phase === 'open' ? left : null,
      claim: this.claim ? {
        byId: this.claim.byId, tapped: [...this.claim.taps.keys()], msLeft: Math.max(0, this.claim.until - this.now()),
      } : null,
      result: this.phase === 'roundEnd' ? this.result : null,
      final: this.final,
    };
  }
}
