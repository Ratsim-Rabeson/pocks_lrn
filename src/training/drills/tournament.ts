import { pick, randInt } from '../../engine/cards';
import { mRatio, mZone } from '../../engine/odds';
import { numericOptions } from '../options';
import { calc } from '../explain';
import type { Drill } from '../types';

const LEVELS_STRUCT: [number, number, number][] = [
  // [petite blinde, grosse blinde, ante par joueur]
  [25, 50, 0],
  [50, 100, 0],
  [75, 150, 25],
  [100, 200, 25],
  [150, 300, 50],
  [200, 400, 50],
  [300, 600, 75],
  [400, 800, 100],
  [500, 1000, 100],
  [1000, 2000, 300],
];

const ZONE_ADVICE: Record<string, string> = {
  verte: 'zone verte (M ≥ 20) : tout le jeu est possible, mains spéculatives comprises.',
  jaune: 'zone jaune (10-20) : on abandonne les mains spéculatives, on joue plus de relances.',
  orange: 'zone orange (6-10) : on ne fait plus que relancer ou partir à tapis, plus de suivis.',
  rouge: 'zone rouge (1-6) : jeu tapis ou fold, il faut agir avant que M ne s’effondre.',
  morte: 'zone morte (M < 1) : tout tapis dès que possible.',
};

export const mRatioDrill: Drill = {
  id: 'mratio',
  module: 4,
  title: 'Ratio M (Harrington)',
  short: 'Tapis, blindes et antes : combien de tours peux-tu tenir ?',
  lessonId: 'mratio',
  timeLimit: (l) => (l === 'debutant' ? 20 : l === 'intermediaire' ? 12 : 8),
  generate(level, rng) {
    const players = level === 'debutant' ? 9 : pick(rng, [6, 8, 9]);
    let [sb, bb, ante] = pick(rng, LEVELS_STRUCT);
    if (level === 'debutant') ante = 0;
    const anteTotal = ante * players;
    const cost = sb + bb + anteTotal;
    const targetM = level === 'debutant' ? 2 + randInt(rng, 28) : 1 + rng() * 30;
    const stack = Math.max(bb, Math.round((targetM * cost) / 50) * 50);
    const m = mRatio(stack, sb, bb, anteTotal);
    const correct = Math.round(m);
    const step = correct >= 12 ? 3 : 2;
    const { options, answer } = numericOptions(correct, step, rng, String, 0);
    return {
      drillId: 'mratio',
      key: `mratio:${mZone(m)}`,
      level,
      prompt: 'Quel est ton M (arrondi) ?',
      visual: {
        info: [
          ['Ton tapis', String(stack)],
          ['Blindes', `${sb} / ${bb}`],
          ['Ante', ante ? `${ante} × ${players} joueurs` : 'aucune'],
        ],
      },
      options,
      answer,
      explanation:
        `M = ${stack} / (${sb} + ${bb}${anteTotal ? ` + ${anteTotal}` : ''}) = ` +
        calc(
          m.toFixed(1),
          `M = ton tapis / coût d’un tour de table (petite blinde + grosse blinde${anteTotal ? ` + ${ante} d’ante × ${players} joueurs` : ''}).\n` +
            `${stack} / ${cost} = ${m.toFixed(1)} : le nombre de tours que tu peux payer sans jouer un coup.`,
        ) +
        ' → ' +
        ZONE_ADVICE[mZone(m)],
    };
  },
};
