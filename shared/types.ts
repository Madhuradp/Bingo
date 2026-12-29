// Shapes shared by the server and the screens.
import { CARD_RULES, type CardEvent, type CardRules, type CardsView, type PlayCard } from './cards.ts';

/** chits: pass the chits and call bingo. cards: Last Card, in shared/cards.ts. */
export type Game = 'chits' | 'cards';
export const GAME_NAMES: Record<Game, string> = { chits: 'Pass the Chits', cards: 'Last Card' };
export type Mode = 'single' | 'multi';
export type Phase = 'lobby' | 'pick' | 'open' | 'play' | 'bingo' | 'roundEnd' | 'gameEnd';

export interface Deck {
  id: string;
  name: string;
  /** Topic, for the ready-made ones. */
  group?: string;
  words: string[];
  custom: boolean;
}

/** The places to sit. The scenes are in client/src/scene/rooms. */
export const ROOMS = [
  { id: 'cabin', name: 'Snowed-in cabin', about: 'A fire, a sleeping dog, snow at the window', outside: false },
  { id: 'baithak', name: 'Haveli baithak', about: 'Floor cushions, brass lamps, marigolds', outside: false },
  { id: 'hostel', name: 'Student bedroom', about: 'Unmade bed, posters, a laptop still on', outside: false },
  { id: 'attic', name: 'Attic hideout', about: 'Bean bags, fairy lights, a big moon', outside: false },
  { id: 'tatami', name: 'Winter tatami room', about: 'A warm kotatsu by a snowy garden', outside: false },
  { id: 'balcony', name: 'Monsoon balcony', about: 'Cane chairs, chai, rain over the city', outside: true },
  { id: 'sakura', name: 'Cherry blossom tree', about: 'A picnic under falling petals', outside: true },
  { id: 'playground', name: 'Playground', about: 'Swings, a slide and a golden evening', outside: true },
  { id: 'beach', name: 'Beach bonfire', about: 'Palms, waves and a sky full of stars', outside: true },
  { id: 'rooftop', name: 'Kite rooftop', about: 'Kites over the old city at sunset', outside: true },
  { id: 'grandparents', name: 'Grandparents’ house', about: 'Grandma knits, Grandpa reads, you play', outside: false },
  { id: 'camp', name: 'Mountain camp', about: 'A bonfire and tents, just before sunrise', outside: true },
] as const;
export type RoomId = (typeof ROOMS)[number]['id'];
export const SEATS = 8;

export interface Settings {
  game: Game;
  /** Everything about Last Card. The rest of the settings below the place are about the chits. */
  cards: CardRules;
  room: RoomId;
  /** After each round everyone moves to a place they haven't been to in this game. The host can still choose another. */
  freshPlaces: boolean;
  /** single: K copies of one word make a set. multi: K different words of one category make a set. */
  mode: Mode;
  deckId: string;
  deckIds: string[];
  /** After each round the game picks categories nobody has had yet. The host can still choose others. */
  freshDecks: boolean;
  cardsEach: number;
  turnSeconds: number;
  /** Time to look at your chits before the first pass. */
  lookSeconds: number;
  endBy: 'rounds' | 'points';
  rounds: number;
  targetScore: number;
  silent: boolean;
  /** multi only: print the category under each word. */
  showCategory: boolean;
}

export interface CardView {
  id: string;
  word: string;
  category?: string;
}

export interface PlayerView {
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  /** Pressed Leave: they are not coming back. */
  left: boolean;
  score: number;
  /** Which chair, 0 to 7, going clockwise round the table. */
  seat: number;
  /** Who they look like: an id from shared/mascots.ts, or bot0 to bot7. */
  mascot: string;
  /** Something festive on their head: an id from shared/festive.ts, or nothing. */
  wear: string;
  /** Points gained or lost in the last finished round. */
  gained: number | null;
  inRound: boolean;
  cardCount: number;
}

export interface RoundRow {
  playerId: string;
  name: string;
  points: number;
  penalty: number;
  /** null = did not tap in time */
  timeMs: number | null;
  score: number;
  /** Last Card: what they were still holding. */
  left?: PlayCard[];
}

export interface RoundResult {
  game: Game;
  /** Last Card: the one that ended it. */
  lastCard?: PlayCard;
  winnerId: string;
  winnerName: string;
  setName: string;
  cards: string[];
  passes: number;
  rows: RoundRow[];
  isLast: boolean;
}

export interface Award { title: string; name: string; detail: string }

/** What a group photo shows. Each device draws the picture from this, so no pictures are ever sent or stored. */
export interface Photo {
  round: number;
  game: Game;
  /** Where everyone was sitting. It stays so when they move on. */
  room: RoomId;
  winner: string;
  setName: string;
  people: { name: string; mascot: string; wear: string; won: boolean }[];
}
/** The place of a whole game: where most of its rounds were played. When places are level, the one everybody sat in first. */
export function mainPlace(photos: Photo[]): RoomId | undefined {
  const rounds = new Map<RoomId, number>(); // in the order the places were first sat in, and sorting keeps that
  for (const { room } of photos) rounds.set(room, (rounds.get(room) ?? 0) + 1);
  return [...rounds].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export interface FinalResult {
  standings: { playerId: string; name: string; score: number; place: number }[];
  awards: Award[];
  roundsPlayed: number;
  game: Game;
}

export interface RoomView {
  code: string;
  phase: Phase;
  meId: string;
  hostId: string;
  players: PlayerView[];
  settings: Settings;
  /** The decks made in this room. The ready-made ones are in shared/decks.ts. */
  customDecks: Deck[];
  /** Why the next round can't start, or null when it can. */
  startProblem: string | null;
  round: number;
  /** How many this game has, or null when it is played for points. */
  rounds: number | null;
  order: string[];
  categories: string[];
  passes: number;
  turn: { playerId: string; nextId: string; msLeft: number; totalMs: number } | null;
  hand: CardView[];
  newCardId: string | null;
  /** Only in a round of Last Card. */
  cards: CardsView | null;
  pick: { total: number; taken: { i: number; by: string }[]; mine: number; msLeft: number } | null;
  openMsLeft: number | null;
  /** Set while the host has paused the game. msLeft: they pressed Resume, and it goes on in this long. */
  pause: { msLeft: number | null } | null;
  /** One for each finished round. Gone once a new game starts or everyone goes back to the settings. */
  photos: Photo[];
  claim: { byId: string; tapped: string[]; msLeft: number } | null;
  result: RoundResult | null;
  final: FinalResult | null;
}

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export type RoomEvent =
  | { type: 'passed'; from: string; to: string }
  | { type: 'reaction'; playerId: string; emoji: string }
  | { type: 'treat'; playerId: string; kind: Treat }
  | { type: 'falseTap'; playerId: string }
  | { type: 'more'; byId: string }
  | CardEvent;

export const LIMITS = {
  minPlayers: 3, maxPlayers: 8,
  minCards: 3, maxCards: 6,
  minWords: 3, maxWords: 40, maxWordLength: 24, maxCustomDecks: 20,
};

/** Passing chits takes three to be any fun. */
export const minPlayers = (game: Game) => (game === 'cards' ? 2 : LIMITS.minPlayers);
/** How this game ends, whichever one it is. */
export const ending = (s: Settings): Pick<CardRules, 'endBy' | 'rounds' | 'targetScore'> => (s.game === 'cards' ? s.cards : s);
export { CARD_RULES };

// ---- points ----

/** Calling bingo is worth this much for every player in the round, so 1000 with five. */
export const BINGO_POINTS = 200;
/** What the others get for their tap, quickest first. Everyone after that gets the last of these. */
export const TAP_POINTS = [200, 150, 100, 50];
export const FALSE_TAP_PENALTY = 50;

/** Something to do while the chits are with the others. It changes nothing in the game. */
export type Treat = 'sip' | 'bite';
export const REACTIONS = ['😂', '😱', '👀', '👏', '😭', '🔥'];
