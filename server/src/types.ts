// ===== Card Types =====
export type Suit = 'c' | 'd' | 'h' | 's';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  suit: Suit;
  rank: Rank;
}

export const SUITS: Suit[] = ['c', 'd', 'h', 's'];
export const SUIT_SYMBOLS: Record<Suit, string> = {
  c: '♣', d: '♦', h: '♥', s: '♠'
};
export const RANK_NAMES: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8',
  9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A'
};

// ===== Hand Ranks =====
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

export const HAND_NAMES: Record<HandRank, string> = {
  [HandRank.HighCard]: 'High Card',
  [HandRank.OnePair]: 'One Pair',
  [HandRank.TwoPair]: 'Two Pair',
  [HandRank.ThreeOfAKind]: 'Three of a Kind',
  [HandRank.Straight]: 'Straight',
  [HandRank.Flush]: 'Flush',
  [HandRank.FullHouse]: 'Full House',
  [HandRank.FourOfAKind]: 'Four of a Kind',
  [HandRank.StraightFlush]: 'Straight Flush',
  [HandRank.RoyalFlush]: 'Royal Flush',
};

export interface HandResult {
  rank: HandRank;
  score: number; // for comparing hands of same rank
  bestCards: Card[];
  name: string;
}

// ===== Game Types =====
export enum Round {
  Preflop = 'preflop',
  Flop = 'flop',
  Turn = 'turn',
  River = 'river',
  Showdown = 'showdown',
}

export interface PlayerAction {
  type: 'fold' | 'check' | 'call' | 'raise' | 'allin';
  amount: number;
}

export interface PlayerState {
  id: string;
  name: string;
  chips: number;
  holeCards: Card[];
  currentBet: number;
  totalBet: number; // total bet in current hand
  folded: boolean;
  isAllIn: boolean;
  isSittingOut: boolean;
  hasActedThisRound: boolean; // has acted in current betting round
  seatIndex: number;
  isRoomOwner: boolean;
}

export interface Pot {
  amount: number;
  eligiblePlayerIds: string[]; // players eligible for this pot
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
  deck: Card[];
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

// ===== Socket Events =====
export interface ServerToClientEvents {
  room_joined: (room: Room) => void;
  room_updated: (room: Room) => void;
  game_state: (state: GameState) => void;
  game_started: (state: GameState) => void;
  player_action_required: (data: { playerId: string; validActions: ValidActions }) => void;
  player_folded: (playerId: string) => void;
  round_ended: (state: GameState) => void;
  hand_ended: (state: GameState) => void;
  error: (message: string) => void;
  player_joined: (player: PlayerState) => void;
  player_left: (playerId: string) => void;
}

export interface ClientToServerEvents {
  create_room: (data: { playerName: string }, callback: (room: Room) => void) => void;
  join_room: (data: { roomCode: string; playerName: string }, callback: (result: { success: boolean; room?: Room; error?: string }) => void) => void;
  start_game: () => void;
  player_action: (data: { action: PlayerAction }, callback?: (result: { success: boolean; error?: string }) => void) => void;
  rebuy_player: (data: { playerId: string; amount: number }, callback?: (result: { success: boolean; error?: string }) => void) => void;
  leave_room: () => void;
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
