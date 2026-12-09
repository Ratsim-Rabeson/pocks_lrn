import { Card, Rng, cardToString, drawRandom, pick, randInt, shuffle } from '../../engine/cards';
import { ALL_CLASSES, HAND_PERCENTILE, HandClass, comboCount, randomComboOf, rangePercent } from '../../engine/hands';
import { requiredEquity } from '../../engine/odds';
import {
  ACTION_NAMES_FR,
  TIERS,
  TIER_NAMES_FR,
  TIER_SHORT_FR,
  Tier,
  VillainAction,
  classWeights,
  equityVsRange,
  isCleanBoard,
  narrow,
  rangeCombos,
  shareAhead,
  tierBreakdown,
  tierOf,
} from '../../engine/rangeRead';
import { PREMIUM, RANGE_SCENARIOS, RangeScenario } from '../../content/rangeScenarios';
import { numericOptions, pct } from '../options';
import { calc } from '../explain';
import { howEquityVsRange, howRangePercent, howRequired, howShareAhead } from '../calcTexts';
import type { Drill, Level, Option, RangeVisual } from '../types';

const s = (cs: readonly Card[]) => cs.map(cardToString);
const FORMAT: [string, string] = ['Format', '6 joueurs, 100 blindes'];

function scenarioRange(sc: RangeScenario, reveal: RangeVisual['reveal']): RangeVisual {
  const weights: Record<string, number> = {};
  for (const hc of sc.range) weights[hc] = 1;
  return { label: `Sa range préflop (${Math.round(rangePercent(sc.range) * 100)} % des mains)`, weights, reveal };
}

const combosRange = (label: string, combos: Card[][], reveal: RangeVisual['reveal']): RangeVisual => ({
  label,
  weights: classWeights(combos),
  reveal,
});

/** Board sans paire ni quinte/4 couleurs ; le flop est trié du plus haut au plus bas. */
function cleanBoard(n: number, rng: Rng): Card[] {
  for (let i = 0; i < 2000; i++) {
    const b = drawRandom(n, [], rng);
    if (isCleanBoard(b)) return [...b.slice(0, 3).sort((x, y) => y - x), ...b.slice(3)];
  }
  throw new Error('Aucun board propre trouvé');
}

function breakdownText(combos: Card[][], board: Card[]): string {
  const b = tierBreakdown(combos, board);
  const name = (t: Tier) => (t === 'air' && board.length === 5 ? 'tirages ratés' : TIER_SHORT_FR[t]);
  return TIERS.filter((t) => b[t] > 0)
    .map((t) => `${name(t)} ${b[t]}`)
    .join(', ');
}

const ACTION_TAKEAWAY: Record<VillainAction, string> = {
  bet: 'Une grosse mise polarise : mains fortes, top paires et tirages ; ses paires faibles et son air auraient checké.',
  checkcall: 'Check-call : range plafonnée, des paires et des tirages ; ses mains fortes auraient souvent relancé.',
  check: 'Un check renonce à la valeur : surtout des paires faibles, des tirages et de l’air.',
};

/** Ce que garde chaque action (flop et turn), pour expliquer le décompte des combos restants. */
const KEEP_TEXT: Record<VillainAction, string> = {
  bet: 'une mise garde les mains fortes, les top paires et les tirages',
  checkcall: 'un check-call garde les top paires, les paires faibles et les tirages',
  check: 'un check garde les paires faibles, les tirages et l’air',
};

function howNarrow(pre: number, actions: VillainAction[], kept: number): string {
  const streets = ['Flop', 'Turn'];
  return (
    `Sa range préflop sans les cartes visibles : ${pre} combos.\n` +
    actions.map((a, i) => `${streets[i]} : ${KEEP_TEXT[a]}.`).join('\n') +
    `\nIl en reste ${kept}.`
  );
}

// ---------------------------------------------------------------------------
// 1. Range préflop
// ---------------------------------------------------------------------------

const BLOCKER_HANDS: HandClass[] = ['AA', 'KK', 'QQ', 'AKs', 'AKo', 'AQs', 'AQo', 'KQs', 'KQo', 'AJs', 'A5s', 'KJs', 'QJs'];

function preflopBlockers(level: Level, rng: Rng) {
  const candidates = RANGE_SCENARIOS.filter((sc) => [...PREMIUM].some((hc) => sc.range.has(hc)));
  const sc = pick(rng, candidates);
  const value = [...PREMIUM].filter((hc) => sc.range.has(hc));
  const heroClass = pick(rng, BLOCKER_HANDS);
  const hero = randomComboOf(heroClass, rng);
  const before = value.reduce((n, hc) => n + comboCount(hc), 0);
  const after = rangeCombos(value, hero).length;
  const detail = value.map((hc) => `${hc} ${rangeCombos([hc], hero).length}/${comboCount(hc)}`).join(', ');
  const { options, answer } = numericOptions(after, 2, rng, String, 0);
  return {
    drillId: 'rangepreflop',
    key: `rangepreflop:${sc.id}:blockers:${heroClass}`,
    level,
    prompt: `Combien de combos de ${value.join(', ')} lui reste-t-il, vu tes cartes ?`,
    visual: {
      hero: s(hero),
      info: [['Action adverse', sc.label], ['Position', sc.heroSpot], FORMAT] as [string, string][],
      ranges: [scenarioRange(sc, 'after')],
    },
    options,
    answer,
    explanation:
      `Sans tes cartes : ${before} combos. Tes cartes en retirent ${before - after}, il en reste ` +
      `${calc(String(after), `${before} − ${before - after} = ${after}. Chaque carte que tu tiens retire les combos adverses qui l’utilisent.`)} (${detail}). ` +
      `Tenir un as ou un roi rend ses mains premium moins probables : c’est l’effet « blocker ».`,
  };
}

export const rangePreflopDrill: Drill = {
  id: 'rangepreflop',
  module: 3,
  title: 'Range préflop adverse',
  short: 'D’après son action préflop, quelles mains peut-il avoir ?',
  lessonId: 'rangepreflop',
  timeLimit: (l) => (l === 'debutant' ? 12 : l === 'intermediaire' ? 10 : 25),
  generate(level, rng) {
    if (level === 'avance') return preflopBlockers(level, rng);
    const sc = pick(rng, RANGE_SCENARIOS);
    const info: [string, string][] = [['Action adverse', sc.label], ['Position', sc.heroSpot], FORMAT];
    const ranges = [scenarioRange(sc, 'after')];
    if (level === 'debutant') {
      const inside = [...sc.range].sort((a, b) => HAND_PERCENTILE[a] - HAND_PERCENTILE[b]);
      // Une fois sur deux, une main du bas de sa range : la plus dure à reconnaître.
      const answer = rng() < 0.5 ? pick(rng, inside.slice(Math.floor(inside.length / 2))) : pick(rng, inside);
      // Les leurres sont les « meilleures » mains hors de sa range.
      const outside = ALL_CLASSES.filter((hc) => !sc.range.has(hc)).sort((a, b) => HAND_PERCENTILE[a] - HAND_PERCENTILE[b]);
      const distractors = shuffle(outside.slice(0, 12), rng).slice(0, 3);
      const options: Option[] = shuffle([answer, ...distractors], rng).map((hc) => ({ label: hc, value: hc }));
      return {
        drillId: 'rangepreflop',
        key: `rangepreflop:${sc.id}:inrange`,
        level,
        prompt: 'Laquelle de ces mains est dans sa range ?',
        visual: { info, ranges },
        options,
        answer,
        explanation: `${answer} est dans sa range ; ${distractors.join(', ')} n’y sont pas. ${sc.takeaway}`,
      };
    }
    const p = rangePercent(sc.range) * 100;
    const correct = Math.round(p);
    const step = p <= 10 ? 2 : p <= 30 ? 4 : 6;
    const { options, answer } = numericOptions(correct, step, rng, pct, 1, 100);
    const combos = [...sc.range].reduce((n, hc) => n + comboCount(hc), 0);
    return {
      drillId: 'rangepreflop',
      key: `rangepreflop:${sc.id}:percent`,
      level,
      prompt: 'Quelle part des mains joue-t-il de cette façon ?',
      visual: { info, ranges },
      options,
      answer,
      explanation: `Environ ${calc(`${correct} %`, howRangePercent(combos))} des mains (${combos} combinaisons sur 1326). ${sc.takeaway}`,
    };
  },
};

// ---------------------------------------------------------------------------
// 2. Rétrécir la range
// ---------------------------------------------------------------------------

export const rangeNarrowDrill: Drill = {
  id: 'rangenarrow',
  module: 3,
  title: 'Rétrécir la range',
  short: 'Chaque action retire des mains : que lui reste-t-il après le flop ?',
  lessonId: 'rangenarrow',
  timeLimit: (l) => (l === 'debutant' ? 20 : 30),
  generate(level, rng) {
    for (let tries = 0; ; tries++) {
      const relaxed = tries > 300;
      const sc = pick(rng, RANGE_SCENARIOS);
      const board = cleanBoard(level === 'avance' ? 4 : 3, rng);
      const flop = board.slice(0, 3);
      let hero: Card[] | undefined;
      if (level !== 'debutant') {
        hero = drawRandom(2, board, rng);
        const t = tierOf(hero, board);
        if (!relaxed && (t === 'air' || t === 'tirage')) continue;
      }
      const pre = rangeCombos(sc.range, [...board, ...(hero ?? [])]);
      const actions: VillainAction[] =
        level === 'avance'
          ? [pick(rng, ['bet', 'checkcall'] as const), pick(rng, ['bet', 'checkcall', 'check'] as const)]
          : [pick(rng, ['bet', 'checkcall', 'check'] as const)];
      let kept = narrow(pre, flop, actions[0]);
      if (actions[1]) kept = narrow(kept, board, actions[1]);
      if (kept.length < 6 && !relaxed) continue;
      if (!kept.length) continue;

      const info: [string, string][] = [['Préflop', sc.label], ['Flop', ACTION_NAMES_FR[actions[0]]]];
      if (actions[1]) info.push(['Turn', ACTION_NAMES_FR[actions[1]]]);
      const lastAction = actions[actions.length - 1];
      const keyBase = `rangenarrow:${sc.id}:${actions.join('-')}`;
      const ranges = [
        scenarioRange(sc, 'before'),
        combosRange(`Après ses actions : ${kept.length} combos`, kept, 'after'),
      ];
      const summary =
        `Il lui reste ${calc(String(kept.length), howNarrow(pre.length, actions, kept.length))} combos : ` +
        `${breakdownText(kept, board)}. ${ACTION_TAKEAWAY[lastAction]}`;

      if (level === 'debutant') {
        const b = tierBreakdown(kept, board);
        const sorted = [...TIERS].sort((x, y) => b[y] - b[x]);
        if (!relaxed && b[sorted[0]] < 1.25 * b[sorted[1]]) continue;
        return {
          drillId: 'rangenarrow',
          key: keyBase,
          level,
          prompt: 'Après son action, quel type de main domine sa range ?',
          visual: { board: s(board), info, ranges },
          options: TIERS.map((t) => ({ value: t, label: TIER_NAMES_FR[t] })),
          answer: sorted[0],
          explanation: summary,
        };
      }

      const share = shareAhead(hero!, board, kept);
      if (!relaxed && (share < 0.05 || share > 0.95)) continue;
      const step = level === 'avance' ? 5 : 10;
      const correct = Math.round((share * 100) / step) * step;
      const { options, answer } = numericOptions(correct, step, rng, pct, 0, 100);
      const ahead = Math.round(share * kept.length);
      return {
        drillId: 'rangenarrow',
        key: keyBase,
        level,
        prompt: 'Quelle part de sa range te bat en ce moment ?',
        visual: { hero: s(hero!), board: s(board), info, ranges },
        options,
        answer,
        explanation: `${summary} ${ahead} combos sur ${kept.length} te battent (${calc(`${Math.round(share * 100)} %`, howShareAhead(ahead, kept.length))}).`,
      };
    }
  },
};

// ---------------------------------------------------------------------------
// 3. Décider contre une range
// ---------------------------------------------------------------------------

/** Au-delà de cette équité contre sa range de mise, on relance pour la valeur (règle simplifiée). */
export const RAISE_EQUITY = 0.65;

export type Decision = 'fold' | 'call' | 'raise';

export function decide(equity: number, required: number, withRaise: boolean): Decision {
  if (equity < required) return 'fold';
  if (withRaise && equity >= RAISE_EQUITY) return 'raise';
  return 'call';
}

const DECISION_LABELS: Record<Decision, string> = { fold: 'Jeter', call: 'Payer', raise: 'Relancer' };

type Line = 'aggro' | 'passive';
const LINE_ACTIONS: Record<Line, VillainAction[]> = {
  aggro: ['bet', 'bet', 'bet'],
  passive: ['checkcall', 'checkcall', 'bet'],
};
const LINE_TEXT: Record<Line, [string, string]> = {
  aggro: ['Il mise flop et turn', 'Il mise flop, turn et river'],
  passive: ['Check-call au flop, puis il mise le turn', 'Check-call flop et turn, puis il mise la river'],
};

const MARGIN: Record<Level, number> = { debutant: 0.1, intermediaire: 0.05, avance: 0.03 };

export const rangeDecisionDrill: Drill = {
  id: 'rangedecision',
  module: 3,
  title: 'Décider contre une range',
  short: 'Il mise : jeter, payer ou relancer face à sa range de mise ?',
  lessonId: 'rangedecision',
  timeLimit: (l) => (l === 'debutant' ? 30 : 35),
  generate(level, rng) {
    const withRaise = level !== 'debutant';
    // On tire d'abord la bonne réponse visée, sinon « jeter » domine (une main au hasard bat rarement une range de mise).
    const r = rng();
    const target: Decision = withRaise ? (r < 0.4 ? 'fold' : r < 0.75 ? 'call' : 'raise') : r < 0.5 ? 'fold' : 'call';
    for (let tries = 0; ; tries++) {
      const relaxed = tries > 400;
      const margin = relaxed ? 0 : MARGIN[level];
      const sc = pick(rng, RANGE_SCENARIOS);
      const river = level !== 'avance' || rng() < 0.5;
      const board = cleanBoard(river ? 5 : 4, rng);
      const hero = drawRandom(2, board, rng);
      if (tierOf(hero, board) === 'air' && rng() < 0.7) continue;
      const line: Line = pick(rng, ['aggro', 'passive'] as const);
      let actions = LINE_ACTIONS[line].slice(0, board.length - 2);
      if (!river) actions = [actions[0], 'bet'];
      let kept = rangeCombos(sc.range, [...board, ...hero]);
      actions.forEach((a, i) => (kept = narrow(kept, board.slice(0, 3 + i), a)));
      // Une range réduite à une seule main n'apprend pas grand-chose.
      if (kept.length < 10) continue;

      const eq = equityVsRange(hero, board, kept);
      if (withRaise && Math.abs(eq - RAISE_EQUITY) < margin) continue;
      const pot = 20 * (5 + randInt(rng, 30));
      let bet = 0;
      let req = 0;
      for (const f of shuffle([0.66, 0.75, 1, 1.25, 1.5], rng)) {
        bet = 5 * Math.max(2, Math.round((pot * f) / 5));
        req = requiredEquity(pot, bet);
        if (Math.abs(eq - req) >= margin && (relaxed || decide(eq, req, withRaise) === target)) break;
        bet = 0;
      }
      if (!bet) continue;

      const answer = decide(eq, req, withRaise);
      const options: Option[] = (withRaise ? (['fold', 'call', 'raise'] as Decision[]) : (['fold', 'call'] as Decision[])).map(
        (d) => ({ value: d, label: DECISION_LABELS[d] }),
      );
      const betRange = combosRange(`Sa range de mise : ${kept.length} combos`, kept, level === 'debutant' ? 'before' : 'after');
      const why =
        answer === 'fold'
          ? 'Trop de ses combos te battent pour le prix demandé.'
          : answer === 'raise'
            ? 'Tu bats l’essentiel de sa range de mise : relance pour la valeur.'
            : 'Le prix est bon, mais tu ne bats pas assez sa range pour relancer.';
      return {
        drillId: 'rangedecision',
        key: `rangedecision:${sc.id}:${line}:${answer}`,
        level,
        prompt: `Il mise ${bet} ${river ? 'à la river' : 'au turn'}. Que fais-tu ?`,
        visual: {
          hero: s(hero),
          board: s(board),
          info: [
            ['Préflop', sc.label],
            ['Ligne', LINE_TEXT[line][river ? 1 : 0]],
            ['Pot', String(pot)],
            ['Mise adverse', String(bet)],
          ] as [string, string][],
          ranges: level === 'debutant' ? [betRange] : [scenarioRange(sc, 'before'), betRange],
        },
        options,
        answer,
        explanation:
          `Sa range de mise : ${kept.length} combos (${breakdownText(kept, board)}). ` +
          `Ton équité contre elle : ${calc(`${(eq * 100).toFixed(1)} %`, howEquityVsRange(kept.length, board.length))}. ` +
          `Il te faut ${calc(`${(req * 100).toFixed(1)} %`, howRequired(bet, pot + 2 * bet))} ` +
          `(${bet} à payer pour un pot final de ${pot + 2 * bet}). ${DECISION_LABELS[answer]} : ${why}`,
      };
    }
  },
};
