import { describe, expect, it } from 'vitest';
import { parseCard, seededRng } from '../engine/cards';
import { VillainAction, narrow, rangeCombos, tierBreakdown } from '../engine/rangeRead';
import { PREMIUM, SCENARIO_BY_ID } from '../content/rangeScenarios';
import { DRILLS, DRILL_BY_ID } from './drills';
import { decide } from './drills/ranges';
import { LEVELS } from './types';
import { dueItems, loadQueue, recordOutcome } from './srs';
import { parseCalcs, stripCalcs } from './explain';

describe('exercices', () => {
  for (const drill of DRILLS) {
    for (const level of LEVELS) {
      it(`${drill.id} / ${level} génère des questions valides`, () => {
        const rng = seededRng(42);
        for (let i = 0; i < 15; i++) {
          const q = drill.generate(level, rng);
          expect(q.drillId).toBe(drill.id);
          expect(q.options.length).toBeGreaterThanOrEqual(2);
          const values = q.options.map((o) => o.value);
          expect(new Set(values).size).toBe(values.length);
          expect(values).toContain(q.answer);
          expect(q.explanation.length).toBeGreaterThan(10);
          // la question doit être sérialisable pour la révision
          expect(JSON.parse(JSON.stringify(q))).toEqual(q);
        }
      });
    }
  }
});

describe('valeurs annotées des corrections', () => {
  // Exercices chiffrés : leur correction doit expliquer au moins un calcul en tooltip.
  const annotated = (id: string, level: string) =>
    ['outs', 'rule24', 'potodds', 'callfold', 'pfequity', 'ev', 'openrange', 'rangenarrow', 'rangedecision', 'mratio'].includes(id) ||
    (['combos', 'rangepreflop'].includes(id) && level !== 'debutant');

  for (const drill of DRILLS) {
    for (const level of LEVELS) {
      it(`${drill.id} / ${level} : balisage valide`, () => {
        const rng = seededRng(7);
        for (let i = 0; i < 10; i++) {
          const q = drill.generate(level, rng);
          const plain = stripCalcs(q.explanation);
          expect(plain).not.toMatch(/\{\{|\}\}|\|/);
          const values = parseCalcs(q.explanation).filter((s) => 'value' in s);
          if (annotated(drill.id, level)) expect(values.length).toBeGreaterThan(0);
        }
      });
    }
  }
});

describe('corrections des exercices d’équité', () => {
  it('call ou fold au turn : outs détaillés et équité = outs / 44', () => {
    const rng = seededRng(5);
    for (let i = 0; i < 10; i++) {
      const plain = stripCalcs(DRILL_BY_ID.callfold.generate('debutant', rng).explanation);
      expect(plain).toMatch(/^Il mène avec (sa|son) .+\. Tes \d+ outs : \d+ pour /);
      expect(plain).toMatch(/Sur les 44 rivers possibles, équité (\d+|\(\d+ \+ \d+ × ½\)) \/ 44 = \d+\.\d %/);
      const values = parseCalcs(DRILL_BY_ID.callfold.generate('debutant', seededRng(i)).explanation).filter((s) => 'value' in s);
      expect(values.some((v) => 'how' in v && v.how.includes('= 44. Ce sont les 44 rivers possibles'))).toBe(true);
    }
  });

  it('call ou fold au flop : règle du 4 et équité exacte', () => {
    const plain = stripCalcs(DRILL_BY_ID.callfold.generate('avance', seededRng(3)).explanation);
    expect(plain).toMatch(/Tes \d+ outs à la prochaine carte : .+ Règle du 4 : environ \d+ %, équité exacte \d+\.\d %/);
  });

  it('compter les outs : cartes groupées par main obtenue', () => {
    const plain = stripCalcs(DRILL_BY_ID.outs.generate('debutant', seededRng(9)).explanation);
    expect(plain).toMatch(/^\d+ outs, les cartes qui te font passer devant (sa|son) .+ : \d+ pour (la|une|un) /);
  });
});

describe('répétition espacée', () => {
  it('fait monter puis sortir une question', () => {
    const q = DRILLS[1].generate('debutant', seededRng(3));
    const t0 = 1_000_000;
    recordOutcome(q, 'wrong', t0);
    expect(dueItems(undefined, t0).length).toBe(1);
    recordOutcome(q, 'correct', t0);
    expect(dueItems(undefined, t0).length).toBe(0);
    expect(dueItems(undefined, t0 + 2 * 86400000).length).toBe(1);
    for (let i = 0; i < 10; i++) recordOutcome(q, 'correct', t0);
    expect(loadQueue().length).toBe(0);
  });
});

describe('lecture de range', () => {
  const ids = ['rangepreflop', 'rangenarrow', 'rangedecision'];

  it('les trois exercices sont enregistrés', () => {
    for (const id of ids) expect(DRILL_BY_ID[id]).toBeDefined();
  });

  it('décide jeter / payer / relancer selon équité et prix', () => {
    expect(decide(0.2, 0.25, true)).toBe('fold');
    expect(decide(0.4, 0.25, true)).toBe('call');
    expect(decide(0.7, 0.25, true)).toBe('raise');
    expect(decide(0.7, 0.25, false)).toBe('call');
    // il faut au moins le prix demandé pour relancer
    expect(decide(0.66, 0.7, true)).toBe('fold');
  });

  it('débutant préflop : une seule des mains proposées est dans sa range', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 30; i++) {
      const q = DRILL_BY_ID.rangepreflop.generate('debutant', rng);
      const sc = SCENARIO_BY_ID[q.key.split(':')[1]];
      const inRange = q.options.filter((o) => sc.range.has(o.value));
      expect(inRange.map((o) => o.value)).toEqual([q.answer]);
    }
  });

  it('avancé préflop : la réponse tient compte des cartes de hero', () => {
    const rng = seededRng(11);
    for (let i = 0; i < 30; i++) {
      const q = DRILL_BY_ID.rangepreflop.generate('avance', rng);
      const sc = SCENARIO_BY_ID[q.key.split(':')[1]];
      const hero = q.visual!.hero!.map(parseCard);
      const value = [...PREMIUM].filter((hc) => sc.range.has(hc));
      expect(q.answer).toBe(String(rangeCombos(value, hero).length));
    }
  });

  it('débutant rétrécir : la réponse est la catégorie la plus fournie', () => {
    const rng = seededRng(5);
    for (let i = 0; i < 20; i++) {
      const q = DRILL_BY_ID.rangenarrow.generate('debutant', rng);
      const [, scId, action] = q.key.split(':');
      const board = q.visual!.board!.map(parseCard);
      const kept = narrow(rangeCombos(SCENARIO_BY_ID[scId].range, board), board, action as VillainAction);
      const b = tierBreakdown(kept, board);
      const best = (Object.keys(b) as (keyof typeof b)[]).reduce((x, y) => (b[y] > b[x] ? y : x));
      expect(q.answer).toBe(best);
    }
  });

  it('les grilles de range ont des poids entre 0 et 1', () => {
    const rng = seededRng(9);
    for (const id of ids) {
      for (const level of LEVELS) {
        const q = DRILL_BY_ID[id].generate(level, rng);
        expect(q.visual?.ranges?.length).toBeGreaterThan(0);
        for (const r of q.visual!.ranges!) {
          const w = Object.values(r.weights);
          // Un poids de 0 est permis (classe absente), mais la grille doit montrer au moins une main.
          expect(w.some((x) => x > 0)).toBe(true);
          for (const x of w) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });
});
