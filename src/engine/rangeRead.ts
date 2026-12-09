import { Card, deckWithout, rankOf, suitOf } from './cards';
import { Category, categoryOf, evaluate } from './evaluator';
import { HandClass, classOf, comboCount, combosOf } from './hands';

/**
 * Lecture de range simplifiée et pédagogique (pas un solver).
 * Les boards utilisés sont « propres » (voir isCleanBoard) pour que chaque catégorie soit sans ambiguïté.
 */

export type Tier = 'fort' | 'toppaire' | 'paire' | 'tirage' | 'air';
export const TIERS: Tier[] = ['fort', 'toppaire', 'paire', 'tirage', 'air'];
export const TIER_NAMES_FR: Record<Tier, string> = {
  fort: 'Main forte (double paire ou mieux)',
  toppaire: 'Top paire ou overpair',
  paire: 'Paire moyenne ou faible',
  tirage: 'Tirage (couleur ou quinte bilatérale)',
  air: 'Rien (hauteur, ventrale)',
};
export const TIER_SHORT_FR: Record<Tier, string> = {
  fort: 'fort',
  toppaire: 'top paire',
  paire: 'paire faible',
  tirage: 'tirages',
  air: 'air',
};

export type VillainAction = 'bet' | 'checkcall' | 'check';
export const ACTION_NAMES_FR: Record<VillainAction, string> = {
  bet: 'Mise forte (2/3 du pot ou plus)',
  checkcall: 'Check puis paie',
  check: 'Check',
};

/** Ce que garde chaque action au flop et au turn. À la river, voir narrow(). */
const KEEPS: Record<VillainAction, Tier[]> = {
  bet: ['fort', 'toppaire', 'tirage'],
  checkcall: ['toppaire', 'paire', 'tirage'],
  check: ['paire', 'tirage', 'air'],
};

const rankMask = (cards: readonly Card[]) => cards.reduce((m, c) => m | (1 << rankOf(c)), 0);

function hasStraight(mask: number): boolean {
  const m = (mask << 1) | ((mask >> 12) & 1); // as en bas pour A-2-3-4-5
  for (let lo = 0; lo <= 9; lo++) if (((m >> lo) & 0b11111) === 0b11111) return true;
  return false;
}

/** Board sans paire, sans 4 cartes de même couleur et sans quinte à lui seul. */
export function isCleanBoard(board: readonly Card[]): boolean {
  const ranks = new Set(board.map(rankOf));
  if (ranks.size !== board.length) return false;
  const suits = [0, 0, 0, 0];
  for (const c of board) suits[suitOf(c)]++;
  if (Math.max(...suits) >= 4) return false;
  return !hasStraight(rankMask(board));
}

/** Tirage couleur ou tirage quinte à deux sorties qui utilise une carte en main (flop ou turn). */
export function isDraw(combo: readonly Card[], board: readonly Card[]): boolean {
  if (board.length >= 5) return false;
  const all = [...combo, ...board];
  // Tirage couleur : 4 cartes d'une couleur dont au moins une en main.
  for (let s = 0; s < 4; s++) {
    if (all.filter((c) => suitOf(c) === s).length === 4 && combo.some((c) => suitOf(c) === s)) return true;
  }
  // Tirage quinte : au moins deux rangs complètent une quinte qui utilise une carte en main.
  const allMask = rankMask(all);
  const boardMask = rankMask(board);
  let completing = 0;
  for (let r = 0; r < 13; r++) {
    if (allMask & (1 << r)) continue;
    if (hasStraight(allMask | (1 << r)) && !hasStraight(boardMask | (1 << r))) completing++;
  }
  return completing >= 2;
}

/** Catégorie d'un combo sur un board propre (3 à 5 cartes). */
export function tierOf(combo: readonly Card[], board: readonly Card[]): Tier {
  const cat = categoryOf(evaluate([...combo, ...board]));
  if (cat >= Category.TwoPair) return 'fort';
  if (cat === Category.Pair) {
    const top = Math.max(...board.map(rankOf));
    const [a, b] = combo.map(rankOf);
    const pairRank = a === b ? a : board.some((c) => rankOf(c) === a) ? a : b;
    if (pairRank >= top) return 'toppaire';
    return 'paire';
  }
  return isDraw(combo, board) ? 'tirage' : 'air';
}

/** Toutes les combinaisons concrètes d'une liste de classes, sans les cartes mortes. */
export function rangeCombos(classes: Iterable<HandClass>, dead: readonly Card[]): Card[][] {
  const out: Card[][] = [];
  for (const hc of classes) out.push(...combosOf(hc, dead));
  return out;
}

/**
 * Garde les combos cohérents avec l'action adverse sur ce board.
 * À la river, une mise garde les mains fortes, les top paires et les tirages ratés (bluffs naturels).
 */
export function narrow(combos: readonly Card[][], board: readonly Card[], action: VillainAction): Card[][] {
  if (board.length === 5) {
    const turn = board.slice(0, 4);
    return combos.filter((h) => {
      const t = tierOf(h, board);
      if (action === 'bet') return t === 'fort' || t === 'toppaire' || (t === 'air' && tierOf(h, turn) === 'tirage');
      if (action === 'checkcall') return t === 'toppaire' || t === 'paire';
      return t === 'paire' || t === 'air';
    });
  }
  const keeps = KEEPS[action];
  return combos.filter((h) => keeps.includes(tierOf(h, board)));
}

export function tierBreakdown(combos: readonly Card[][], board: readonly Card[]): Record<Tier, number> {
  const out: Record<Tier, number> = { fort: 0, toppaire: 0, paire: 0, tirage: 0, air: 0 };
  for (const h of combos) out[tierOf(h, board)]++;
  return out;
}

/** Part de chaque classe encore présente (0..1), pour la grille 13x13. */
export function classWeights(combos: readonly Card[][]): Record<HandClass, number> {
  const counts: Record<string, number> = {};
  for (const [a, b] of combos) {
    const hc = classOf(a, b);
    counts[hc] = (counts[hc] ?? 0) + 1;
  }
  const out: Record<string, number> = {};
  for (const [hc, n] of Object.entries(counts)) out[hc] = Math.round((n / comboCount(hc)) * 1000) / 1000;
  return out;
}

const overlaps = (a: readonly Card[], b: readonly Card[]) => a.some((c) => b.includes(c));

/** Part des combos adverses strictement devant hero maintenant (board de 3 cartes ou plus). */
export function shareAhead(hero: readonly Card[], board: readonly Card[], combos: readonly Card[][]): number {
  const live = combos.filter((h) => !overlaps(h, hero));
  if (!live.length) return 0;
  const heroScore = evaluate([...hero, ...board]);
  return live.filter((h) => evaluate([...h, ...board]) > heroScore).length / live.length;
}

/** Équité exacte de hero contre une range (chaque combo pèse autant), au turn ou à la river. */
export function equityVsRange(hero: readonly Card[], board: readonly Card[], combos: readonly Card[][]): number {
  if (board.length < 4) throw new Error('equityVsRange : turn ou river uniquement');
  const live = combos.filter((h) => !overlaps(h, hero) && !overlaps(h, board));
  if (!live.length) return 0;
  let total = 0;
  for (const villain of live) {
    if (board.length === 5) {
      total += share(evaluate([...hero, ...board]), evaluate([...villain, ...board]));
      continue;
    }
    const rivers = deckWithout([...hero, ...villain, ...board]);
    let sum = 0;
    for (const r of rivers) sum += share(evaluate([...hero, ...board, r]), evaluate([...villain, ...board, r]));
    total += sum / rivers.length;
  }
  return total / live.length;
}

const share = (h: number, v: number) => (h > v ? 1 : h === v ? 0.5 : 0);
