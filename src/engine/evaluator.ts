import { Card, rankOf, suitOf } from './cards';

/**
 * Évaluateur de mains de 5 à 7 cartes.
 * Le score est un entier : plus il est grand, meilleure est la main.
 * score = catégorie << 20 | kicker1 << 16 | ... | kicker5
 */
export enum Category {
  HighCard = 0,
  Pair = 1,
  TwoPair = 2,
  Trips = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  Quads = 7,
  StraightFlush = 8,
}

export const CATEGORY_NAMES_FR = [
  'Hauteur',
  'Paire',
  'Double paire',
  'Brelan',
  'Quinte',
  'Couleur',
  'Full',
  'Carré',
  'Quinte flush',
];

const rankCounts = new Int8Array(13);
const suitCounts = new Int8Array(4);
const suitMasks = new Int32Array(4);

/** Plus haute carte d'une quinte contenue dans le masque de rangs (13 bits), ou -1. */
function straightHigh(mask: number): number {
  // Ajoute l'as en bas (bit -1) pour la quinte A-2-3-4-5.
  const m = (mask << 1) | ((mask >> 12) & 1);
  for (let hi = 13; hi >= 4; hi--) {
    if (((m >> (hi - 4)) & 0b11111) === 0b11111) return hi - 1;
  }
  return -1;
}

function topBits(mask: number, n: number): number[] {
  const out: number[] = [];
  for (let r = 12; r >= 0 && out.length < n; r--) if (mask & (1 << r)) out.push(r);
  return out;
}

function pack(cat: number, ks: number[]): number {
  let s = cat;
  for (let i = 0; i < 5; i++) s = (s << 4) | (ks[i] ?? 0);
  return s;
}

export function evaluate(cards: readonly Card[]): number {
  rankCounts.fill(0);
  suitCounts.fill(0);
  suitMasks.fill(0);
  let rankMask = 0;
  for (let i = 0; i < cards.length; i++) {
    const r = rankOf(cards[i]);
    const s = suitOf(cards[i]);
    rankCounts[r]++;
    suitCounts[s]++;
    suitMasks[s] |= 1 << r;
    rankMask |= 1 << r;
  }

  // Couleur / quinte flush
  for (let s = 0; s < 4; s++) {
    if (suitCounts[s] >= 5) {
      const sf = straightHigh(suitMasks[s]);
      if (sf >= 0) return pack(Category.StraightFlush, [sf]);
      // Avec 7 cartes au plus, 5 cartes d'une couleur laissent au plus 2 autres cartes :
      // un full ou un carré demanderaient 3 cartes hors couleur, donc la couleur est la meilleure main.
      return pack(Category.Flush, topBits(suitMasks[s], 5));
    }
  }

  const better = quadsOrFull();
  if (better >= 0) return better;

  const st = straightHigh(rankMask);
  if (st >= 0) return pack(Category.Straight, [st]);

  let trips = -1;
  const pairs: number[] = [];
  for (let r = 12; r >= 0; r--) {
    if (rankCounts[r] === 3 && trips < 0) trips = r;
    else if (rankCounts[r] >= 2) pairs.push(r);
  }
  if (trips >= 0) {
    const kick = topBits(rankMask & ~(1 << trips), 2);
    return pack(Category.Trips, [trips, ...kick]);
  }
  if (pairs.length >= 2) {
    const kick = topBits(rankMask & ~(1 << pairs[0]) & ~(1 << pairs[1]), 1);
    return pack(Category.TwoPair, [pairs[0], pairs[1], ...kick]);
  }
  if (pairs.length === 1) {
    const kick = topBits(rankMask & ~(1 << pairs[0]), 3);
    return pack(Category.Pair, [pairs[0], ...kick]);
  }
  return pack(Category.HighCard, topBits(rankMask, 5));
}

/** Carré ou full à partir des compteurs courants, sinon -1. */
function quadsOrFull(): number {
  let trips = -1;
  let pair = -1;
  for (let r = 12; r >= 0; r--) {
    const n = rankCounts[r];
    if (n === 4) {
      let kick = -1;
      for (let k = 12; k >= 0; k--) if (k !== r && rankCounts[k] > 0) { kick = k; break; }
      return pack(Category.Quads, [r, Math.max(kick, 0)]);
    }
    if (n === 3) {
      if (trips < 0) trips = r;
      else if (pair < 0) pair = r;
    } else if (n === 2 && pair < 0) pair = r;
  }
  if (trips >= 0 && pair >= 0) return pack(Category.FullHouse, [trips, pair]);
  return -1;
}

export const categoryOf = (score: number): Category => (score >> 20) as Category;

export function describeScore(score: number): string {
  return CATEGORY_NAMES_FR[categoryOf(score)];
}

const PLURAL_FR = ['deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'valets', 'dames', 'rois', 'as'];
const SINGULAR_FR = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'valet', 'dame', 'roi', 'as'];
/** « de » élidé devant « as » : « paire d'as ». */
const of = (r: number) => (r === 12 ? `d’${PLURAL_FR[r]}` : `de ${PLURAL_FR[r]}`);

/** Description lisible d'un score : "Paire de rois", "Couleur hauteur as", "Full aux dames par les 5"... */
export function describeHand(score: number): string {
  const k = (i: number) => (score >> (16 - 4 * i)) & 0xf;
  switch (categoryOf(score)) {
    case Category.HighCard:
      return `Hauteur ${SINGULAR_FR[k(0)]}`;
    case Category.Pair:
      return `Paire ${of(k(0))}`;
    case Category.TwoPair:
      return `Double paire ${PLURAL_FR[k(0)]} et ${PLURAL_FR[k(1)]}`;
    case Category.Trips:
      return `Brelan ${of(k(0))}`;
    case Category.Straight:
      return `Quinte hauteur ${SINGULAR_FR[k(0)]}`;
    case Category.Flush:
      return `Couleur hauteur ${SINGULAR_FR[k(0)]}`;
    case Category.FullHouse:
      return `Full aux ${PLURAL_FR[k(0)]} par les ${PLURAL_FR[k(1)]}`;
    case Category.Quads:
      return `Carré ${of(k(0))}`;
    case Category.StraightFlush:
      return k(0) === 12 ? 'Quinte flush royale' : `Quinte flush hauteur ${SINGULAR_FR[k(0)]}`;
  }
}

const ARTICLES_FR = {
  un: ['une', 'une', 'une', 'un', 'une', 'une', 'un', 'un', 'une'],
  son: ['sa', 'sa', 'sa', 'son', 'sa', 'sa', 'son', 'son', 'sa'],
};

/** describeHand précédé d'un article : « une paire d’as » (un), « son brelan de dix » (son). */
export function describeHandWith(score: number, article: keyof typeof ARTICLES_FR): string {
  const d = describeHand(score);
  return `${ARTICLES_FR[article][categoryOf(score)]} ${d.charAt(0).toLowerCase()}${d.slice(1)}`;
}
