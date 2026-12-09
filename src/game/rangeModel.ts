import { Card, cardsToString, deckWithout } from '../engine/cards';
import type { WeightedRange } from '../engine/equity';
import { evaluate } from '../engine/evaluator';
import { ALL_CLASSES, HAND_PERCENTILE, HandClass, combosOf } from '../engine/hands';
import { isDraw } from '../engine/rangeRead';
import { RFI_6MAX, type Position6 } from '../content/ranges';
import type { Move, Table } from './table';

/**
 * Range estimée d'un adversaire à partir de la ligne qu'il a jouée dans la main.
 * Modèle simplifié et pédagogique (pas un solver) : chaque combo garde un poids entre 0 et 1,
 * multiplié à chaque action. Pas de filtre strict, donc la range ne devient jamais vide.
 */

/** Les 1326 combos et leur classe, calculés une fois. */
const ALL: { combo: Card[]; hc: HandClass }[] = ALL_CLASSES.flatMap((hc) => combosOf(hc).map((combo) => ({ combo, hc })));

// ---------- Préflop ----------

const top = (pct: number, premiumWeight = 1, premiumPct = 0.03) => (hc: HandClass) => {
  const p = HAND_PERCENTILE[hc];
  if (p > pct) return 0;
  return p <= premiumPct ? premiumWeight : 1;
};

/** Position d'ouverture : bouton, petite blinde, puis CO, HJ, UTG en remontant depuis le bouton. */
function openPosition(table: Table, seat: number): Position6 {
  if (seat === table.sbSeat) return 'SB';
  if (seat === table.button) return 'BTN';
  const n = table.players.length;
  let k = 0;
  for (let s = (seat + 1) % n; s !== table.button; s = (s + 1) % n) if (!table.players[s].out) k++;
  return k === 0 ? 'CO' : k === 1 ? 'HJ' : 'UTG';
}

/** Poids préflop de chaque classe selon les coups préflop du siège (les poids se multiplient). */
function preflopWeights(table: Table, seat: number, moves: readonly Move[]): (hc: HandClass) => number {
  const rules: ((hc: HandClass) => number)[] = [];
  let level = 1; // la grosse blinde compte comme la première mise
  let limpers = 0;
  for (const m of moves) {
    if (m.street !== 'preflop') break;
    const mine = m.seat === seat;
    if (m.type === 'raise' || m.type === 'bet') {
      level++;
      if (!mine) continue;
      if (level === 2) {
        if (limpers > 0) rules.push(top(0.2));
        else {
          const rfi = RFI_6MAX[openPosition(table, seat)];
          rules.push((hc) => (rfi.has(hc) ? 1 : 0));
        }
      } else rules.push(top(level === 3 ? 0.07 : 0.03));
    } else if (m.type === 'call') {
      if (level === 1) {
        if (mine) rules.push(top(m.seat === table.sbSeat && limpers === 0 ? 0.6 : 0.5));
        limpers++;
      } else if (mine) {
        if (level === 2) rules.push(top(seat === table.bbSeat ? 0.45 : 0.3, 0.3));
        else if (level === 3) rules.push(top(0.12, 0.5, 0.02));
        else rules.push(top(0.04));
      }
    }
  }
  return (hc) => rules.reduce((w, r) => w * r(hc), 1);
}

// ---------- Postflop ----------

export type HandBucket = 'strong' | 'medium' | 'draw' | 'weak';

/** Scores triés de toutes les mains possibles sur un board (cache). */
const strengthCache = new Map<string, Int32Array>();
function boardScores(board: readonly Card[]): Int32Array {
  const key = cardsToString(board);
  let scores = strengthCache.get(key);
  if (!scores) {
    const deck = deckWithout(board);
    const list: number[] = [];
    for (let i = 0; i < deck.length; i++) for (let j = i + 1; j < deck.length; j++) list.push(evaluate([deck[i], deck[j], ...board]));
    scores = Int32Array.from(list).sort();
    if (strengthCache.size > 64) strengthCache.clear();
    strengthCache.set(key, scores);
  }
  return scores;
}

/** Part des mains possibles que ce combo bat sur ce board (0..1, égalités à moitié). */
export function handStrength(combo: readonly Card[], board: readonly Card[]): number {
  const scores = boardScores(board);
  const s = evaluate([...combo, ...board]);
  const lower = (x: number) => {
    let lo = 0;
    let hi = scores.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (scores[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const below = lower(s);
  const equal = lower(s + 1) - below;
  return (below + equal / 2) / scores.length;
}

export function handBucket(combo: readonly Card[], board: readonly Card[]): HandBucket {
  const hs = handStrength(combo, board);
  if (hs >= 0.85) return 'strong';
  if (board.length < 5 && isDraw(combo, board)) return 'draw';
  return hs >= 0.6 ? 'medium' : 'weak';
}

/** Probabilité relative de chaque action selon la catégorie de la main. */
const LIKELIHOOD: Record<'bet' | 'raise' | 'call' | 'check', Record<HandBucket, number>> = {
  bet: { strong: 1, medium: 0.4, draw: 0.65, weak: 0.15 },
  raise: { strong: 1, medium: 0.15, draw: 0.35, weak: 0.08 },
  call: { strong: 0.5, medium: 1, draw: 0.9, weak: 0.12 },
  check: { strong: 0.35, medium: 1, draw: 0.8, weak: 1 },
};
const BOARD_SIZE = { flop: 3, turn: 4, river: 5 } as const;

// ---------- Range estimée ----------

export interface RangeOptions {
  /** Rétrécir la range avec les actions après le flop (sinon : préflop seulement). */
  postflop?: boolean;
}

/** Range estimée du siège `seat` d'après ses coups dans la main en cours. */
export function estimateRange(table: Table, seat: number, { postflop = true }: RangeOptions = {}): WeightedRange {
  const pre = preflopWeights(table, seat, table.moves);
  const classWeight = new Map<HandClass, number>();
  for (const hc of ALL_CLASSES) classWeight.set(hc, pre(hc));

  const board = table.board;
  const onBoard = new Uint8Array(52);
  for (const c of board) onBoard[c] = 1;
  const combos: Card[][] = [];
  const weights: number[] = [];
  for (const { combo, hc } of ALL) {
    combos.push(combo);
    weights.push(onBoard[combo[0]] || onBoard[combo[1]] ? 0 : classWeight.get(hc)!);
  }
  if (!postflop) return { combos, weights };

  for (const m of table.moves) {
    if (m.seat !== seat || m.street === 'preflop' || m.street === 'showdown' || m.type === 'fold') continue;
    const streetBoard = board.slice(0, BOARD_SIZE[m.street]);
    const likelihood = LIKELIHOOD[m.type];
    for (let i = 0; i < combos.length; i++) {
      if (weights[i] > 0) weights[i] *= likelihood[handBucket(combos[i], streetBoard)];
    }
  }
  return { combos, weights };
}
