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

/** Range pondérée : chaque combo a un poids (0..1) proportionnel à sa probabilité. */
export interface WeightedRange {
  combos: Card[][];
  weights: number[];
}

/**
 * Équité de hero contre une range pondérée par adversaire (Monte-Carlo, préflop comme postflop).
 * À chaque tirage : un combo par adversaire selon son poids, sans conflit de cartes, puis la fin du board.
 */
export function equityVsRanges(
  hero: readonly Card[],
  board: readonly Card[],
  ranges: readonly WeightedRange[],
  iterations = 1500,
  rng: Rng = defaultRng,
): number {
  const base = new Uint8Array(52);
  for (const c of [...hero, ...board]) base[c] = 1;
  const prepared = ranges
    .map((r) => {
      const combos: Card[][] = [];
      const cum: number[] = [];
      let total = 0;
      r.combos.forEach((c, i) => {
        const w = r.weights[i];
        if (w > 0 && !base[c[0]] && !base[c[1]]) {
          total += w;
          combos.push(c);
          cum.push(total);
        }
      });
      return { combos, cum, total };
    })
    .filter((r) => r.total > 0);
  if (!prepared.length) return 1;

  const pick = (r: (typeof prepared)[number]) => {
    const x = rng() * r.total;
    let lo = 0;
    let hi = r.cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (r.cum[mid] > x) hi = mid;
      else lo = mid + 1;
    }
    return r.combos[lo];
  };

  const missing = 5 - board.length;
  const taken = new Uint8Array(52);
  const deck: Card[] = [];
  const b: Card[] = [];
  const opp: Card[][] = [];
  let total = 0;
  let n = 0;
  for (let it = 0; it < iterations; it++) {
    taken.set(base);
    opp.length = 0;
    for (const r of prepared) {
      let combo: Card[] | null = null;
      for (let tries = 0; tries < 20 && !combo; tries++) {
        const c = pick(r);
        if (!taken[c[0]] && !taken[c[1]]) combo = c;
      }
      if (!combo) break;
      taken[combo[0]] = taken[combo[1]] = 1;
      opp.push(combo);
    }
    if (opp.length < prepared.length) continue;

    deck.length = 0;
    for (let c = 0; c < 52; c++) if (!taken[c]) deck.push(c);
    b.length = 0;
    for (const c of board) b.push(c);
    for (let k = 0; k < missing; k++) {
      const j = k + randInt(rng, deck.length - k);
      [deck[k], deck[j]] = [deck[j], deck[k]];
      b.push(deck[k]);
    }
    const heroScore = evaluate([...hero, ...b]);
    let best = heroScore;
    let nBest = 1;
    let heroBest = true;
    for (const o of opp) {
      const s = evaluate([o[0], o[1], ...b]);
      if (s > best) {
        best = s;
        nBest = 1;
        heroBest = false;
      } else if (s === best) nBest++;
    }
    if (heroBest) total += 1 / nBest;
    n++;
  }
  return n ? total / n : 0;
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
