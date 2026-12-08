import { describe, expect, it } from 'vitest';
import { seededRng } from '../engine/cards';
import { DRILLS } from './drills';
import { LEVELS } from './types';
import { dueItems, loadQueue, recordOutcome } from './srs';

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
