import { Card, RANK_CHARS, Rng, defaultRng, makeCard, pick, rankOf, suitOf } from './cards';

/**
 * Les 169 classes de mains de départ ("AA", "AKs", "AKo") et la grille 13x13.
 * Grille : ligne i / colonne j avec index 0 = As. Au-dessus de la diagonale (i < j) : assorties ;
 * en dessous (i > j) : dépareillées ; diagonale : paires.
 */
export type HandClass = string;

const R = (idx: number) => RANK_CHARS[12 - idx]; // idx 0 = A

export function gridClass(row: number, col: number): HandClass {
  if (row === col) return R(row) + R(col);
  if (row < col) return R(row) + R(col) + 's';
  return R(col) + R(row) + 'o';
}

export const ALL_CLASSES: HandClass[] = (() => {
  const out: HandClass[] = [];
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) out.push(gridClass(i, j));
  return out;
})();

export function classOf(c1: Card, c2: Card): HandClass {
  const r1 = rankOf(c1);
  const r2 = rankOf(c2);
  const hi = Math.max(r1, r2);
  const lo = Math.min(r1, r2);
  if (hi === lo) return RANK_CHARS[hi] + RANK_CHARS[lo];
  return RANK_CHARS[hi] + RANK_CHARS[lo] + (suitOf(c1) === suitOf(c2) ? 's' : 'o');
}

export function classRanks(hc: HandClass): [number, number] {
  return [RANK_CHARS.indexOf(hc[0]), RANK_CHARS.indexOf(hc[1])];
}

export const isPair = (hc: HandClass) => hc.length === 2;
export const isSuited = (hc: HandClass) => hc.endsWith('s');

/** Toutes les combinaisons concrètes d'une classe (6 paires, 4 assorties, 12 dépareillées). */
export function combosOf(hc: HandClass, dead: readonly Card[] = []): Card[][] {
  const [a, b] = classRanks(hc);
  const deadSet = new Set(dead);
  const out: Card[][] = [];
  for (let s1 = 0; s1 < 4; s1++) {
    for (let s2 = 0; s2 < 4; s2++) {
      if (isPair(hc)) {
        if (s2 <= s1) continue;
      } else if (isSuited(hc) ? s1 !== s2 : s1 === s2) continue;
      const c1 = makeCard(a, s1);
      const c2 = makeCard(b, s2);
      if (deadSet.has(c1) || deadSet.has(c2)) continue;
      out.push([c1, c2]);
    }
  }
  return out;
}

export function comboCount(hc: HandClass): number {
  return isPair(hc) ? 6 : isSuited(hc) ? 4 : 12;
}

export function randomComboOf(hc: HandClass, rng: Rng = defaultRng, dead: readonly Card[] = []): Card[] {
  return pick(rng, combosOf(hc, dead));
}

/**
 * Lecture d'une range texte : "22+, A2s+, KTo+, 76s, T9s-65s, AQo".
 */
export function parseRange(text: string): Set<HandClass> {
  const out = new Set<HandClass>();
  const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [from, to] = part.split('-').map((s) => s.trim());
      const suffix = from.slice(2);
      const [hiA, loA] = classRanks(from);
      const [hiB, loB] = classRanks(to);
      if (from.length === 2 && to.length === 2) {
        for (let r = Math.min(hiA, hiB); r <= Math.max(hiA, hiB); r++) out.add(RANK_CHARS[r] + RANK_CHARS[r]);
      } else if (hiA === hiB) {
        for (let r = Math.min(loA, loB); r <= Math.max(loA, loB); r++) out.add(RANK_CHARS[hiA] + RANK_CHARS[r] + suffix);
      } else {
        // connecteurs : T9s-65s
        const gap = hiA - loA;
        for (let h = Math.min(hiA, hiB); h <= Math.max(hiA, hiB); h++) out.add(RANK_CHARS[h] + RANK_CHARS[h - gap] + suffix);
      }
      continue;
    }
    const plus = part.endsWith('+');
    const hc = plus ? part.slice(0, -1) : part;
    const [hi, lo] = classRanks(hc);
    if (hi < 0 || lo < 0) throw new Error(`Range invalide : ${part}`);
    if (!plus) {
      out.add(hc);
    } else if (isPair(hc)) {
      for (let r = hi; r <= 12; r++) out.add(RANK_CHARS[r] + RANK_CHARS[r]);
    } else {
      const suffix = hc.slice(2);
      for (let r = lo; r < hi; r++) out.add(RANK_CHARS[hi] + RANK_CHARS[r] + suffix);
    }
  }
  return out;
}

/** Pourcentage des 1326 combinaisons couvertes par une range. */
export function rangePercent(range: Set<HandClass>): number {
  let n = 0;
  for (const hc of range) n += comboCount(hc);
  return n / 1326;
}

/**
 * Formule de Bill Chen (publiée par Lou Krieger dans "Hold'em Excellence") :
 * un score rapide de la force d'une main de départ.
 */
export function chenScore(hc: HandClass): number {
  const [hi, lo] = classRanks(hc);
  const base = (r: number) => (r === 12 ? 10 : r === 11 ? 8 : r === 10 ? 7 : r === 9 ? 6 : (r + 2) / 2);
  let score = base(hi);
  if (isPair(hc)) return Math.max(5, score * 2);
  if (isSuited(hc)) score += 2;
  const gap = hi - lo - 1;
  score -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
  if (gap <= 1 && hi < 10) score += 1; // connecteurs sous la dame
  return Math.ceil(score);
}

/** Classement des 169 classes (0 = meilleure) pondéré par le nombre de combinaisons. */
export const HAND_PERCENTILE: Record<HandClass, number> = (() => {
  const sorted = [...ALL_CLASSES].sort((a, b) => chenScore(b) - chenScore(a) || comboCount(a) - comboCount(b));
  const out: Record<string, number> = {};
  let acc = 0;
  for (const hc of sorted) {
    out[hc] = (acc + comboCount(hc) / 2) / 1326;
    acc += comboCount(hc);
  }
  return out;
})();
