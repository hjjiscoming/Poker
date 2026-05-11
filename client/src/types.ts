export type Suit = 'c' | 'd' | 'h' | 's';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  suit: Suit;
  rank: Rank;
}

export const SUIT_SYMBOLS: Record<Suit, string> = {
  c: '♣', d: '♦', h: '♥', s: '♠'
};

export const SUIT_COLORS: Record<Suit, string> = {
  c: 'text-black', d: 'text-red-600', h: 'text-red-600', s: 'text-black'
};

export const RANK_NAMES: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8',
  9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A'
};

export enum Round {
  Preflop = 'preflop',
  Flop = 'flop',
  Turn = 'turn',
  River = 'river',
  Showdown = 'showdown',
}

export enum HandRank {
  HighCard = 0,
  OnePair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  FourOfAKind = 7,
  StraightFlush = 8,
  RoyalFlush = 9,
}

export interface HandResult {
  rank: HandRank;
  score: number;
  bestCards: Card[];
  name: string;
}

export interface PlayerState {
  id: string;
  name: string;
  chips: number;
  holeCards: Card[];
  currentBet: number;
  totalBet: number;
  folded: boolean;
  isAllIn: boolean;
  isSittingOut: boolean;
  hasActedThisRound: boolean;
  seatIndex: number;
  isRoomOwner: boolean;
}

export interface Pot {
  amount: number;
  eligiblePlayerIds: string[];
}

export interface GameState {
  id: string;
  players: PlayerState[];
  communityCards: Card[];
  pot: number;
  pots: Pot[];
  currentPlayerIndex: number;
  dealerIndex: number;
  smallBlindIndex: number;
  bigBlindIndex: number;
  round: Round;
  minRaise: number;
  currentHighestBet: number;
  phase: 'waiting' | 'playing' | 'showdown' | 'finished';
  winner: string | null;
  winningHand: HandResult | null;
  lastAction: string | null;
}

export interface Room {
  id: string;
  code: string;
  players: PlayerState[];
  gameState: GameState | null;
  settings: RoomSettings;
  lastDealerIndex: number;
}

export interface RoomSettings {
  maxPlayers: number;
  smallBlind: number;
  bigBlind: number;
  startingChips: number;
  minPlayers: number;
}

export interface ValidActions {
  canCheck: boolean;
  canCall: boolean;
  canRaise: boolean;
  canAllIn: boolean;
  callAmount: number;
  minRaise: number;
  maxRaise: number;
  currentBet: number;
}
