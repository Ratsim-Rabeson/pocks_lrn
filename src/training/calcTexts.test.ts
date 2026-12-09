import { describe, expect, it } from 'vitest';
import { calc } from './explain';
import {
  howEV,
  howEquityCoach,
  howEquityExact,
  howEquitySimulated,
  howEquityVsRange,
  howHit,
  howOdds,
  howRangePercent,
  howRequired,
  howRule24,
  howShareAhead,
} from './calcTexts';

describe('textes des tooltips de calcul', () => {
  it('toucher un out : détail de la probabilité exacte', () => {
    const two = howHit(9, 3, false, 2);
    expect(two).toContain('52 − 2 (tes cartes) − 3 (board) = 47');
    expect(two).toContain('38/47 × 37/46 = 65.0 %');
    expect(two).toContain('100 − 65.0 = 35.0 %');
    const one = howHit(8, 4, true, 1);
    expect(one).toContain('− 2 (les siennes)');
    expect(one).toContain('8 / 44 = 18.2 %');
  });

  it('règle du 2 et du 4', () => {
    expect(howRule24(9, 2)).toContain('9 outs × 4 = 36 %');
    expect(howRule24(12, 2, true)).toContain('12 × 4 − (12 − 8) = 44 %');
    expect(howRule24(5, 1)).toContain('5 outs × 2 = 10 %');
  });

  it('pot odds, cote et EV', () => {
    expect(howRequired(40, 180)).toContain('40 / 180 = 22.2 %');
    expect(howOdds(40, 180)).toContain('(180 − 40) / 40 = 3.5 contre 1');
    expect(howEV(0.4, 300, 100)).toContain('40.0 % × 300 − 100 = +20.0');
    expect(howEV(0.2, 300, 100)).toContain('= -40.0');
  });

  it('équités', () => {
    expect(howEquityExact(3, 9)).toContain('52 − 2 (tes cartes) − 2 (les siennes) − 3 (board) = 45');
    expect(howEquityExact(3, 9)).toContain('45 × 44 / 2 = 990 combinaisons turn + river');
    const turn = howEquityExact(4, 9);
    expect(turn).toContain('− 4 (board) = 44. Ce sont les 44 rivers possibles');
    expect(turn).toContain('les 35 autres rivers le laissent devant : 9 / 44 = 20.5 %');
    expect(howEquityExact(4, 6, 2)).toContain('(6 + 2 × ½) / 44 = 15.9 %');
    expect(howEquityExact(4, 6, 1)).toContain('1 river donne l’égalité');
    expect(howEquitySimulated(0.5, 20000)).toContain('= 48, dont 5 vont sortir : 1 712 304 boards possibles');
    expect(howEquitySimulated(0.5, 20000)).toContain('20 000 de ces boards');
    expect(howEquitySimulated(0.5, 20000)).toContain('± 0.7 point');
    expect(howEquityVsRange(42, 4)).toContain('42 combos, toutes les rivers');
    expect(howEquityCoach(0.5, 2000, 'AKo', 2, [])).toContain('contre 2 mains aléatoires');
    expect(howEquityCoach(0.5, 2000, 'AKo', 1, [{ name: 'Alex', percent: 0.18 }])).toContain('Alex ≈ 18 % des mains');
  });

  it('ranges', () => {
    expect(howRangePercent(200)).toContain('200 combinaisons dans la range / 1326 mains de départ possibles = 15.1 %');
    expect(howShareAhead(12, 40)).toContain('12 / 40 = 30.0 %');
  });

  it('tous les textes passent dans calc()', () => {
    const texts = [
      howHit(9, 3, false, 2),
      howRule24(12, 2, true),
      howRequired(40, 180),
      howOdds(40, 180),
      howEV(0.4, 300, 100),
      howEquityExact(3, 9),
      howEquityExact(4, 6, 2),
      howEquitySimulated(0.5, 20000),
      howEquityVsRange(42, 5),
      howEquityCoach(0.5, 2000, 'AKo', 1, [{ name: 'Alex', percent: 0.18 }]),
      howRangePercent(200),
      howShareAhead(12, 40),
    ];
    for (const t of texts) expect(() => calc('x', t)).not.toThrow();
  });
});
