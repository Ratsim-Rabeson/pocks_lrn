import { describe, expect, it } from 'vitest';
import { parseCards, seededRng } from '../engine/cards';
import { adviseFor } from './coach';
import { buildHandValues } from './handValues';
import { Table } from './table';

const cfg = { smallBlind: 5, bigBlind: 10, ante: 0 };
const players = (n: number, stack = 2000) => Array.from({ length: n }, (_, i) => ({ name: `J${i}`, stack, isHuman: false }));

/** UTG (J3) ouvre, la GB (J2, 7c6c) paie ; flop Ks7d2c, J2 parle en premier. */
function flopCheckedTo(): Table {
  const t = new Table(players(6), cfg, seededRng(11));
  t.startHand({ holes: { 2: parseCards('7c6c'), 3: parseCards('AsKd') }, board: parseCards('Ks7d2c9h4s') });
  t.act({ type: 'raise', amount: 25 }); // UTG
  for (let i = 0; i < 4; i++) t.act({ type: 'fold' });
  t.act({ type: 'call' }); // GB
  expect(t.toAct).toBe(2);
  return t;
}

/** Même main jusqu'à la river : UTG mise flop, turn et river ; J2 doit payer 280. */
function riverFacingBet(): Table {
  const t = flopCheckedTo();
  t.act({ type: 'check' });
  t.act({ type: 'bet', amount: 40 });
  t.act({ type: 'call' });
  t.act({ type: 'check' });
  t.act({ type: 'bet', amount: 100 });
  t.act({ type: 'call' });
  t.act({ type: 'check' });
  t.act({ type: 'bet', amount: 280 });
  expect(t.toAct).toBe(2);
  return t;
}

const ids = (v: ReturnType<typeof buildHandValues>) => v.sections.map((s) => s.id);
const section = (v: ReturnType<typeof buildHandValues>, id: string) => v.sections.find((s) => s.id === id)!;

describe('chiffres de la main', () => {
  it('river, face à une mise : prix, EV, SPR et ligne adverse', () => {
    const t = riverFacingBet();
    const advice = adviseFor(t, 2);
    const v = buildHandValues(t, 2, advice);
    expect(v.street).toBe('river');
    expect(v.hole).toEqual(['7c', '6c']);
    expect(v.board).toHaveLength(5);
    expect(v.toCall).toBe(280);
    expect(ids(v)).toEqual(['hand', 'equity', 'price', 'ev', 'stack', 'verdict']);

    expect(section(v, 'hand').value).toBe('Paire de sept');

    const price = section(v, 'price');
    expect(price.value).toBe(`${Math.round(advice.required * 100)} %`);
    expect(price.lines.join(' ')).toContain(`280 / ${advice.pot + 280}`);
    expect(price.termId).toBe('potodds');

    expect(section(v, 'ev').lines.join(' ')).toContain(`× ${advice.pot + 280} − 280`);

    const equity = section(v, 'equity').lines.join('\n');
    expect(equity).toMatch(/J3 : .*\(préflop\).*\(river\).* ≈ \d+ % des mains/);

    const me = t.players[2].stack;
    const villain = t.players[3].stack;
    const eff = Math.min(me, villain);
    expect(section(v, 'stack').value).toBe(`SPR ${(eff / t.pot).toFixed(1)}`);
    expect(section(v, 'stack').lines.join(' ')).toContain(`Tapis effectif = le plus petit = ${eff}`);

    expect(section(v, 'verdict').value).toBe('Fold conseillé');
  });

  it('flop sans mise : outs, pas de prix ni d’EV', () => {
    const t = flopCheckedTo();
    const v = buildHandValues(t, 2, adviseFor(t, 2));
    expect(ids(v)).toEqual(['hand', 'equity', 'outs', 'stack', 'verdict']);
    expect(section(v, 'outs').termId).toBe('outs');
    expect(section(v, 'verdict').lines.join(' ')).toMatch(/Personne n’a misé/);
  });

  it('préflop : rang de la main, équité contre des mains aléatoires, tapis effectif', () => {
    const t = new Table(players(3, 1000), cfg, seededRng(3));
    t.startHand();
    const seat = t.toAct;
    const advice = adviseFor(t, seat);
    const v = buildHandValues(t, seat, advice);
    expect(ids(v)).toEqual(['hand', 'equity', 'price', 'ev', 'stack', 'verdict']);
    expect(section(v, 'hand').value).toBe(advice.handClass);
    expect(section(v, 'equity').lines.join(' ')).toMatch(/mains aléatoires/);
    expect(section(v, 'stack').termId).toBe('effectivestack');
    expect(section(v, 'stack').value).toMatch(/^\d+$/);
  });
});
