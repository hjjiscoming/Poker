import { Card, HandRank, HandResult, SUITS } from '../types';

/**
 * Finds the best 5-card hand from a set of cards (typically 7).
 * Uses brute force: try all C(n,5) combinations.
 * n is small (≤7), so this is fast enough.
 */
export function evaluateHand(cards: Card[]): HandResult {
  const combos = getCombinations(cards, 5);
  let best: HandResult | null = null;

  for (const combo of combos) {
    const result = evaluate5Cards(combo);
    if (!best || compareHands(result, best) > 0) {
      best = result;
    }
  }

  return best!;
}

/** Compare two hand results. Returns >0 if a wins, <0 if b wins, 0 if tie. */
export function compareHands(a: HandResult, b: HandResult): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  return a.score - b.score;
}

function evaluate5Cards(cards: Card[]): HandResult {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const isFlush = sorted.every(c => c.suit === sorted[0].suit);
  const straightInfo = checkStraight(sorted);

  if (isFlush && straightInfo) {
    if (straightInfo.high === 14) {
      return { rank: HandRank.RoyalFlush, score: 14, bestCards: sorted, name: 'Royal Flush' };
    }
    return { rank: HandRank.StraightFlush, score: straightInfo.high, bestCards: sorted, name: `Straight Flush` };
  }

  const counts = getRankCounts(sorted);

  // Four of a kind
  if (counts[0].count === 4) {
    const quadRank = counts[0].rank;
    const kicker = counts[1].rank;
    return {
      rank: HandRank.FourOfAKind,
      score: quadRank * 15 + kicker,
      bestCards: sorted,
      name: `Four ${RANK_STR(quadRank)}`,
    };
  }

  // Full house
  if (counts[0].count === 3 && counts[1].count === 2) {
    const trips = counts[0].rank;
    const pair = counts[1].rank;
    return {
      rank: HandRank.FullHouse,
      score: trips * 15 + pair,
      bestCards: sorted,
      name: `Full House ${RANK_STR(trips)} over ${RANK_STR(pair)}`,
    };
  }

  if (isFlush) {
    const score = sorted.reduce((s, c, i) => s + c.rank * Math.pow(15, 4 - i), 0);
    return { rank: HandRank.Flush, score, bestCards: sorted, name: 'Flush' };
  }

  if (straightInfo) {
    return { rank: HandRank.Straight, score: straightInfo.high, bestCards: sorted, name: `Straight ${RANK_STR(straightInfo.high)}` };
  }

  // Three of a kind
  if (counts[0].count === 3) {
    const trips = counts[0].rank;
    const kickers = counts.slice(1).map(c => c.rank);
    const score = trips * 15 * 15 + kickers[0] * 15 + kickers[1];
    return { rank: HandRank.ThreeOfAKind, score, bestCards: sorted, name: `Three ${RANK_STR(trips)}` };
  }

  // Two pair
  if (counts[0].count === 2 && counts[1].count === 2) {
    const high = Math.max(counts[0].rank, counts[1].rank);
    const low = Math.min(counts[0].rank, counts[1].rank);
    const kicker = counts[2].rank;
    const score = high * 15 * 15 + low * 15 + kicker;
    return { rank: HandRank.TwoPair, score, bestCards: sorted, name: `Two Pair ${RANK_STR(high)} ${RANK_STR(low)}` };
  }

  // One pair
  if (counts[0].count === 2) {
    const pair = counts[0].rank;
    const kickers = counts.slice(1).map(c => c.rank);
    const score = pair * Math.pow(15, 3) + kickers[0] * 15 * 15 + kickers[1] * 15 + kickers[2];
    return { rank: HandRank.OnePair, score, bestCards: sorted, name: `Pair ${RANK_STR(pair)}` };
  }

  // High card
  const score = sorted.reduce((s, c, i) => s + c.rank * Math.pow(15, 4 - i), 0);
  return { rank: HandRank.HighCard, score, bestCards: sorted, name: `High Card ${RANK_STR(sorted[0].rank)}` };
}

function checkStraight(sorted: Card[]): { high: number } | null {
  // Remove duplicate ranks
  const unique = [...new Set(sorted.map(c => c.rank))].sort((a, b) => b - a);

  // Check normal straight
  for (let i = 0; i <= unique.length - 5; i++) {
    if (unique[i] - unique[i + 4] === 4) {
      return { high: unique[i] };
    }
  }

  // Check A-2-3-4-5 (wheel)
  if (unique.includes(14) && unique.includes(2) && unique.includes(3) &&
      unique.includes(4) && unique.includes(5)) {
    return { high: 5 };
  }

  return null;
}

interface RankCount {
  rank: number;
  count: number;
}

function getRankCounts(sorted: Card[]): RankCount[] {
  const map = new Map<number, number>();
  for (const c of sorted) {
    map.set(c.rank, (map.get(c.rank) || 0) + 1);
  }
  return [...map.entries()]
    .map(([rank, count]) => ({ rank, count }))
    .sort((a, b) => b.count !== a.count ? b.count - a.count : b.rank - a.rank);
}

function getCombinations(cards: Card[], k: number): Card[][] {
  if (k === 0) return [[]];
  if (cards.length < k) return [];

  const [first, ...rest] = cards;
  const withFirst = getCombinations(rest, k - 1).map(c => [first, ...c]);
  const withoutFirst = getCombinations(rest, k);
  return [...withFirst, ...withoutFirst];
}

function RANK_STR(r: number): string {
  const names: Record<number, string> = {
    2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8',
    9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A'
  };
  return names[r] || '?';
}
