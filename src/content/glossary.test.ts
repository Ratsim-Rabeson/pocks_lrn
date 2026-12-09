import { describe, expect, it } from 'vitest';
import { parseCards, seededRng } from '../engine/cards';
import { equity, equityExact } from '../engine/equity';
import { combosOf, parseRange, rangePercent } from '../engine/hands';
import { callEV, hitProbability, mRatio, mZone, outsAgainst, potOddsRatio, requiredEquity } from '../engine/odds';
import { GLOSSARY, TERM_BY_ID } from './glossary';

const f1 = (x: number) => x.toFixed(1);
const calcOf = (id: string) => {
  const t = TERM_BY_ID[id];
  expect(t?.calc, id).toBeDefined();
  return `${t.calc!.formula} ${t.calc!.example}`;
};

describe('lexique', () => {
  it('identifiants uniques, calculs complets', () => {
    expect(new Set(GLOSSARY.map((t) => t.id)).size).toBe(GLOSSARY.length);
    for (const t of GLOSSARY) {
      if (!t.calc) continue;
      expect(t.calc.formula.length, t.id).toBeGreaterThan(10);
      expect(t.calc.example.length, t.id).toBeGreaterThan(10);
    }
  });

  it('les mots chiffrés ont un calcul', () => {
    const ids = [
      'outs', 'rule24', 'oesd', 'gutshot', 'combodraw', 'backdoor', 'potodds', 'impliedodds', 'equity', 'foldequity',
      'ev', 'range', 'blocker', 'mdf', 'spr', 'vpip', 'pfr', 'mratio', 'effectivestack', 'icm', 'bankroll',
    ];
    for (const id of ids) calcOf(id);
  });
});

describe('les exemples chiffrés du lexique sont justes', () => {
  it('outs : tirage couleur à 9 outs', () => {
    expect(outsAgainst(parseCards('5h4h'), parseCards('KcQd'), parseCards('Kh9h2c')).length).toBe(9);
    expect(outsAgainst(parseCards('Ah5h'), parseCards('KcQd'), parseCards('Kh9h2c')).length).toBe(12);
    expect(calcOf('outs')).toContain('= 9 outs');
    expect(calcOf('outs')).toContain(': 12 outs');
  });

  it('règle du 2 et du 4', () => {
    const text = calcOf('rule24');
    expect(text).toContain(`exact : ${f1(100 * hitProbability(9, 47, 2))} %`);
    expect(text).toContain(`${f1((100 * 9) / 46)} %`);
  });

  it('tirages : bilatéral, ventral, combo, backdoor', () => {
    expect(calcOf('oesd')).toContain(`${f1(100 * hitProbability(8, 47, 2))} %`);
    expect(calcOf('gutshot')).toContain(`${f1(100 * hitProbability(4, 47, 2))} %`);
    const combo = outsAgainst(parseCards('JhTh'), parseCards('AsAc'), parseCards('9h8h2c'));
    expect(combo.length).toBe(15);
    expect(calcOf('combodraw')).toContain(`${f1(100 * hitProbability(15, 47, 2))} %`);
    expect(calcOf('backdoor')).toContain(`${f1(100 * (10 / 47) * (9 / 46))} %`);
  });

  it('pot odds, cotes implicites, EV, fold equity, MDF', () => {
    expect(requiredEquity(100, 50)).toBe(0.25);
    expect(potOddsRatio(100, 50)).toBe(3);
    expect(calcOf('potodds')).toContain('50 / 200 = 25 %');
    expect(calcOf('impliedodds')).toContain(`≈ ${Math.round(50 / (9 / 46) - 200)}`);
    expect(callEV(0.3, 100, 50)).toBeCloseTo(10);
    expect(calcOf('ev')).toContain('= +10');
    expect(calcOf('foldequity')).toContain('50 / 150 = 33 %');
    expect(0.4 * 100 - 0.6 * 50).toBe(10);
    expect(calcOf('mdf')).toContain('100 / 150 = 67 %');
  });

  it('équité : exacte au turn, simulée préflop', () => {
    const turn = equityExact([parseCards('5h4h'), parseCards('KcQd')], parseCards('Kh9h2c7s')).equity[0];
    expect(turn).toBeCloseTo(9 / 44);
    expect(calcOf('equity')).toContain(`9 / 44 = ${f1((100 * 9) / 44)} %`);
    const pre = equity([parseCards('AsKd'), parseCards('QhQc')], [], 20000, seededRng(1)).equity[0];
    expect(pre).toBeGreaterThan(0.41);
    expect(pre).toBeLessThan(0.46);
  });

  it('range et bloqueurs', () => {
    expect(rangePercent(parseRange('22+, AKs, AKo')) * 1326).toBe(94);
    expect(calcOf('range')).toContain(`94 / 1326 = ${f1((100 * 94) / 1326)} %`);
    const ace = parseCards('As');
    expect(combosOf('AA', ace).length).toBe(3);
    expect(combosOf('AKs', ace).length + combosOf('AKo', ace).length).toBe(12);
  });

  it('tournoi : M et ICM', () => {
    const m = mRatio(6000, 100, 200, 225);
    expect(calcOf('mratio')).toContain(`= ${f1(m)}`);
    expect(mZone(m)).toBe('jaune');
    expect(0.6 * 70 + 0.4 * 30).toBe(54);
    expect(calcOf('icm')).toContain('= 54 €');
  });
});
