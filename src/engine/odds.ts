import { Card, SUIT_SYMBOLS, cardLabel, deckWithout, rankOf, suitOf } from './cards';
import { Category, categoryOf, describeHandWith, evaluate } from './evaluator';

export function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/** Probabilité exacte de toucher au moins un out en `cardsToCome` cartes. */
export function hitProbability(outs: number, unseen: number, cardsToCome: number): number {
  return 1 - choose(unseen - outs, cardsToCome) / choose(unseen, cardsToCome);
}

/**
 * Règle du 2 et du 4 : outs x 4 du flop à la river, outs x 2 pour une carte.
 * Version corrigée (au-delà de 8 outs sur deux cartes) : 4 x outs - (outs - 8).
 */
export function rule24(outs: number, cardsToCome: 1 | 2, corrected = false): number {
  if (cardsToCome === 1) return outs * 2;
  if (corrected && outs > 8) return outs * 4 - (outs - 8);
  return outs * 4;
}

/** Équité minimale pour payer une mise `bet` dans un pot `potBefore` (pot avant la mise adverse). */
export function requiredEquity(potBefore: number, bet: number): number {
  return bet / (potBefore + 2 * bet);
}

/** Cote du pot exprimée en "x contre 1". */
export function potOddsRatio(potBefore: number, bet: number): number {
  return (potBefore + bet) / bet;
}

/** Ratio M de Harrington. */
export function mRatio(stack: number, sb: number, bb: number, anteTotal = 0): number {
  return stack / (sb + bb + anteTotal);
}

export type MZone = 'verte' | 'jaune' | 'orange' | 'rouge' | 'morte';

export function mZone(m: number): MZone {
  if (m >= 20) return 'verte';
  if (m >= 10) return 'jaune';
  if (m >= 6) return 'orange';
  if (m >= 1) return 'rouge';
  return 'morte';
}

/** Gain moyen (EV) d'un call : équité x pot final - mise payée. */
export function callEV(equity: number, potBefore: number, bet: number): number {
  return equity * (potBefore + 2 * bet) - bet;
}

/**
 * Outs de hero contre une main adverse connue : cartes qui, à la prochaine carte,
 * font passer hero strictement devant.
 */
export function outsAgainst(hero: readonly Card[], villain: readonly Card[], board: readonly Card[]): Card[] {
  const unseen = deckWithout([...hero, ...villain, ...board]);
  return unseen.filter((c) => {
    const b = [...board, c];
    return evaluate([...hero, ...b]) > evaluate([...villain, ...b]);
  });
}

/** Cartes qui, à la prochaine carte, donnent une égalité exacte entre hero et l'adversaire. */
export function tiesAgainst(hero: readonly Card[], villain: readonly Card[], board: readonly Card[]): Card[] {
  const unseen = deckWithout([...hero, ...villain, ...board]);
  return unseen.filter((c) => {
    const b = [...board, c];
    return evaluate([...hero, ...b]) === evaluate([...villain, ...b]);
  });
}

/** Libellé d'un groupe d'outs quand on groupe par catégorie plutôt que par main exacte. */
const GROUP_LABEL_FR: Partial<Record<Category, string>> = {
  [Category.Straight]: 'la quinte',
  [Category.Flush]: 'la couleur',
  [Category.StraightFlush]: 'la quinte flush',
};

/**
 * Détail des outs, groupés par main obtenue :
 * « 9 pour la couleur (13 ♥ − 4 déjà visibles) : A♥ Q♥ … ; 3 pour une paire d'as : A♠ A♦ A♣ ».
 * Quintes et couleurs sont groupées par catégorie, les autres mains par main exacte.
 */
export function outsBreakdown(
  hero: readonly Card[],
  villain: readonly Card[],
  board: readonly Card[],
  outs: readonly Card[],
): string {
  const sorted = [...outs].sort((a, b) => rankOf(b) - rankOf(a) || a - b);
  const groups = new Map<string, { cat: Category; label: string; cards: Card[] }>();
  for (const c of sorted) {
    const score = evaluate([...hero, ...board, c]);
    const cat = categoryOf(score);
    const label = GROUP_LABEL_FR[cat] ?? describeHandWith(score, 'un');
    const g = groups.get(label) ?? { cat, label, cards: [] };
    g.cards.push(c);
    groups.set(label, g);
  }
  const visible = [...hero, ...villain, ...board];
  return [...groups.values()]
    .sort((a, b) => b.cat - a.cat)
    .map((g) => {
      let detail = '';
      const suit = suitOf(g.cards[0]);
      if (g.cat === Category.Flush && g.cards.every((c) => suitOf(c) === suit)) {
        const seen = visible.filter((c) => suitOf(c) === suit).length;
        if (13 - seen === g.cards.length) detail = ` (13 ${SUIT_SYMBOLS[suit]} − ${seen} déjà visibles)`;
      }
      return `${g.cards.length} pour ${g.label}${detail} : ${g.cards.map(cardLabel).join(' ')}`;
    })
    .join(' ; ');
}

/**
 * Outs "d'amélioration" sans connaître l'adversaire : cartes qui font progresser
 * la catégorie de main de hero au-delà de ce que le board offre à tout le monde.
 * Les outs de simple paire (overcards) ne comptent pas : c'est une estimation prudente.
 */
export function improvementOuts(hero: readonly Card[], board: readonly Card[]): Card[] {
  if (board.length < 3 || board.length > 4) return [];
  const current = categoryOf(evaluate([...hero, ...board]));
  const unseen = deckWithout([...hero, ...board]);
  return unseen.filter((c) => {
    const b = [...board, c];
    const cat = categoryOf(evaluate([...hero, ...b]));
    if (cat <= current || cat < Category.TwoPair) return false;
    // Le board seul ne doit pas offrir la même catégorie (sinon tout le monde l'a).
    const boardCat = b.length >= 5 ? categoryOf(evaluate(b)) : -1;
    return cat > boardCat;
  });
}

export function describeOuts(outs: readonly Card[]): string {
  const sorted = [...outs].sort((a, b) => rankOf(b) - rankOf(a) || a - b);
  return sorted.map(cardLabel).join(' ');
}
