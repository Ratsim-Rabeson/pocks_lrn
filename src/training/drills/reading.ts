import { cardToString, drawRandom } from '../../engine/cards';
import { categoryOf, describeHand, evaluate } from '../../engine/evaluator';
import type { Drill } from '../types';

export const showdownDrill: Drill = {
  id: 'showdown',
  module: 3,
  title: 'Qui gagne ?',
  short: 'Lire le board en un coup d’œil et désigner la meilleure main.',
  lessonId: 'showdown',
  timeLimit: (l) => (l === 'debutant' ? 15 : l === 'intermediaire' ? 8 : 5),
  generate(level, rng) {
    let cards = drawRandom(9, [], rng);
    for (let i = 0; i < 500; i++) {
      cards = drawRandom(9, [], rng);
      const a = evaluate([cards[0], cards[1], ...cards.slice(4)]);
      const b = evaluate([cards[2], cards[3], ...cards.slice(4)]);
      const sameCat = categoryOf(a) === categoryOf(b);
      if (level === 'debutant' && !sameCat) break;
      if (level === 'intermediaire') break;
      if (level === 'avance' && (sameCat || a === b)) break;
    }
    const h1 = cards.slice(0, 2);
    const h2 = cards.slice(2, 4);
    const board = cards.slice(4);
    const a = evaluate([...h1, ...board]);
    const b = evaluate([...h2, ...board]);
    const answer = a > b ? 'hero' : b > a ? 'villain' : 'tie';
    return {
      drillId: 'showdown',
      key: `showdown:${categoryOf(Math.max(a, b))}`,
      level,
      prompt: 'Quelle main gagne ?',
      visual: { hero: h1.map(cardToString), villain: h2.map(cardToString), board: board.map(cardToString) },
      options: [
        { label: 'Main du bas (toi)', value: 'hero' },
        { label: 'Main du haut', value: 'villain' },
        { label: 'Partage', value: 'tie' },
      ],
      answer,
      explanation: `Toi : ${describeHand(a)}. Adversaire : ${describeHand(b)}.`,
    };
  },
};
