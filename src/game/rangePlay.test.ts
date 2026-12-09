import { describe, expect, it } from 'vitest';
import { parseCards, seededRng } from '../engine/cards';
import { decide, type BotLevel } from './bots';
import { adviseFor, mistakeQuestion } from './coach';
import { Table } from './table';

const cfg = { smallBlind: 5, bigBlind: 10, ante: 0 };

/** UTG ouvre, la GB (bot testé, 7c6c) paie puis check-call flop et turn ; UTG mise pot à la river. */
function tripleBarrel(): Table {
  const t = new Table(
    Array.from({ length: 6 }, (_, i) => ({ name: `J${i}`, stack: 2000, isHuman: false })),
    cfg,
    seededRng(11),
  );
  t.startHand({ holes: { 2: parseCards('7c6c'), 3: parseCards('AsKd') }, board: parseCards('Ks7d2c9h4s') });
  t.act({ type: 'raise', amount: 25 }); // UTG
  for (let i = 0; i < 4; i++) t.act({ type: 'fold' }); // HJ, CO, BTN, PB
  t.act({ type: 'call' }); // GB
  t.act({ type: 'check' }); // flop
  t.act({ type: 'bet', amount: 40 });
  t.act({ type: 'call' });
  t.act({ type: 'check' }); // turn
  t.act({ type: 'bet', amount: 100 });
  t.act({ type: 'call' });
  t.act({ type: 'check' }); // river
  t.act({ type: 'bet', amount: 280 });
  expect(t.toAct).toBe(2);
  return t;
}

const decisions = (level: BotLevel) =>
  Array.from({ length: 10 }, (_, k) => decide(tripleBarrel(), 2, { style: 'tag', level }, seededRng(100 + k)).type);

describe('bots et ranges', () => {
  it('niveau 3 : jette une paire moyenne face à trois barrels d’un ouvreur UTG', () => {
    expect(decisions(3).filter((d) => d === 'fold').length).toBeGreaterThanOrEqual(9);
  });

  it('niveau 1 : paie encore (il joue contre des mains aléatoires)', () => {
    expect(decisions(1).filter((d) => d === 'call').length).toBeGreaterThanOrEqual(6);
  });
});

describe('coach et ranges', () => {
  it('après le flop, calcule l’équité contre la range estimée et conseille de jeter', () => {
    const t = tripleBarrel();
    const advice = adviseFor(t, 2);
    expect(advice.basis).toBe('ranges');
    expect(advice.equity).toBeLessThan(advice.required);
    expect(advice.verdict).toMatch(/^Fold conseillé/);
    const q = mistakeQuestion(t, 2, advice, 'call');
    expect(q?.answer).toBe('fold');
    expect(q?.explanation).toMatch(/contre sa range estimée/);
  });

  it('préflop, garde l’équité contre des mains aléatoires', () => {
    const t = new Table(
      Array.from({ length: 3 }, (_, i) => ({ name: `J${i}`, stack: 1000, isHuman: false })),
      cfg,
      seededRng(3),
    );
    t.startHand();
    expect(adviseFor(t, t.toAct).basis).toBe('random');
  });
});
