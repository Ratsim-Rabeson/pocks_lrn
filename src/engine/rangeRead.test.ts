import { describe, expect, it } from 'vitest';
import { parseCards } from './cards';
import { equityExact } from './equity';
import { parseRange } from './hands';
import {
  classWeights,
  equityVsRange,
  isCleanBoard,
  narrow,
  rangeCombos,
  shareAhead,
  tierBreakdown,
  tierOf,
} from './rangeRead';

const c = parseCards;
const tier = (hand: string, board: string) => tierOf(c(hand), c(board));

describe('catégories de mains sur un board', () => {
  it('classe brelan et double paire en « fort »', () => {
    expect(tier('7s7c', 'Kh7d2c')).toBe('fort');
    expect(tier('Kc7c', 'Kh7d2c')).toBe('fort');
  });

  it('classe top paire et overpair en « toppaire »', () => {
    expect(tier('KsQs', 'Kh7d2c')).toBe('toppaire');
    expect(tier('AsAd', 'Kh7d2c')).toBe('toppaire');
  });

  it('classe paire moyenne et sous-paire en « paire »', () => {
    expect(tier('7h6h', 'Kh7d2c')).toBe('paire');
    expect(tier('5s5d', 'Kh7d2c')).toBe('paire');
  });

  it('classe tirage couleur et quinte bilatérale en « tirage »', () => {
    expect(tier('Ah4h', 'Kh7h2c')).toBe('tirage');
    expect(tier('9s8s', '7d6c2h')).toBe('tirage');
  });

  it('classe hauteur et quinte ventrale en « air »', () => {
    expect(tier('AdQc', 'Kh7d2c')).toBe('air');
    expect(tier('QsJs', 'Kh9d2c')).toBe('air');
  });

  it('ne voit plus de tirage à la river', () => {
    expect(tier('Ah5h', 'Kh7h2c4d9s')).toBe('air');
  });
});

describe('board « propre »', () => {
  it('accepte un board dépareillé', () => {
    expect(isCleanBoard(c('Kh7d2c'))).toBe(true);
    expect(isCleanBoard(c('Kh7d2c4s9h'))).toBe(true);
  });

  it('refuse paire, quatre cartes de même couleur et quinte sur le board', () => {
    expect(isCleanBoard(c('KhKd2c'))).toBe(false);
    expect(isCleanBoard(c('Kh7h2h4h'))).toBe(false);
    expect(isCleanBoard(c('9h8d7c6s5h'))).toBe(false);
  });
});

describe('combinaisons et retrait de cartes', () => {
  it('retire les combos bloqués par les cartes mortes', () => {
    expect(rangeCombos(['AA'], c('As')).length).toBe(3);
    // AK avec AK en main : 9 combos au lieu de 16
    expect(rangeCombos(['AKs', 'AKo'], c('AsKd')).length).toBe(9);
  });

  it('donne la part de chaque classe encore présente', () => {
    expect(classWeights(rangeCombos(['AKs'], c('As')))).toEqual({ AKs: 0.75 });
  });

  it('répartit chaque combo dans une seule catégorie', () => {
    const board = c('Kh7d2c');
    const combos = rangeCombos(parseRange('22+, A2s+, KTo+'), board);
    const b = tierBreakdown(combos, board);
    expect(Object.values(b).reduce((a, n) => a + n, 0)).toBe(combos.length);
  });
});

describe('rétrécir la range selon l’action', () => {
  const flop = c('Kh7h2c');
  const wide = rangeCombos(['AA', 'KQs', '77', '76s', '55', 'A4s', 'AQo', 'T9s'], flop);

  it('une mise forte ne garde ni paire faible ni air', () => {
    const kept = narrow(wide, flop, 'bet').map((h) => tierOf(h, flop));
    expect(kept.length).toBeGreaterThan(0);
    expect(kept).not.toContain('paire');
    expect(kept).not.toContain('air');
  });

  it('un check-call est plafonné : pas de main forte', () => {
    const kept = narrow(wide, flop, 'checkcall').map((h) => tierOf(h, flop));
    expect(kept.length).toBeGreaterThan(0);
    expect(kept).not.toContain('fort');
  });

  it('un check ne garde ni main forte ni top paire', () => {
    const kept = narrow(wide, flop, 'check').map((h) => tierOf(h, flop));
    expect(kept).not.toContain('fort');
    expect(kept).not.toContain('toppaire');
  });

  it('une mise à la river garde les tirages ratés comme bluffs', () => {
    const river = c('Kh7h2c4d9s');
    const combos = [c('AhQh'), c('AdQc'), c('KsQs'), c('7s6s')];
    expect(narrow(combos, river, 'bet')).toEqual([c('AhQh'), c('KsQs')]);
  });
});

describe('main de hero contre une range', () => {
  it('compte la part de la range devant hero', () => {
    const board = c('Kh7d2c');
    const combos = [c('7s7c'), c('AdQc'), c('KcJc'), c('AsKd')];
    expect(shareAhead(c('KsQd'), board, combos)).toBe(0.5);
  });

  it('donne la même équité que equityExact contre un seul combo', () => {
    const hero = c('AhKh');
    const board = c('Qh7h2c4d');
    const villain = c('QsJs');
    const expected = equityExact([hero, villain], board).equity[0];
    expect(equityVsRange(hero, board, [villain])).toBeCloseTo(expected, 10);
  });
});
