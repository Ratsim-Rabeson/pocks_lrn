import { Rng, cardToString, pick } from '../../engine/cards';
import { ALL_CLASSES, HandClass, comboCount, randomComboOf } from '../../engine/hands';
import {
  POSITIONS_6MAX,
  POSITION_NAMES_FR,
  Position6,
  RFI_6MAX,
  SklanskyTier,
  TIER_LABELS,
  sklanskyGroup,
  sklanskyTier,
} from '../../content/ranges';
import { numericOptions } from '../options';
import { calc } from '../explain';
import { howRangePercent } from '../calcTexts';
import type { Drill } from '../types';

const comboStrings = (hc: HandClass, rng: Rng) => randomComboOf(hc, rng).map(cardToString);

export const sklanskyDrill: Drill = {
  id: 'sklansky',
  module: 2,
  title: 'Mains de départ (Sklansky)',
  short: 'Classer une main : premium, forte, jouable, marginale ou à jeter.',
  lessonId: 'sklansky',
  timeLimit: (l) => (l === 'debutant' ? 10 : l === 'intermediaire' ? 6 : 6),
  generate(level, rng) {
    // On équilibre : une main sur deux vient des groupes 1-8.
    const ranked = ALL_CLASSES.filter((hc) => sklanskyGroup(hc) <= 8);
    const hc = rng() < 0.6 ? pick(rng, ranked) : pick(rng, ALL_CLASSES);
    const g = sklanskyGroup(hc);
    if (level === 'avance') {
      const { options, answer } = numericOptions(g, 1, rng, (n) => (n === 9 ? 'Hors groupe' : `Groupe ${n}`), 1, 9);
      return {
        drillId: 'sklansky',
        key: `sklansky:${hc}`,
        level,
        prompt: 'Quel groupe de Sklansky ?',
        visual: { hero: comboStrings(hc, rng) },
        options,
        answer,
        explanation: `${hc} : ${g === 9 ? 'hors des 8 groupes' : `groupe ${g}`} (${TIER_LABELS[sklanskyTier(g)]}).`,
      };
    }
    const tiers: SklanskyTier[] = ['premium', 'forte', 'jouable', 'marginale', 'jeter'];
    return {
      drillId: 'sklansky',
      key: `sklansky:${hc}`,
      level,
      prompt: 'Comment classer cette main ?',
      visual: { hero: comboStrings(hc, rng) },
      options: tiers.map((t) => ({ value: t, label: TIER_LABELS[t] })),
      answer: sklanskyTier(g),
      explanation: `${hc} : ${g === 9 ? 'hors des 8 groupes de Sklansky' : `groupe ${g}`}.`,
    };
  },
};

function inRange(pos: Position6, hc: HandClass) {
  return RFI_6MAX[pos].has(hc);
}

/** Une main est "limite" à une position si la réponse change à une position voisine. */
function isBorderline(pos: Position6, hc: HandClass) {
  const i = POSITIONS_6MAX.indexOf(pos);
  const here = inRange(pos, hc);
  const neighbours = [POSITIONS_6MAX[i - 1], POSITIONS_6MAX[i + 1]].filter(Boolean) as Position6[];
  return neighbours.some((p) => inRange(p, hc) !== here);
}

export const openRangeDrill: Drill = {
  id: 'openrange',
  module: 2,
  title: 'Ouvrir ou jeter (6-max)',
  short: 'Personne n’a ouvert avant toi : relance ou fold selon ta position.',
  lessonId: 'openrange',
  timeLimit: (l) => (l === 'debutant' ? 10 : l === 'intermediaire' ? 6 : 4),
  generate(level, rng) {
    const pos = pick(rng, POSITIONS_6MAX);
    let hc: HandClass = pick(rng, ALL_CLASSES);
    for (let i = 0; i < 200; i++) {
      hc = pick(rng, ALL_CLASSES);
      const b = isBorderline(pos, hc);
      if (level === 'debutant' && !b) break;
      if (level === 'intermediaire') break;
      if (level === 'avance' && (b || rng() < 0.3)) break;
    }
    const open = inRange(pos, hc);
    const opensFrom = POSITIONS_6MAX.filter((p) => inRange(p, hc));
    const combos = [...RFI_6MAX[pos]].reduce((n, h) => n + comboCount(h), 0);
    return {
      drillId: 'openrange',
      key: `openrange:${pos}:${hc}`,
      level,
      prompt: 'Personne n’a relancé avant toi. Que fais-tu ?',
      visual: {
        hero: comboStrings(hc, rng),
        info: [
          ['Position', POSITION_NAMES_FR[pos]],
          ['Format', '6 joueurs, 100 blindes'],
        ],
      },
      options: [
        { label: 'Relancer', value: 'open' },
        { label: 'Jeter', value: 'fold' },
      ],
      answer: open ? 'open' : 'fold',
      explanation:
        `${hc} ${open ? 'fait partie' : 'ne fait pas partie'} de la range ${pos} ` +
        `(~${calc(`${Math.round((combos / 1326) * 100)} %`, howRangePercent(combos))} des mains). ` +
        (opensFrom.length ? `Ouverture à partir de : ${opensFrom.join(', ')}.` : 'Main à jeter de partout.'),
    };
  },
};

