import { describe, expect, it } from 'vitest';
import { drawRandom, parseCards, seededRng } from './cards';
import { Category, categoryOf, evaluate } from './evaluator';
import { equity, equityExact, equityVsRandom } from './equity';
import { hitProbability, improvementOuts, mRatio, outsAgainst, outsBreakdown, requiredEquity, rule24, tiesAgainst } from './odds';
import { ALL_CLASSES, HAND_PERCENTILE, chenScore, classOf, combosOf, parseRange, rangePercent } from './hands';
import { RFI_6MAX, sklanskyGroup } from '../content/ranges';

const ev = (s: string) => evaluate(parseCards(s));
const cat = (s: string) => categoryOf(ev(s));

describe('évaluateur', () => {
  it('reconnaît chaque catégorie', () => {
    expect(cat('AsKd9c7h2s')).toBe(Category.HighCard);
    expect(cat('AsAd9c7h2s')).toBe(Category.Pair);
    expect(cat('AsAd9c9h2s')).toBe(Category.TwoPair);
    expect(cat('AsAdAc9h2s')).toBe(Category.Trips);
    expect(cat('As2d3c4h5s')).toBe(Category.Straight);
    expect(cat('Ts9d8c7h6s')).toBe(Category.Straight);
    expect(cat('As9s7s4s2s')).toBe(Category.Flush);
    expect(cat('AsAdAc9h9s')).toBe(Category.FullHouse);
    expect(cat('AsAdAcAh9s')).toBe(Category.Quads);
    expect(cat('5s4s3s2sAs')).toBe(Category.StraightFlush);
  });

  it('choisit la meilleure main sur 7 cartes', () => {
    expect(cat('AhKh QhJhTh 2c3d')).toBe(Category.StraightFlush);
    expect(cat('9h9d 9c4s4d4h2c')).toBe(Category.FullHouse);
    expect(cat('Ah2h 3h4h5d9hKc')).toBe(Category.Flush);
    expect(cat('AsKs QdJcTh9h8h')).toBe(Category.Straight);
  });

  it('départage avec les kickers', () => {
    expect(ev('AsAdKc7h2s')).toBeGreaterThan(ev('AhAcQc7d2d'));
    expect(ev('6s5d4c3h2s')).toBeGreaterThan(ev('As2d3c4h5s')); // la roue est la plus petite quinte
    expect(ev('KsKdKcQhQs')).toBeGreaterThan(ev('QdQcQhAsAd'));
    expect(ev('AsAd9c9h3s')).toBe(ev('AhAc9d9s3d'));
    // double paire : la cinquième carte compte
    expect(ev('AsAd9c9hKs')).toBeGreaterThan(ev('AhAc9d9sQd'));
    // trois paires : on garde les deux meilleures et le meilleur kicker
    expect(ev('AsAd9c9h5s5dKc')).toBe(ev('AsAd9c9hKc'));
  });
});

describe('équité', () => {
  it('AA contre KK préflop vaut environ 82 %', () => {
    const r = equity([parseCards('AsAh'), parseCards('KsKh')], [], 20000, seededRng(1));
    expect(r.equity[0]).toBeGreaterThan(0.79);
    expect(r.equity[0]).toBeLessThan(0.85);
  });

  it('calcule exactement au turn', () => {
    // Tirage couleur à pique contre une paire d'as : 9 outs sur 44 cartes
    const r = equityExact([parseCards('KsQs'), parseCards('AdAc')], parseCards('Js7s2h3d'));
    expect(r.equity[0]).toBeCloseTo(9 / 44, 5);
  });

  it('équité contre des mains aléatoires', () => {
    const e = equityVsRandom(parseCards('AsAh'), [], 1, 4000, seededRng(2));
    expect(e).toBeGreaterThan(0.82);
    expect(e).toBeLessThan(0.88);
  });
});

describe('outs et cotes', () => {
  it('compte 9 outs pour un tirage couleur propre', () => {
    const outs = outsAgainst(parseCards('KsQs'), parseCards('AdAc'), parseCards('Js7s2h'));
    // 9 piques restants ; K et Q ne suffisent pas contre AA
    expect(outs.length).toBe(9);
  });

  it('compte 8 outs pour un tirage quinte bilatéral', () => {
    const outs = outsAgainst(parseCards('9h8h'), parseCards('AdKc'), parseCards('7c6d2s'));
    // 4 dix + 4 cinq, plus les 9 et 8 (paires qui battent hauteur as) = 14 au total
    expect(outs.length).toBe(14);
  });

  it('détaille les outs par main obtenue', () => {
    const [hero, villain] = [parseCards('5h4h'), parseCards('KcQd')];
    const turn = parseCards('Kh9h2c7s');
    expect(outsBreakdown(hero, villain, turn, outsAgainst(hero, villain, turn))).toBe(
      '9 pour la couleur (13 ♥ − 4 déjà visibles) : A♥ Q♥ J♥ 10♥ 8♥ 7♥ 6♥ 3♥ 2♥',
    );
    const ace = parseCards('Ah5h');
    const flop = parseCards('Kh9h2c');
    expect(outsBreakdown(ace, villain, flop, outsAgainst(ace, villain, flop))).toBe(
      '9 pour la couleur (13 ♥ − 4 déjà visibles) : Q♥ J♥ 10♥ 8♥ 7♥ 6♥ 4♥ 3♥ 2♥ ; 3 pour une paire d’as : A♠ A♦ A♣',
    );
  });

  it('au turn, équité = (outs + égalités × ½) / 44', () => {
    // Double paire au board : un as, un roi ou un neuf partagent le pot, un valet fait gagner hero.
    const [hero, villain, board] = [parseCards('Jd3s'), parseCards('Qs2c'), parseCards('9s9dKcKh')];
    expect(outsAgainst(hero, villain, board).length).toBe(3);
    expect(tiesAgainst(hero, villain, board).length).toBe(8);
    expect(equityExact([hero, villain], board).equity[0]).toBeCloseTo((3 + 8 / 2) / 44, 10);

    const rng = seededRng(11);
    let checked = 0;
    while (checked < 40) {
      const cs = drawRandom(8, [], rng);
      const [h, v, b] = [cs.slice(0, 2), cs.slice(2, 4), cs.slice(4)];
      if (evaluate([...h, ...b]) >= evaluate([...v, ...b])) continue;
      const expected = (outsAgainst(h, v, b).length + tiesAgainst(h, v, b).length / 2) / 44;
      expect(equityExact([h, v], b).equity[0]).toBeCloseTo(expected, 10);
      checked++;
    }
  });

  it('applique la règle du 2 et du 4', () => {
    expect(rule24(9, 2)).toBe(36);
    expect(rule24(9, 1)).toBe(18);
    expect(rule24(15, 2, true)).toBe(53);
    expect(hitProbability(9, 47, 2)).toBeCloseTo(0.3497, 3);
    expect(hitProbability(8, 46, 1)).toBeCloseTo(8 / 46, 6);
  });

  it('calcule les pot odds et le ratio M', () => {
    expect(requiredEquity(100, 50)).toBeCloseTo(0.25);
    expect(requiredEquity(100, 100)).toBeCloseTo(1 / 3);
    expect(mRatio(3000, 50, 100, 90)).toBeCloseTo(12.5);
  });

  it("repère les outs d'amélioration", () => {
    const outs = improvementOuts(parseCards('AhKh'), parseCards('Qh7h2c'));
    expect(outs.length).toBe(9);
  });
});

describe('mains de départ', () => {
  it('a 169 classes et 1326 combinaisons', () => {
    expect(ALL_CLASSES.length).toBe(169);
    expect(new Set(ALL_CLASSES).size).toBe(169);
    expect(ALL_CLASSES.reduce((n, hc) => n + combosOf(hc).length, 0)).toBe(1326);
  });

  it('classe une main', () => {
    expect(classOf(parseCards('As')[0], parseCards('Ks')[0])).toBe('AKs');
    expect(classOf(parseCards('7d')[0], parseCards('Tc')[0])).toBe('T7o');
  });

  it('lit une range', () => {
    const r = parseRange('22+, A2s+, KTo+, T9s-76s');
    expect(r.has('22')).toBe(true);
    expect(r.has('AA')).toBe(true);
    expect(r.has('A5s')).toBe(true);
    expect(r.has('KJo')).toBe(true);
    expect(r.has('K9o')).toBe(false);
    expect(r.has('87s')).toBe(true);
    expect(r.size).toBe(13 + 12 + 3 + 4);
  });

  it('a des ranges d\'ouverture emboîtées et de taille réaliste', () => {
    const pct = (p: keyof typeof RFI_6MAX) => rangePercent(RFI_6MAX[p]);
    expect(pct('UTG')).toBeGreaterThan(0.12);
    expect(pct('UTG')).toBeLessThan(0.2);
    expect(pct('BTN')).toBeGreaterThan(0.38);
    expect(pct('BTN')).toBeLessThan(0.55);
    for (const hc of RFI_6MAX.UTG) expect(RFI_6MAX.BTN.has(hc)).toBe(true);
  });

  it('suit la formule de Chen et les groupes de Sklansky', () => {
    expect(chenScore('AA')).toBe(20);
    expect(chenScore('AKs')).toBe(12);
    expect(chenScore('72o')).toBe(-1);
    expect(chenScore('22')).toBe(5);
    expect(HAND_PERCENTILE['AA']).toBeLessThan(0.01);
    expect(sklanskyGroup('AKs')).toBe(1);
    expect(sklanskyGroup('A5s')).toBe(5);
    expect(sklanskyGroup('72o')).toBe(9);
  });
});
