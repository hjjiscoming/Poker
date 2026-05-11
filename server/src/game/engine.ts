import {
  Card, GameState, PlayerState, PlayerAction, Round,
  HandResult, RoomSettings, ValidActions, Pot
} from '../types';
import { createDeck, shuffleDeck } from './deck';
import { evaluateHand, compareHands } from './hand-evaluator';

export function createInitialState(settings: RoomSettings): GameState {
  return {
    id: '',
    players: [],
    communityCards: [],
    pot: 0,
    pots: [],
    currentPlayerIndex: 0,
    dealerIndex: -1,
    smallBlindIndex: -1,
    bigBlindIndex: -1,
    round: Round.Preflop,
    minRaise: settings.bigBlind,
    currentHighestBet: 0,
    phase: 'waiting',
    winner: null,
    winningHand: null,
    deck: [],
    lastAction: null,
  };
}

export function startNewHand(state: GameState, settings: RoomSettings): GameState {
  const activePlayers = state.players.filter(p => !p.isSittingOut && p.chips > 0);

  if (activePlayers.length < 2) return state;

  // Reset player states for new hand
  const resetPlayers: PlayerState[] = state.players.map(p => ({
    ...p,
    holeCards: [],
    currentBet: 0,
    totalBet: 0,
    folded: false,
    isAllIn: false,
    hasActedThisRound: false,
  }));

  // Rotate dealer
  const dealerIndex = findNextActivePlayer(resetPlayers, state.dealerIndex);

  // Set blinds
  const isHeadsUp = activePlayers.length === 2;
  // In heads-up: dealer = SB
  const sbIndex = isHeadsUp ? dealerIndex : findNextActivePlayer(resetPlayers, dealerIndex);
  const bbIndex = findNextActivePlayer(resetPlayers, sbIndex);

  // Deal cards
  let deck = shuffleDeck(createDeck());
  const activeIndices = resetPlayers
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !p.isSittingOut && p.chips > 0)
    .map(({ i }) => i);

  // Deal 2 cards to each active player
  for (let round = 0; round < 2; round++) {
    for (const idx of activeIndices) {
      const card = deck.shift()!;
      resetPlayers[idx].holeCards.push(card);
    }
  }

  // Post blinds
  const sbPlayer = resetPlayers[sbIndex];
  const bbPlayer = resetPlayers[bbIndex];
  const sbAmount = Math.min(settings.smallBlind, sbPlayer.chips);
  const bbAmount = Math.min(settings.bigBlind, bbPlayer.chips);

  sbPlayer.chips -= sbAmount;
  sbPlayer.currentBet = sbAmount;
  sbPlayer.totalBet = sbAmount;
  if (sbPlayer.chips === 0) sbPlayer.isAllIn = true;

  bbPlayer.chips -= bbAmount;
  bbPlayer.currentBet = bbAmount;
  bbPlayer.totalBet = bbAmount;
  if (bbPlayer.chips === 0) bbPlayer.isAllIn = true;

  // Determine first to act preflop (after BB)
  let firstToAct = findNextActivePlayer(resetPlayers, bbIndex);
  // If only 2 players, first to act is dealer (pre-flop)
  const firstToActPreflop = activeIndices.length === 2
    ? sbIndex  // In heads-up, dealer/SB acts first pre-flop
    : findNextActivePlayer(resetPlayers, bbIndex);

  return {
    ...state,
    players: resetPlayers,
    communityCards: [],
    pot: sbAmount + bbAmount,
    pots: [{ amount: sbAmount + bbAmount, eligiblePlayerIds: resetPlayers.filter(p => !p.isSittingOut && p.chips > 0).map(p => p.id) }],
    currentPlayerIndex: firstToActPreflop,
    dealerIndex,
    smallBlindIndex: sbIndex,
    bigBlindIndex: bbIndex,
    round: Round.Preflop,
    minRaise: settings.bigBlind,
    currentHighestBet: bbAmount,
    phase: 'playing',
    winner: null,
    winningHand: null,
    deck,
    lastAction: 'New hand dealt',
  };
}

function findNextActivePlayer(players: PlayerState[], fromIndex: number): number {
  const count = players.length;
  for (let i = 1; i <= count; i++) {
    const idx = (fromIndex + i) % count;
    const p = players[idx];
    if (!p.isSittingOut && p.chips > 0) return idx;
  }
  return fromIndex;
}

/** Get next player to act (skipping folded/all-in) */
export function getNextActivePlayer(state: GameState): number | null {
  const players = state.players;
  // Try each seat once
  for (let i = 1; i <= players.length; i++) {
    const idx = (state.currentPlayerIndex + i) % players.length;
    const p = players[idx];
    if (!p.folded && !p.isAllIn && !p.isSittingOut && p.chips > 0) {
      return idx;
    }
  }
  return null;
}

/** Check if betting round is complete */
export function isBettingRoundComplete(state: GameState): boolean {
  const activePlayers = state.players.filter(p => !p.folded && !p.isSittingOut);
  const canActPlayers = activePlayers.filter(p => !p.isAllIn);

  // If only one active player left, they win
  if (activePlayers.length <= 1) return true;

  // If no one can act (all all-in), round is complete
  if (canActPlayers.length === 0) return true;

  // Everyone who can act must have acted AND bets must be equal
  const highestBet = state.currentHighestBet;
  return canActPlayers.every(p => p.hasActedThisRound && p.currentBet === highestBet);
}

/** Get valid actions for current player */
export function getValidActions(state: GameState, playerId: string): ValidActions {
  const player = state.players.find(p => p.id === playerId);
  if (!player) {
    return { canCheck: false, canCall: false, canRaise: false, canAllIn: false, callAmount: 0, minRaise: 0, maxRaise: 0, currentBet: 0 };
  }

  const diff = state.currentHighestBet - player.currentBet;
  const canCheck = diff === 0;
  const callAmount = diff;
  const canCall = diff > 0 && player.chips >= diff;
  const canRaise = player.chips > diff;
  const maxRaise = player.chips;
  const canAllIn = player.chips > 0;

  return {
    canCheck,
    canCall,
    canRaise,
    canAllIn,
    callAmount,
    minRaise: Math.max(state.minRaise, diff + state.minRaise <= player.chips ? diff + state.minRaise : 0),
    maxRaise,
    currentBet: state.currentHighestBet,
  };
}

/** Process a player action */
export function processAction(state: GameState, playerId: string, action: PlayerAction, settings: RoomSettings): GameState {
  const playerIndex = state.players.findIndex(p => p.id === playerId);
  if (playerIndex === -1) return state;

  const player = { ...state.players[playerIndex] };
  const newPlayers = [...state.players];

  let newState = { ...state, lastAction: `${player.name}: ${actionDesc(action)}` };

  // Mark player as having acted in this round
  player.hasActedThisRound = true;

  switch (action.type) {
    case 'fold':
      player.folded = true;
      newState.lastAction = `${player.name} folds`;
      break;

    case 'check':
      newState.lastAction = `${player.name} checks`;
      break;

    case 'call': {
      const callAmount = Math.min(action.amount, player.chips);
      player.chips -= callAmount;
      player.currentBet += callAmount;
      player.totalBet += callAmount;
      if (player.chips === 0) player.isAllIn = true;
      newState.pot += callAmount;
      newState.lastAction = `${player.name} calls ${callAmount}`;
      break;
    }

    case 'raise': {
      const raiseAmount = Math.min(action.amount, player.chips);
      const totalAdd = raiseAmount + (state.currentHighestBet - player.currentBet);
      const actualAdd = Math.min(totalAdd, player.chips);
      player.chips -= actualAdd;
      player.currentBet += actualAdd;
      player.totalBet += actualAdd;
      if (player.chips === 0) player.isAllIn = true;
      newState.pot += actualAdd;
      newState.currentHighestBet = Math.max(state.currentHighestBet, player.currentBet);
      newState.minRaise = raiseAmount; // track last raise amount
      newState.lastAction = `${player.name} raises to ${player.currentBet}`;
      // Reset hasActed for all non-folded players except the raiser (they must re-act)
      for (let i = 0; i < newPlayers.length; i++) {
        if (i !== playerIndex && !newPlayers[i].folded && !newPlayers[i].isSittingOut) {
          newPlayers[i].hasActedThisRound = false;
        }
      }
      break;
    }

    case 'allin': {
      const allInAmount = player.chips;
      player.currentBet += allInAmount;
      player.totalBet += allInAmount;
      newState.pot += allInAmount;
      player.chips = 0;
      player.isAllIn = true;
      newState.currentHighestBet = Math.max(state.currentHighestBet, player.currentBet);
      newState.lastAction = `${player.name} goes all-in ${player.currentBet}`;
      break;
    }
  }

  newPlayers[playerIndex] = player;
  newState = { ...newState, players: newPlayers };

  // Check if only one player left
  const activePlayers = newPlayers.filter(p => !p.folded && !p.isSittingOut && p.chips > 0);
  const allInPlayers = newPlayers.filter(p => p.isAllIn && !p.folded);
  const totalActive = activePlayers.length + allInPlayers.length;

  if (totalActive <= 1) {
    // Hand over, award pot
    return endHand(newState, settings);
  }

  // Advance to next player or next round
  const nextIdx = getNextActivePlayer(newState);
  if (nextIdx === null || isBettingRoundComplete(newState)) {
    return advanceRound(newState, settings);
  }

  newState.currentPlayerIndex = nextIdx;
  return newState;
}

function advanceRound(state: GameState, settings: RoomSettings): GameState {
  // Reset bets and acted flags for new round
  const players = state.players.map(p => ({ ...p, currentBet: 0, hasActedThisRound: false }));
  let deck = [...state.deck];
  let newState = { ...state, players, currentHighestBet: 0 };

  // Side pot calculation for all-in scenarios
  const activePlayers = players.filter(p => !p.folded && !p.isSittingOut);
  const hasAllIn = players.some(p => p.isAllIn && !p.folded);

  if (hasAllIn && activePlayers.length > 1) {
    newState = { ...newState, pots: calculateSidePots(newState) };
  }

  switch (state.round) {
    case Round.Preflop: {
      // Deal flop (3 cards)
      deck.shift(); // burn
      const flop = [deck.shift()!, deck.shift()!, deck.shift()!];
      newState = { ...newState, communityCards: flop, round: Round.Flop, deck };
      break;
    }
    case Round.Flop: {
      deck.shift(); // burn
      const turn = deck.shift()!;
      newState = { ...newState, communityCards: [...state.communityCards, turn], round: Round.Turn, deck };
      break;
    }
    case Round.Turn: {
      deck.shift(); // burn
      const river = deck.shift()!;
      newState = { ...newState, communityCards: [...state.communityCards, river], round: Round.River, deck };
      break;
    }
    case Round.River: {
      return endHand(newState, settings);
    }
    default:
      return newState;
  }

  // Determine first to act in the new round
  // In flop/turn/river, first to act is first active player after dealer
  const firstIdx = findNextActivePlayer(newState.players, newState.dealerIndex);
  newState.currentPlayerIndex = firstIdx;

  // If all players except one are all-in, go directly to next round
  const canActPlayers = newState.players.filter(p => !p.folded && !p.isAllIn && !p.isSittingOut && p.chips > 0);
  if (canActPlayers.length <= 1) {
    return advanceRound(newState, settings);
  }

  return newState;
}

function endHand(state: GameState, settings: RoomSettings): GameState {
  const activePlayers = state.players.filter(p => !p.folded && !p.isSittingOut);

  // If everyone else folded
  if (activePlayers.length === 1) {
    const winner = activePlayers[0];
    winner.chips += state.pot;

    const players = state.players.map(p => p.id === winner.id ? winner : p);
    return {
      ...state,
      players,
      phase: 'finished',
      winner: winner.id,
      winningHand: null,
      pot: 0,
      round: Round.Showdown,
      lastAction: `${winner.name} wins ${state.pot} chips`,
    };
  }

  // Showdown - evaluate hands for all non-folded players
  const handResults = new Map<string, HandResult>();
  for (const p of activePlayers) {
    handResults.set(p.id, evaluateHand([...p.holeCards, ...state.communityCards]));
  }

  // Recalculate side pots for final distribution
  const finalPots = calculateSidePots(state);
  const allWinners: string[] = [];
  let bestName = '';

  // Distribute each pot
  const chipAdjustments = new Map<string, number>();
  for (const p of state.players) chipAdjustments.set(p.id, 0);

  for (const pot of finalPots) {
    // Find eligible players who are still active (not folded)
    const eligible = pot.eligiblePlayerIds.filter(id =>
      activePlayers.some(ap => ap.id === id)
    );

    if (eligible.length === 0) continue;

    // Sort eligible players by hand strength
    eligible.sort((a, b) => compareHands(handResults.get(a)!, handResults.get(b)!));

    const best = handResults.get(eligible[0])!;
    const winners = eligible.filter(id => compareHands(handResults.get(id)!, best) === 0);

    // Split pot among winners
    const share = Math.floor(pot.amount / winners.length);
    const remainder = pot.amount - share * winners.length;

    for (let i = 0; i < winners.length; i++) {
      const extra = (i === 0) ? remainder : 0;
      chipAdjustments.set(winners[i], (chipAdjustments.get(winners[i]) || 0) + share + extra);
      if (!allWinners.includes(winners[i])) allWinners.push(winners[i]);
    }

    if (winners.length > 0) {
      bestName = handResults.get(winners[0])?.name || '';
    }
  }

  const players = state.players.map(p => ({
    ...p,
    chips: p.chips + (chipAdjustments.get(p.id) || 0),
  }));

  const winnerStr = allWinners.map(id => state.players.find(p => p.id === id)?.name).join(', ');

  return {
    ...state,
    players,
    phase: 'finished',
    winner: allWinners.length === 1 ? allWinners[0] : null,
    winningHand: bestName ? { rank: 0, score: 0, bestCards: [], name: bestName } : null,
    pot: 0,
    round: Round.Showdown,
    lastAction: `${winnerStr} win with ${bestName}`,
  };
}

function calculateSidePots(state: GameState): Pot[] {
  const pots: Pot[] = [];
  const involvedPlayers = state.players.filter(p => !p.folded && !p.isSittingOut);

  // Get all-in players sorted by totalBet
  const allInPlayers = state.players
    .filter(p => p.isAllIn && !p.folded)
    .sort((a, b) => a.totalBet - b.totalBet);

  if (allInPlayers.length === 0) {
    // Single main pot
    return [{ amount: computeTotalBet(state), eligiblePlayerIds: involvedPlayers.map(p => p.id) }];
  }

  let processedAmount = 0;
  for (const allInPlayer of allInPlayers) {
    const atRisk = allInPlayer.totalBet - processedAmount;
    if (atRisk <= 0) continue;

    const potContributors = state.players.filter(p =>
      !p.folded && !p.isSittingOut && p.totalBet > processedAmount
    );

    const potAmount = potContributors.reduce((sum, p) => {
      return sum + Math.min(p.totalBet - processedAmount, atRisk);
    }, 0);

    const eligibleIds = state.players
      .filter(p => !p.folded && !p.isSittingOut && p.totalBet >= allInPlayer.totalBet)
      .map(p => p.id);

    pots.push({ amount: potAmount, eligiblePlayerIds: eligibleIds });
    processedAmount += atRisk;
  }

  // Remaining pot for players who still have chips
  const remainingPlayers = state.players.filter(p => !p.folded && !p.isSittingOut);
  const remainingAmount = remainingPlayers.reduce((sum, p) => sum + p.totalBet - processedAmount, 0);

  if (remainingAmount > 0) {
    pots.push({
      amount: remainingAmount,
      eligiblePlayerIds: remainingPlayers.map(p => p.id),
    });
  }

  return pots;
}

function computeTotalBet(state: GameState): number {
  return state.players.reduce((sum, p) => sum + p.totalBet, 0);
}

function actionDesc(action: PlayerAction): string {
  switch (action.type) {
    case 'fold': return 'folds';
    case 'check': return 'checks';
    case 'call': return `calls ${action.amount}`;
    case 'raise': return `raises to ${action.amount}`;
    case 'allin': return 'all-in';
  }
}
