import { Card, Rng, cardToString, drawRandom, pick, randInt } from '../../engine/cards';
import { Category, categoryOf, describeHand, describeHandWith, evaluate } from '../../engine/evaluator';
import { equity, equityExact } from '../../engine/equity';
import { ALL_CLASSES, classOf, comboCount, combosOf, isPair, isSuited } from '../../engine/hands';
import { callEV, hitProbability, outsAgainst, outsBreakdown, requiredEquity, rule24, tiesAgainst } from '../../engine/odds';
import { numericOptions, pct } from '../options';
import { calc } from '../explain';
import {
  howEV,
  howEquityExact,
  howEquitySimulated,
  howHit,
  howOdds,
  howRequired,
  howRule24,
} from '../calcTexts';
import type { Drill, Level } from '../types';

const s = (cs: readonly Card[]) => cs.map(cardToString);

// ---------------------------------------------------------------------------
// Scénarios de tirage : hero est derrière une main adverse visible.
// ---------------------------------------------------------------------------

export interface DrawScenario {
  hero: Card[];
  villain: Card[];
  board: Card[];
  outs: Card[];
}

interface DrawConstraints {
  street: 'flop' | 'turn';
  minOuts: number;
  maxOuts: number;
  /** Tous les outs doivent compléter une quinte ou mieux (tirages "propres"). */
  drawOnly: boolean;
}

export function drawScenario(rng: Rng, c: DrawConstraints): DrawScenario {
  const boardLen = c.street === 'flop' ? 3 : 4;
  let fallback: DrawScenario | null = null;
  for (let tries = 0; tries < 20000; tries++) {
    const cards = drawRandom(4 + boardLen, [], rng);
    const hero = cards.slice(0, 2);
    const villain = cards.slice(2, 4);
    const board = cards.slice(4);
    // Pour trouver plus vite des tirages, hero a souvent deux cartes assorties ou connectées.
    if (c.drawOnly && tries % 3 !== 0) {
      const h = classOf(hero[0], hero[1]);
      const gap = Math.abs((hero[0] >> 2) - (hero[1] >> 2));
      if (!isSuited(h) && gap > 2) continue;
    }
    const heroScore = evaluate([...hero, ...board]);
    const villainScore = evaluate([...villain, ...board]);
    if (heroScore >= villainScore) continue;
    const outs = outsAgainst(hero, villain, board);
    if (outs.length < c.minOuts || outs.length > c.maxOuts) continue;
    const sc = { hero, villain, board, outs };
    if (c.drawOnly) {
      const allDraw = outs.every((o) => categoryOf(evaluate([...hero, ...board, o])) >= Category.Straight);
      if (!allDraw) {
        fallback ??= sc;
        continue;
      }
    }
    return sc;
  }
  if (fallback) return fallback;
  throw new Error('Aucun scénario trouvé');
}

function outsConstraints(level: Level, rng: Rng): DrawConstraints {
  if (level === 'debutant') return { street: 'flop', minOuts: 4, maxOuts: 9, drawOnly: true };
  if (level === 'intermediaire') return { street: 'flop', minOuts: 2, maxOuts: 15, drawOnly: false };
  return { street: rng() < 0.5 ? 'flop' : 'turn', minOuts: 1, maxOuts: 21, drawOnly: false };
}

export const outsDrill: Drill = {
  id: 'outs',
  module: 1,
  title: 'Compter les outs',
  short: 'Main + board : combien de cartes te font passer devant ?',
  lessonId: 'outs',
  timeLimit: (l) => (l === 'debutant' ? 25 : l === 'intermediaire' ? 15 : 10),
  generate(level, rng) {
    const sc = drawScenario(rng, outsConstraints(level, rng));
    const n = sc.outs.length;
    const cardsToCome = sc.board.length === 3 ? 2 : 1;
    const { options, answer } = numericOptions(n, 1, rng, String, 0);
    const vScore = evaluate([...sc.villain, ...sc.board]);
    return {
      drillId: 'outs',
      key: `outs:${n}`,
      level,
      prompt: `Combien d'outs as-tu à la prochaine carte ?`,
      visual: {
        hero: s(sc.hero),
        villain: s(sc.villain),
        board: s(sc.board),
        info: [['Adversaire', describeHand(vScore)]],
      },
      options,
      answer,
      explanation:
        `${n} outs, les cartes qui te font passer devant ${describeHandWith(vScore, 'son')} : ` +
        `${outsBreakdown(sc.hero, sc.villain, sc.board, sc.outs)}. ` +
        `Règle du ${cardsToCome === 2 ? '4' : '2'} : environ ${calc(`${rule24(n, cardsToCome)} %`, howRule24(n, cardsToCome))} ` +
        `(exact : ${calc(pct(100 * hitProbability(n, 52 - 4 - sc.board.length, cardsToCome)), howHit(n, sc.board.length, true, cardsToCome))}` +
        `${cardsToCome === 2 ? ' sur deux cartes, si tu vois la river' : ''}).`,
    };
  },
};

// ---------------------------------------------------------------------------

export const rule24Drill: Drill = {
  id: 'rule24',
  module: 1,
  title: 'Règle du 2 et du 4',
  short: 'Convertir des outs en pourcentage de toucher.',
  lessonId: 'rule24',
  timeLimit: (l) => (l === 'debutant' ? 15 : l === 'intermediaire' ? 8 : 5),
  generate(level, rng) {
    const twoCards = level === 'debutant' ? true : rng() < 0.5;
    const outs = level === 'avance' ? 3 + randInt(rng, 15) : 2 + randInt(rng, 13);
    const cardsToCome = twoCards ? 2 : 1;
    const unseen = twoCards ? 47 : 46;
    const exact = 100 * hitProbability(outs, unseen, cardsToCome);
    const corrected = level === 'avance';
    const correct = rule24(outs, cardsToCome, corrected);
    const step = twoCards ? 4 : 2;
    const { options, answer } = numericOptions(correct, step, rng, pct, 0, 100);
    return {
      drillId: 'rule24',
      key: `rule24:${outs}:${cardsToCome}`,
      level,
      prompt: twoCards
        ? `${outs} outs au flop, tapis à payer : % de toucher d'ici la river ?`
        : `${outs} outs au turn : % de toucher à la river ?`,
      visual: { info: [['Outs', String(outs)], ['Cartes à venir', twoCards ? '2 (flop → river)' : '1 (turn → river)']] },
      options,
      answer,
      explanation:
        `${outs} × ${twoCards ? 4 : 2} = ${calc(`${outs * (twoCards ? 4 : 2)} %`, howRule24(outs, cardsToCome))}` +
        (corrected && twoCards && outs > 8 ? `, corrigé : − (${outs} − 8) = ${calc(`${correct} %`, howRule24(outs, 2, true))}` : '') +
        `. Valeur exacte : ${calc(`${exact.toFixed(1)} %`, howHit(outs, twoCards ? 3 : 4, false, cardsToCome))}.`,
    };
  },
};

// ---------------------------------------------------------------------------

const BET_FRACTIONS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2];

export const potOddsDrill: Drill = {
  id: 'potodds',
  module: 1,
  title: 'Pot odds',
  short: 'Pot et mise affichés : quelle équité faut-il pour payer ?',
  lessonId: 'potodds',
  timeLimit: (l) => (l === 'debutant' ? 15 : l === 'intermediaire' ? 10 : 7),
  generate(level, rng) {
    let pot: number;
    let bet: number;
    let callers = 0;
    if (level === 'debutant') {
      pot = pick(rng, [100, 200, 300, 400, 600, 1000]);
      bet = Math.round(pot * pick(rng, BET_FRACTIONS));
    } else {
      pot = 20 * (2 + randInt(rng, 50));
      bet = 5 * Math.max(2, Math.round((pot * (0.2 + rng() * 1.3)) / 5));
      if (level === 'avance' && rng() < 0.5) callers = 1 + randInt(rng, 2);
    }
    const totalPot = pot + bet * (callers + 2);
    const req = (100 * bet) / totalPot;
    const correct = Math.round(req);
    const step = level === 'debutant' ? 5 : 3;
    const { options, answer } = numericOptions(correct, step, rng, pct, 1, 99);
    const info: [string, string][] = [
      ['Pot avant la mise', String(pot)],
      ['Mise adverse', String(bet)],
    ];
    if (callers) info.push(['Joueurs qui ont déjà payé', String(callers)]);
    return {
      drillId: 'potodds',
      key: `potodds:${Math.round((bet / pot) * 4) / 4}:${callers}`,
      level,
      prompt: 'Équité minimale pour payer ?',
      visual: { info },
      options,
      answer,
      explanation:
        `Tu paies ${bet} pour un pot final de ${totalPot} ` +
        `(${pot} + ${bet} adverse${callers ? ` + ${callers} × ${bet} déjà payés` : ''} + ${bet} de toi) : ` +
        `${bet} / ${totalPot} = ${calc(`${req.toFixed(1)} %`, howRequired(bet, totalPot))}. ` +
        `Cote : ${calc(`${((totalPot - bet) / bet).toFixed(1)} contre 1`, howOdds(bet, totalPot))}.`,
    };
  },
};

// ---------------------------------------------------------------------------

export const callFoldDrill: Drill = {
  id: 'callfold',
  module: 1,
  title: 'Call ou fold',
  short: "Comparer l'équité de ton tirage et le prix à payer.",
  lessonId: 'callfold',
  timeLimit: (l) => (l === 'debutant' ? 25 : l === 'intermediaire' ? 15 : 10),
  generate(level, rng) {
    const street = level === 'avance' ? 'flop' : 'turn';
    const sc = drawScenario(rng, {
      street,
      minOuts: level === 'debutant' ? 4 : 2,
      maxOuts: 15,
      drawOnly: level === 'debutant',
    });
    const eq = equityExact([sc.hero, sc.villain], sc.board).equity[0];
    const margin = level === 'debutant' ? 0.06 : level === 'intermediaire' ? 0.03 : 0.01;
    let pot = 0;
    let bet = 0;
    let req = 0;
    for (let i = 0; i < 200; i++) {
      pot = 20 * (3 + randInt(rng, 30));
      const frac = level === 'debutant' ? pick(rng, BET_FRACTIONS) : 0.2 + rng() * 1.8;
      bet = Math.max(10, 5 * Math.round((pot * frac) / 5));
      req = requiredEquity(pot, bet);
      if (Math.abs(eq - req) >= margin) break;
    }
    const call = eq >= req;
    const ev = callEV(eq, pot, bet);
    const n = sc.outs.length;
    const vHand = describeHandWith(evaluate([...sc.villain, ...sc.board]), 'son');
    const breakdown = outsBreakdown(sc.hero, sc.villain, sc.board, sc.outs);
    const eqValue = `${(eq * 100).toFixed(1)} %`;
    let equityText: string;
    if (street === 'turn') {
      // Au turn, l'équité se lit sur les outs : (outs + égalités × ½) / rivers possibles.
      const ties = tiesAgainst(sc.hero, sc.villain, sc.board).length;
      const unseen = 52 - 4 - sc.board.length;
      const formula = ties ? `(${n} + ${ties} × ½) / ${unseen}` : `${n} / ${unseen}`;
      equityText =
        `Il mène avec ${vHand}. Tes ${n} outs : ${breakdown}. ` +
        `Sur les ${unseen} rivers possibles, équité ${formula} = ${calc(eqValue, howEquityExact(sc.board.length, n, ties))}. `;
    } else {
      equityText =
        `Il mène avec ${vHand}. Tes ${n} outs à la prochaine carte : ${breakdown}. ` +
        `Règle du 4 : environ ${calc(`${rule24(n, 2, true)} %`, howRule24(n, 2, true))}, ` +
        `équité exacte ${calc(eqValue, howEquityExact(sc.board.length, n))}. `;
    }
    return {
      drillId: 'callfold',
      key: `callfold:${sc.outs.length}:${street}`,
      level,
      prompt:
        street === 'turn'
          ? "L'adversaire fait tapis au turn. Tu paies ?"
          : "L'adversaire fait tapis au flop (les deux cartes suivront). Tu paies ?",
      visual: {
        hero: s(sc.hero),
        villain: s(sc.villain),
        board: s(sc.board),
        info: [
          ['Pot avant la mise', String(pot)],
          ['Tapis adverse à payer', String(bet)],
        ],
      },
      options: [
        { label: 'Call', value: 'call' },
        { label: 'Fold', value: 'fold' },
      ],
      answer: call ? 'call' : 'fold',
      explanation:
        equityText +
        `Il faut ${calc(pct(req * 100), howRequired(bet, pot + 2 * bet))} (${bet} / ${pot + 2 * bet}). ` +
        `EV du call : ${calc(`${ev >= 0 ? '+' : ''}${Math.round(ev)}`, howEV(eq, pot + 2 * bet, bet))} → ${call ? 'call rentable' : 'fold'}.`,
    };
  },
};

// ---------------------------------------------------------------------------

type Matchup = 'paire-vs-overcards' | 'paire-vs-paire' | 'paire-vs-undercards' | 'domination' | 'autre';

function matchupOf(a: Card[], b: Card[]): Matchup {
  const ra = a.map((c) => c >> 2).sort((x, y) => y - x);
  const rb = b.map((c) => c >> 2).sort((x, y) => y - x);
  const pa = ra[0] === ra[1];
  const pb = rb[0] === rb[1];
  if (pa && pb) return 'paire-vs-paire';
  if (pa || pb) {
    const [p, o] = pa ? [ra, rb] : [rb, ra];
    if (o[1] > p[0]) return 'paire-vs-overcards';
    if (o[0] < p[0]) return 'paire-vs-undercards';
    return 'autre';
  }
  if (ra.some((r) => rb.includes(r))) return 'domination';
  return 'autre';
}

const MATCHUP_LABEL: Record<Matchup, string> = {
  'paire-vs-overcards': 'paire contre deux cartes plus hautes : le « coinflip » (~55/45)',
  'paire-vs-paire': 'paire contre paire : la plus haute gagne ~80 % du temps',
  'paire-vs-undercards': 'paire contre deux cartes plus basses : ~80-85 % pour la paire',
  domination: "main dominée : une carte en commun, le meilleur kicker gagne ~70 % du temps",
  autre: 'deux cartes différentes',
};

export const preflopEquityDrill: Drill = {
  id: 'pfequity',
  module: 1,
  title: 'Équité préflop',
  short: 'Main contre main : estimer le % de victoire.',
  lessonId: 'pfequity',
  timeLimit: (l) => (l === 'debutant' ? 20 : l === 'intermediaire' ? 12 : 8),
  generate(level, rng) {
    const allowed: Matchup[] =
      level === 'debutant'
        ? ['paire-vs-overcards', 'paire-vs-paire', 'paire-vs-undercards', 'domination']
        : ['paire-vs-overcards', 'paire-vs-paire', 'paire-vs-undercards', 'domination', 'autre'];
    let hero: Card[] = [];
    let villain: Card[] = [];
    let m: Matchup = 'autre';
    for (let i = 0; i < 1000; i++) {
      const cs = drawRandom(4, [], rng);
      hero = cs.slice(0, 2);
      villain = cs.slice(2);
      m = matchupOf(hero, villain);
      if (allowed.includes(m)) break;
    }
    const ITERATIONS = 20000;
    const eq = 100 * equity([hero, villain], [], ITERATIONS, rng).equity[0];
    const unit = level === 'debutant' ? 10 : 5;
    const correct = Math.min(100 - unit, Math.max(unit, Math.round(eq / unit) * unit));
    const { options, answer } = numericOptions(correct, unit, rng, pct, 0, 100);
    return {
      drillId: 'pfequity',
      key: `pfequity:${m}`,
      level,
      prompt: `Équité de ta main préflop (arrondie à ${unit} %) ?`,
      visual: { hero: s(hero), villain: s(villain) },
      options,
      answer,
      explanation:
        `${classOf(hero[0], hero[1])} contre ${classOf(villain[0], villain[1])} : ` +
        `${calc(`${eq.toFixed(1)} %`, howEquitySimulated(eq / 100, ITERATIONS))}. Repère : ${MATCHUP_LABEL[m]}.`,
    };
  },
};

// ---------------------------------------------------------------------------

const RANK_CHARS = '23456789TJQKA';

/** Détail du nombre de combinaisons restantes d'une main, vu les cartes visibles. */
function howCombos(hc: string, dead: readonly Card[]): string {
  const left = (rankChar: string) => 4 - dead.filter((c) => c >> 2 === RANK_CHARS.indexOf(rankChar)).length;
  const n = combosOf(hc, dead).length;
  if (isPair(hc)) {
    const k = left(hc[0]);
    return `Il reste ${k} ${hc[0]} sur 4 : ${k} × ${Math.max(0, k - 1)} / 2 = ${n} paire${n > 1 ? 's' : ''} possible${n > 1 ? 's' : ''} (6 sans carte visible).`;
  }
  const a = left(hc[0]);
  const b = left(hc[1]);
  const suited = combosOf(hc.slice(0, 2) + 's', dead).length;
  return (
    `Il reste ${a} ${hc[0]} et ${b} ${hc[1]} : ${a} × ${b} = ${a * b} façons de les associer, dont ${suited} de même couleur.
` +
    (isSuited(hc) ? `Assorties : ${n} (4 sans carte visible).` : `Dépareillées : ${a * b} − ${suited} = ${n} (12 sans carte visible).`)
  );
}

export const combosDrill: Drill = {
  id: 'combos',
  module: 1,
  title: 'Combinatoire',
  short: 'Compter les combinaisons de mains possibles.',
  lessonId: 'combos',
  timeLimit: (l) => (l === 'debutant' ? 12 : l === 'intermediaire' ? 12 : 15),
  generate(level, rng) {
    if (level === 'debutant') {
      const kind = randInt(rng, 4);
      const hc = pick(
        rng,
        ALL_CLASSES.filter((h) => (kind === 0 ? isPair(h) : kind === 1 ? isSuited(h) : !isPair(h) && !isSuited(h))),
      );
      const anyKind = kind === 3;
      const label = anyKind ? hc.slice(0, 2) + ' (assorties ou non)' : hc;
      const correct = anyKind ? (isPair(hc) ? 6 : 16) : comboCount(hc);
      return {
        drillId: 'combos',
        key: `combos:base:${anyKind ? 'any' : isPair(hc) ? 'pair' : isSuited(hc) ? 's' : 'o'}`,
        level,
        prompt: `Combien de combinaisons de ${label} existe-t-il ?`,
        options: [4, 6, 12, 16].map((v) => ({ label: String(v), value: String(v) })),
        answer: String(correct),
        explanation: 'Paire : 6 combinaisons. Assortie : 4. Dépareillée : 12. Toutes couleurs (non paire) : 16.',
      };
    }
    // Avec cartes bloquées (main de hero + board)
    const dead = drawRandom(level === 'avance' ? 5 : 2 + 3, [], rng);
    const hero = dead.slice(0, 2);
    const board = dead.slice(2);
    // Cibles : mains liées aux cartes visibles (là où les bloqueurs comptent)
    const visibleRanks = [...new Set(dead.map((c) => c >> 2))];
    const r1 = pick(rng, visibleRanks);
    let r2 = pick(rng, visibleRanks);
    const RC = '23456789TJQKA';
    let targets: string[];
    if (level === 'intermediaire') {
      if (rng() < 0.5) targets = [RC[r1] + RC[r1]];
      else {
        if (r2 === r1) r2 = (r1 + 1 + randInt(rng, 12)) % 13;
        const hi = Math.max(r1, r2);
        const lo = Math.min(r1, r2);
        targets = [RC[hi] + RC[lo] + 's', RC[hi] + RC[lo] + 'o'];
      }
    } else {
      // sets possibles : paires des cartes du board
      const boardRanks = [...new Set(board.map((c) => c >> 2))];
      targets = boardRanks.map((r) => RC[r] + RC[r]);
    }
    const correct = targets.reduce((n, hc) => n + combosOf(hc, dead).length, 0);
    const label =
      level === 'avance'
        ? 'sets possibles pour un adversaire'
        : targets.length === 1
          ? targets[0]
          : targets[0].slice(0, 2);
    const { options, answer } = numericOptions(correct, 1, rng, String, 0);
    return {
      drillId: 'combos',
      key: `combos:${level}`,
      level,
      prompt: `Combien de combinaisons de ${label} restent possibles ?`,
      visual: { hero: s(hero), board: s(board) },
      options,
      answer,
      explanation:
        targets.map((hc) => `${hc} : ${calc(`${combosOf(hc, dead).length}/${comboCount(hc)}`, howCombos(hc, dead))}`).join(', ') +
        ` → ${correct}. Chaque carte visible d'un rang retire des combinaisons (effet bloqueur) : ` +
        'une paire passe de 6 à 3 avec une carte vue, à 1 avec deux.',
    };
  },
};

// ---------------------------------------------------------------------------

export const evDrill: Drill = {
  id: 'ev',
  module: 1,
  title: 'Espérance (EV) d’un call',
  short: 'Équité, pot et mise : combien rapporte le call en moyenne ?',
  lessonId: 'ev',
  timeLimit: (l) => (l === 'debutant' ? 25 : l === 'intermediaire' ? 18 : 12),
  generate(level, rng) {
    const pot = level === 'debutant' ? pick(rng, [100, 200, 300, 400]) : 20 * (3 + randInt(rng, 40));
    const bet =
      level === 'debutant' ? Math.round(pot * pick(rng, [0.5, 1])) : 10 * Math.max(1, Math.round((pot * (0.25 + rng() * 1.2)) / 10));
    const eqPct = level === 'debutant' ? pick(rng, [20, 25, 30, 40, 50]) : 10 + randInt(rng, 50);
    const ev = callEV(eqPct / 100, pot, bet);
    const step = level === 'debutant' ? 25 : 10 * Math.max(1, Math.round(pot / 100));
    const correct = Math.round(ev / step) * step;
    const { options, answer } = numericOptions(correct, step, rng, (n) => (n > 0 ? `+${n}` : String(n)), -Infinity, Infinity);
    return {
      drillId: 'ev',
      key: `ev:${level}`,
      level,
      prompt: `Ton équité est de ${eqPct} %. EV du call (arrondie à ${step}) ?`,
      visual: { info: [['Pot avant la mise', String(pot)], ['Mise à payer', String(bet)], ['Équité', `${eqPct} %`]] },
      options,
      answer,
      explanation:
        `EV = équité × pot final − mise = ${eqPct} % × ${pot + 2 * bet} − ${bet} = ${calc(ev.toFixed(1), howEV(eqPct / 100, pot + 2 * bet, bet))}. ` +
        (ev >= 0 ? 'Positif : le call gagne de l’argent à long terme (Sklansky).' : 'Négatif : le call perd de l’argent à long terme.'),
    };
  },
};

