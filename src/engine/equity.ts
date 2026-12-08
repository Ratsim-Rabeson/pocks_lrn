import { Card, Rng, defaultRng, deckWithout, randInt } from './cards';
import { evaluate } from './evaluator';

export interface EquityResult {
  /** Part du pot gagnée en moyenne par chaque main (0..1), égalités partagées. */
  equity: number[];
  win: number[];
  tie: number[];
  samples: number;
  exact: boolean;
}

function scoreRound(hands: readonly Card[][], board: Card[], acc: { eq: number[]; win: number[]; tie: number[] }) {
  let best = -1;
  let nBest = 0;
  const scores: number[] = new Array(hands.length);
  for (let i = 0; i < hands.length; i++) {
    const s = evaluate([...hands[i], ...board]);
    scores[i] = s;
    if (s > best) {
      best = s;
      nBest = 1;
    } else if (s === best) nBest++;
  }
  for (let i = 0; i < hands.length; i++) {
    if (scores[i] === best) {
      acc.eq[i] += 1 / nBest;
      if (nBest === 1) acc.win[i]++;
      else acc.tie[i]++;
    }
  }
}

function finish(acc: { eq: number[]; win: number[]; tie: number[] }, n: number, exact: boolean): EquityResult {
  return {
    equity: acc.eq.map((v) => v / n),
    win: acc.win.map((v) => v / n),
    tie: acc.tie.map((v) => v / n),
    samples: n,
    exact,
  };
}

/** Énumération exhaustive des boards possibles (raisonnable quand il manque 2 cartes ou moins). */
export function equityExact(hands: readonly Card[][], board: readonly Card[]): EquityResult {
  const dead = [...hands.flat(), ...board];
  const deck = deckWithout(dead);
  const missing = 5 - board.length;
  const acc = { eq: hands.map(() => 0), win: hands.map(() => 0), tie: hands.map(() => 0) };
  let n = 0;
  const cur = [...board];
  const rec = (start: number, left: number) => {
    if (left === 0) {
      scoreRound(hands, cur, acc);
      n++;
      return;
    }
    for (let i = start; i <= deck.length - left; i++) {
      cur.push(deck[i]);
      rec(i + 1, left - 1);
      cur.pop();
    }
  };
  rec(0, missing);
  return finish(acc, n, true);
}

export function equityMonteCarlo(
  hands: readonly Card[][],
  board: readonly Card[],
  iterations = 10000,
  rng: Rng = defaultRng,
): EquityResult {
  const dead = [...hands.flat(), ...board];
  const deck = deckWithout(dead);
  const missing = 5 - board.length;
  const acc = { eq: hands.map(() => 0), win: hands.map(() => 0), tie: hands.map(() => 0) };
  const cur = [...board];
  for (let it = 0; it < iterations; it++) {
    cur.length = board.length;
    for (let k = 0; k < missing; k++) {
      const j = k + randInt(rng, deck.length - k);
      [deck[k], deck[j]] = [deck[j], deck[k]];
      cur.push(deck[k]);
    }
    scoreRound(hands, cur, acc);
  }
  return finish(acc, iterations, false);
}

/** Exact postflop, Monte Carlo préflop. */
export function equity(hands: readonly Card[][], board: readonly Card[] = [], iterations = 20000, rng?: Rng): EquityResult {
  if (board.length >= 3) return equityExact(hands, board);
  return equityMonteCarlo(hands, board, iterations, rng);
}

/**
 * Équité d'une main contre nOpp mains aléatoires (sert au coach et aux bots).
 */
export function equityVsRandom(
  hero: readonly Card[],
  board: readonly Card[],
  nOpp: number,
  iterations = 1500,
  rng: Rng = defaultRng,
): number {
  if (nOpp <= 0) return 1;
  const deck = deckWithout([...hero, ...board]);
  const missing = 5 - board.length;
  const need = missing + 2 * nOpp;
  let total = 0;
  const b: Card[] = [];
  for (let it = 0; it < iterations; it++) {
    for (let k = 0; k < need; k++) {
      const j = k + randInt(rng, deck.length - k);
      [deck[k], deck[j]] = [deck[j], deck[k]];
    }
    b.length = 0;
    for (const c of board) b.push(c);
    for (let k = 0; k < missing; k++) b.push(deck[k]);
    const heroScore = evaluate([...hero, ...b]);
    let best = heroScore;
    let nBest = 1;
    let heroBest = true;
    for (let o = 0; o < nOpp; o++) {
      const s = evaluate([deck[missing + 2 * o], deck[missing + 2 * o + 1], ...b]);
      if (s > best) {
        best = s;
        nBest = 1;
        heroBest = false;
      } else if (s === best) nBest++;
    }
    if (heroBest) total += 1 / nBest;
  }
  return total / iterations;
}
