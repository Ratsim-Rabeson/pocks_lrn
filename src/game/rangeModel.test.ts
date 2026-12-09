import { describe, expect, it } from 'vitest';
import { parseCards, seededRng } from '../engine/cards';
import type { WeightedRange } from '../engine/equity';
import { classOf } from '../engine/hands';
import { estimateRange, handBucket } from './rangeModel';
import { Table } from './table';

const cfg = { smallBlind: 5, bigBlind: 10, ante: 0 };
const table = (n: number, board?: string) => {
  const t = new Table(
    Array.from({ length: n }, (_, i) => ({ name: `J${i}`, stack: 1000, isHuman: false })),
    cfg,
    seededRng(7),
  );
  t.startHand(board ? { board: parseCards(board) } : {});
  return t;
};

/** Poids moyen des combos d'une classe (0..1), hors combos qui touchent le board. */
const classWeight = (r: WeightedRange, hc: string, board: readonly number[] = []) => {
  let sum = 0;
  let n = 0;
  r.combos.forEach((c, i) => {
    if (classOf(c[0], c[1]) === hc && !c.some((x) => board.includes(x))) {
      sum += r.weights[i];
      n++;
    }
  });
  return n ? sum / n : 0;
};
const size = (r: WeightedRange) => r.weights.reduce((a, b) => a + b, 0);
/** Part (pondérée) des combos « forts » sur ce board. */
const strongShare = (r: WeightedRange, board: string) => {
  const b = parseCards(board);
  let strong = 0;
  let all = 0;
  r.combos.forEach((c, i) => {
    if (c.some((x) => b.includes(x))) return;
    all += r.weights[i];
    if (handBucket(c, b) === 'strong') strong += r.weights[i];
  });
  return strong / all;
};

describe('catégories de main sur un board', () => {
  const board = parseCards('Ks7d2c');
  it('classe brelan, paire moyenne, tirage et air', () => {
    expect(handBucket(parseCards('7h7c'), board)).toBe('strong');
    expect(handBucket(parseCards('7c6c'), board)).toBe('medium');
    expect(handBucket(parseCards('QdJd'), parseCards('Kd7d2c'))).toBe('draw');
    expect(handBucket(parseCards('9h8h'), board)).toBe('weak');
  });
});

describe('range préflop selon la ligne jouée', () => {
  it("une ouverture UTG garde AA et exclut 72o", () => {
    const t = table(6); // bouton 0, PB 1, GB 2, UTG 3
    t.act({ type: 'raise', amount: 25 });
    const r = estimateRange(t, 3);
    expect(classWeight(r, 'AA')).toBe(1);
    expect(classWeight(r, '72o')).toBe(0);
  });

  it('un 3-bet est plus serré qu’un call de l’ouverture', () => {
    const t = table(6);
    t.act({ type: 'raise', amount: 25 }); // UTG ouvre
    t.act({ type: 'call' }); // HJ paie
    t.act({ type: 'raise', amount: 90 }); // CO 3-bet (squeeze)
    const flat = estimateRange(t, 4);
    const threeBet = estimateRange(t, 5);
    expect(size(threeBet)).toBeLessThan(size(flat) / 2);
    expect(classWeight(threeBet, 'AA')).toBe(1);
    // Le call d'ouverture est plafonné : AA y pèse peu (il aurait relancé).
    expect(classWeight(flat, 'AA')).toBeLessThan(0.5);
  });

  it('la grosse blinde qui checke son option garde toutes les mains', () => {
    const t = table(3); // bouton 0, PB 1, GB 2
    t.act({ type: 'call' }); // bouton limp
    t.act({ type: 'call' }); // PB complète
    t.act({ type: 'check' }); // GB
    expect(classWeight(estimateRange(t, 2), '72o', t.board)).toBe(1);
    expect(classWeight(estimateRange(t, 0), '72o', t.board)).toBe(0);
  });
});

describe('rétrécissement postflop', () => {
  const board = 'Ks7d2c9h4s';
  const flop = 'Ks7d2c';
  const play = () => {
    const t = table(6, board);
    t.act({ type: 'raise', amount: 25 }); // UTG ouvre
    for (let i = 0; i < 4; i++) t.act({ type: 'fold' }); // HJ, CO, BTN, PB
    t.act({ type: 'call' }); // GB défend
    expect(t.street).toBe('flop');
    t.act({ type: 'check' }); // GB
    t.act({ type: 'bet', amount: 30 }); // UTG c-bet
    return t;
  };

  it('une mise augmente la part de mains fortes, un check la réduit', () => {
    const t = play();
    const before = strongShare(estimateRange(t, 3, { postflop: false }), flop);
    const afterBet = strongShare(estimateRange(t, 3), flop);
    expect(afterBet).toBeGreaterThan(before * 1.5);
    const bbBefore = strongShare(estimateRange(t, 2, { postflop: false }), flop);
    const bbAfterCheck = strongShare(estimateRange(t, 2), flop);
    expect(bbAfterCheck).toBeLessThan(bbBefore);
  });

  it('donne un poids nul aux combos qui touchent le board', () => {
    const t = play();
    const r = estimateRange(t, 3);
    const ks = parseCards('Ks')[0];
    r.combos.forEach((c, i) => {
      if (c.includes(ks)) expect(r.weights[i]).toBe(0);
    });
  });
});
