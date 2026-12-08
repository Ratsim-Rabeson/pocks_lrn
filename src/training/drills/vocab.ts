import { pick, shuffle } from '../../engine/cards';
import { CATEGORY_NAMES, GLOSSARY, Term } from '../../content/glossary';
import type { Drill, Level } from '../types';

const MAX_LEVEL: Record<Level, number> = { debutant: 1, intermediaire: 2, avance: 3 };

/** Cache le nom du terme dans sa définition pour ne pas donner la réponse. */
export function maskDefinition(t: Term): string {
  const words = `${t.term} ${t.aka ?? ''}`
    .replace(/[()]/g, ' ')
    .split(/[\s,/]+/)
    .filter((w) => w.length >= 3 && !['des', 'les', 'une', 'par'].includes(w.toLowerCase()));
  let d = t.definition;
  for (const w of words) {
    const esc = w.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
    d = d.replace(new RegExp(esc, 'gi'), '___');
  }
  return d;
}

export const vocabDrill: Drill = {
  id: 'vocab',
  module: 0,
  title: 'Vocabulaire du poker',
  short: 'Définition ↔ mot : squeeze, c-bet, float, ICM…',
  lessonId: 'vocab',
  timeLimit: (l) => (l === 'debutant' ? 15 : l === 'intermediaire' ? 12 : 10),
  generate(level, rng) {
    const pool = GLOSSARY.filter((t) => t.level <= MAX_LEVEL[level]);
    const target = pick(rng, pool);
    // Les mauvaises réponses viennent de préférence de la même catégorie (plus difficile).
    const same = shuffle(pool.filter((t) => t.id !== target.id && t.category === target.category), rng);
    const others = shuffle(pool.filter((t) => t.id !== target.id && t.category !== target.category), rng);
    const distractors = [...same, ...others].slice(0, 3);
    const reverse = level !== 'debutant' && rng() < 0.4;
    const choices = shuffle([target, ...distractors], rng);
    const explanation = `${target.term} : ${target.definition}${target.example ? ` Exemple : ${target.example}` : ''}`;
    if (reverse) {
      return {
        drillId: 'vocab',
        key: `vocab:${target.id}`,
        level,
        prompt: `Que veut dire « ${target.term} » ?`,
        visual: { info: [['Catégorie', CATEGORY_NAMES[target.category]]] },
        options: choices.map((t) => ({ value: t.id, label: maskDefinition(t) })),
        answer: target.id,
        explanation,
      };
    }
    return {
      drillId: 'vocab',
      key: `vocab:${target.id}`,
      level,
      prompt: maskDefinition(target),
      visual: { info: [['Catégorie', CATEGORY_NAMES[target.category]]] },
      options: choices.map((t) => ({ value: t.id, label: t.term })),
      answer: target.id,
      explanation,
    };
  },
};
