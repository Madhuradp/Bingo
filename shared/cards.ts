// Last Card: get rid of your cards by matching the colour, the number or the sign on the table.
// The rules both sides need are here. The game itself runs in server/cards.ts.

export type Colour = 'red' | 'yellow' | 'green' | 'blue';
export type Kind = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';
/** `colour` is null on the two kinds of wild card. */
export interface PlayCard { id: string; colour: Colour | null; kind: Kind }

export const COLOURS: Colour[] = ['red', 'yellow', 'green', 'blue'];
/** Every colour also has a sign of its own, so nobody has to rely on the colour alone. */
export const COLOUR_NAMES: Record<Colour, string> = { red: 'Red', yellow: 'Yellow', green: 'Green', blue: 'Blue' };
const KIND_NAMES: Partial<Record<Kind, string>> = { skip: 'Skip', reverse: 'Reverse', draw2: '+2', wild: 'Wild', wild4: 'Wild +4' };
export const kindName = (kind: Kind) => KIND_NAMES[kind] ?? kind;
export const cardName = (c: Pick<PlayCard, 'colour' | 'kind'>) => (c.colour ? `${COLOUR_NAMES[c.colour]} ${kindName(c.kind)}` : kindName(c.kind));
/** The number of cards the next player has to pick up. */
export const DRAWS: Partial<Record<Kind, number>> = { draw2: 2, wild4: 4 };

/** The 108 cards: one 0 and two of everything else in each colour, and four of each wild card. */
export function wholePack(): Omit<PlayCard, 'id'>[] {
  const twice: Kind[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];
  return [
    ...COLOURS.flatMap((colour) => (['0', ...twice, ...twice] as Kind[]).map((kind) => ({ colour, kind }))),
    ...(['wild', 'wild4'] as const).flatMap((kind) => Array.from({ length: 4 }, () => ({ colour: null, kind }))),
  ];
}

/** What a card left in someone's hand is worth to the winner. */
export const worth = ({ kind }: Pick<PlayCard, 'kind'>) => (/^\d$/.test(kind) ? Number(kind) : kind === 'wild' || kind === 'wild4' ? 50 : 20);

/** May this card go on top? `colour` is the one that counts now, which a wild card can have changed. Null: a wild card started the round, so anything goes. */
export const fits = (card: PlayCard, top: PlayCard, colour: Colour | null) => !card.colour || !colour || card.colour === colour || card.kind === top.kind;

export interface CardRules {
  startCards: number;
  turnSeconds: number;
  endBy: 'rounds' | 'points';
  rounds: number;
  targetScore: number;
  /** House rules. Off, it is played by the book. */
  stack: boolean;
  drawUntil: boolean;
  jumpIn: boolean;
  swap: boolean;
}
export const CARD_RULES: CardRules = { startCards: 7, turnSeconds: 15, endBy: 'rounds', rounds: 3, targetScore: 500, stack: false, drawUntil: false, jumpIn: false, swap: false };

/** What one player may see of the cards. */
export interface CardsView {
  hand: PlayCard[];
  /** The ones I could play this moment. */
  playable: string[];
  top: PlayCard;
  colour: Colour | null;
  /** 1: clockwise, the way the seats are counted. */
  direction: 1 | -1;
  deckLeft: number;
  /** The player whose turn it is has to pick these up, unless they find a way out. */
  owed: { count: number; byId: string | null; canDoubt: boolean; canAnswer: boolean } | null;
  /** I drew this one just now and may still play it. */
  drawnId: string | null;
  /** One card left and nobody has heard them say so. Whoever notices can catch them. */
  silentId: string | null;
  /** I have said it already. */
  called: boolean;
  /** Time to say it. */
  canCall: boolean;
}

export type CardEvent =
  | { type: 'played'; playerId: string; card: PlayCard; colour: Colour | null; jumped: boolean; skipped: string | null }
  | { type: 'drew'; playerId: string; count: number; why: 'turn' | 'owed' | 'caught' | 'bluff' | 'doubt' }
  | { type: 'called'; playerId: string }
  | { type: 'caught'; playerId: string; byId: string }
  | { type: 'doubted'; playerId: string; byId: string; bluff: boolean; proof: PlayCard | null }
  | { type: 'swapped'; playerId: string; withId: string | null };
