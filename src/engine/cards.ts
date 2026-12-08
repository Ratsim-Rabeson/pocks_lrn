/**
 * Cartes : représentation compacte en entier 0..51.
 * rang = c >> 2 (0 = deux ... 12 = as), couleur = c & 3 (0 = pique, 1 = cœur, 2 = carreau, 3 = trèfle).
 */
export type Card = number;

export const RANK_CHARS = '23456789TJQKA';
export const SUIT_CHARS = 'shdc';
export const SUIT_SYMBOLS = ['♠', '♥', '♦', '♣'];
export const RANK_NAMES_FR = ['deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'valet', 'dame', 'roi', 'as'];

export const rankOf = (c: Card): number => c >> 2;
export const suitOf = (c: Card): number => c & 3;
export const makeCard = (rank: number, suit: number): Card => (rank << 2) | suit;

export function parseCard(s: string): Card {
  if (s.length !== 2) throw new Error(`Carte invalide : ${s}`);
  const r = RANK_CHARS.indexOf(s[0].toUpperCase());
  const su = SUIT_CHARS.indexOf(s[1].toLowerCase());
  if (r < 0 || su < 0) throw new Error(`Carte invalide : ${s}`);
  return makeCard(r, su);
}

/** "AsKd" ou "As Kd" -> [As, Kd] */
export function parseCards(s: string): Card[] {
  const clean = s.replace(/[\s,]+/g, '');
  if (clean.length % 2 !== 0) throw new Error(`Cartes invalides : ${s}`);
  const out: Card[] = [];
  for (let i = 0; i < clean.length; i += 2) out.push(parseCard(clean.slice(i, i + 2)));
  return out;
}

export const cardToString = (c: Card): string => RANK_CHARS[rankOf(c)] + SUIT_CHARS[suitOf(c)];
export const cardsToString = (cs: readonly Card[]): string => cs.map(cardToString).join(' ');
export const cardLabel = (c: Card): string => RANK_CHARS[rankOf(c)].replace('T', '10') + SUIT_SYMBOLS[suitOf(c)];

export function fullDeck(): Card[] {
  return Array.from({ length: 52 }, (_, i) => i);
}

export function deckWithout(dead: readonly Card[]): Card[] {
  const used = new Set(dead);
  return fullDeck().filter((c) => !used.has(c));
}

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export type Rng = () => number;

export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const defaultRng: Rng = Math.random;

export function randInt(rng: Rng, n: number): number {
  return Math.floor(rng() * n);
}

export function pick<T>(rng: Rng, arr: readonly T[]): T {
  return arr[randInt(rng, arr.length)];
}

export function shuffle<T>(arr: T[], rng: Rng = defaultRng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Tire n cartes au hasard parmi celles qui ne sont pas mortes. */
export function drawRandom(n: number, dead: readonly Card[], rng: Rng = defaultRng): Card[] {
  const deck = deckWithout(dead);
  const out: Card[] = [];
  for (let i = 0; i < n; i++) {
    const j = i + randInt(rng, deck.length - i);
    [deck[i], deck[j]] = [deck[j], deck[i]];
    out.push(deck[i]);
  }
  return out;
}
