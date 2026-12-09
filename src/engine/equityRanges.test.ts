import { describe, expect, it } from 'vitest';
import { parseCards, seededRng } from './cards';
import { equityExact, equityVsRanges } from './equity';
import { parseRange } from './hands';
import { equityVsRange, rangeCombos } from './rangeRead';

const uniform = (combos: number[][]) => ({ combos, weights: combos.map(() => 1) });

describe('équité contre des ranges pondérées', () => {
  it('rejoint le calcul exact contre une range uniforme au turn', () => {
    const hero = parseCards('AhQh');
    const board = parseCards('Qd8c4h2s');
    const combos = rangeCombos(parseRange('88+, AQs+, AKo, KQs, QJs'), [...hero, ...board]);
    const exact = equityVsRange(hero, board, combos);
    const mc = equityVsRanges(hero, board, [uniform(combos)], 6000, seededRng(1));
    expect(Math.abs(mc - exact)).toBeLessThan(0.03);
  });

  it('ignore les combos de poids nul', () => {
    const hero = parseCards('AhAd');
    const board = parseCards('Ks7c2d9h3s');
    const range = { combos: [parseCards('KcKd'), parseCards('QcQd')], weights: [1, 0] };
    expect(equityVsRanges(hero, board, [range], 500, seededRng(2))).toBe(0);
  });

  it('gère plusieurs adversaires (multiway)', () => {
    const hero = parseCards('AhKh');
    const v1 = parseCards('QsQc');
    const v2 = parseCards('7d6d');
    const board = parseCards('Kd8d2c');
    const exact = equityExact([hero, v1, v2], board).equity[0];
    const mc = equityVsRanges(hero, board, [uniform([v1]), uniform([v2])], 8000, seededRng(3));
    expect(Math.abs(mc - exact)).toBeLessThan(0.02);
  });

  it('écarte les combos qui contiennent une carte de hero ou du board', () => {
    const hero = parseCards('AhKh');
    const board = parseCards('Kd8d2c');
    // KhKs est impossible (Kh chez hero) : il ne reste que 22.
    const range = uniform([parseCards('KhKs'), parseCards('2s2h')]);
    const exact = equityExact([hero, parseCards('2s2h')], board).equity[0];
    const mc = equityVsRanges(hero, board, [range], 6000, seededRng(4));
    expect(Math.abs(mc - exact)).toBeLessThan(0.02);
  });
});
