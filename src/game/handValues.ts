import { cardToString } from '../engine/cards';
import { describeHand, evaluate } from '../engine/evaluator';
import { hitProbability, rule24 } from '../engine/odds';
import { howEV, howOdds, howRequired, howSimulation } from '../training/calcTexts';
import type { CoachAdvice } from './coach';
import type { Street, Table } from './table';

/** Une valeur de la décision, avec le détail de son calcul. */
export interface ValueSection {
  id: 'hand' | 'equity' | 'price' | 'outs' | 'ev' | 'stack' | 'verdict';
  title: string;
  value: string;
  lines: string[];
  /** Mot du lexique à ouvrir pour aller plus loin. */
  termId?: string;
}

/** Photo d'une décision de hero : elle reste lisible une fois la main avancée. */
export interface HandValues {
  handNumber: number;
  street: Street;
  hole: string[];
  board: string[];
  pot: number;
  toCall: number;
  sections: ValueSection[];
}

const STREET_FR: Record<Street, string> = { preflop: 'préflop', flop: 'flop', turn: 'turn', river: 'river', showdown: 'abattage' };
const f1 = (x: number) => x.toFixed(1);
const pct = (x: number) => `${Math.round(x * 100)} %`;
const lines = (text: string) => text.split('\n');

/** Ce qu'un adversaire a fait depuis le début de la main (« Open 25 (préflop), Mise 40 (flop) »). */
function lineOf(table: Table, seat: number): string {
  const moves = table.moves.filter((m) => m.seat === seat);
  if (!moves.length) return 'pas encore d’action';
  return moves.map((m) => `${m.label}${m.amount ? ` ${m.amount}` : ''} (${STREET_FR[m.street]})`).join(', ');
}

function sprAdvice(spr: number): string {
  if (spr < 3) return 'SPR faible : une top paire suffit souvent pour mettre tout son tapis.';
  if (spr <= 10) return 'SPR moyen : il faut une top paire solide ou mieux pour s’engager à tapis.';
  return 'SPR élevé : seules les très grosses mains justifient de mettre tout son tapis.';
}

/**
 * Détaille les chiffres de la décision de `seat` (le coach les a calculés dans `advice`) :
 * main, équité, prix pour payer, outs, EV du call, tapis effectif et SPR, verdict.
 */
export function buildHandValues(table: Table, seat: number, advice: CoachAdvice): HandValues {
  const p = table.players[seat];
  const preflop = table.street === 'preflop';
  const boardLen = table.board.length;
  const others = table.inHand().filter((o) => o.seat !== seat);
  const { equity, required, toCall, pot } = advice;
  const finalPot = pot + toCall;
  const sections: ValueSection[] = [];

  // Ta main
  sections.push(
    preflop
      ? { id: 'hand', title: 'Ta main', value: advice.handClass, lines: [...lines(advice.how.top), ...lines(advice.how.sklansky)], termId: 'range' }
      : {
          id: 'hand',
          title: 'Ta main',
          value: describeHand(evaluate([...p.hole, ...table.board])),
          lines: [`Meilleure combinaison de 5 cartes parmi tes 2 cartes et les ${boardLen} du board.`],
        },
  );

  // Équité
  const eqLines =
    advice.basis === 'random'
      ? [
          `Préflop, le coach compte contre ${advice.opponents} main${advice.opponents > 1 ? 's' : ''} aléatoire${advice.opponents > 1 ? 's' : ''} : ` +
            'on ne sait encore presque rien des cartes adverses.',
        ]
      : [
          'Chaque adversaire reçoit une main tirée dans sa range estimée d’après sa ligne :',
          ...others.map((o, i) => `${o.name} : ${lineOf(table, o.seat)} → ≈ ${Math.max(1, Math.round((advice.rangeWidths[i]?.percent ?? 0) * 100))} % des mains`),
        ];
  sections.push({
    id: 'equity',
    title: 'Équité',
    value: pct(equity),
    lines: [...eqLines, howSimulation(equity, advice.iterations)],
    termId: 'equity',
  });

  // Prix pour payer
  if (toCall > 0) {
    sections.push({
      id: 'price',
      title: 'Prix pour payer (pot odds)',
      value: pct(required),
      lines: [...lines(howRequired(toCall, finalPot)), howOdds(toCall, finalPot), `Autrement dit : gagner au moins 1 fois sur ${f1(1 / required)}.`],
      termId: 'potodds',
    });
  }

  // Outs
  if (boardLen === 3 || boardLen === 4) {
    const n = advice.outs;
    const unseen = 52 - 2 - boardLen;
    sections.push({
      id: 'outs',
      title: 'Outs d’amélioration',
      value: String(n),
      lines: n
        ? [
            `Cartes : ${advice.outsText}.`,
            'Ce sont les cartes qui te donnent double paire ou mieux sans que le board l’offre à tout le monde (les simples paires ne comptent pas). Elles ne garantissent pas de gagner.',
            `Prochaine carte : ${n} × 2 = ${n * 2} % (exact : ${n} / ${unseen} = ${f1((100 * n) / unseen)} %).`,
            ...(boardLen === 3
              ? [
                  `Jusqu’à la river, si tu vois les deux cartes : ${n > 8 ? `${n} × 4 − (${n} − 8)` : `${n} × 4`} = ${rule24(n, 2, true)} % ` +
                    `(exact : ${f1(100 * hitProbability(n, unseen, 2))} %).`,
                ]
              : []),
          ]
        : ['Aucune carte ne te donne double paire ou mieux (les simples paires ne comptent pas).'],
      termId: 'outs',
    });
  }

  // EV du call
  if (toCall > 0) {
    const ev = equity * finalPot - toCall;
    sections.push({
      id: 'ev',
      title: 'EV du call',
      value: `${ev >= 0 ? '+' : ''}${Math.round(ev)}`,
      lines: [...lines(howEV(equity, finalPot, toCall)), 'Sans compter ce qui se gagne ou se perd aux rues suivantes (cotes implicites).'],
      termId: 'ev',
    });
  }

  // Tapis effectif et SPR
  const biggest = Math.max(0, ...others.map((o) => o.stack));
  const eff = Math.min(p.stack, biggest);
  const bb = table.config.bigBlind;
  const stackLines = [
    `Ton tapis : ${p.stack}. Plus gros tapis adverse encore dans le coup : ${biggest}. ` +
      `Tapis effectif = le plus petit = ${eff} (${f1(eff / bb)} grosses blindes).`,
  ];
  if (!preflop) {
    const spr = eff / table.pot;
    stackLines.push(`SPR = tapis effectif / pot = ${eff} / ${table.pot} = ${f1(spr)}.`, sprAdvice(spr));
  }
  sections.push({
    id: 'stack',
    title: preflop ? 'Tapis effectif' : 'Tapis effectif et SPR',
    value: preflop ? String(eff) : `SPR ${f1(eff / table.pot)}`,
    lines: stackLines,
    termId: preflop ? 'effectivestack' : 'spr',
  });

  // Verdict
  const verdictLines = [advice.verdict];
  if (preflop) {
    verdictLines.push('Repères du coach préflop : top 10 % → relance ; top 25 % → jouable de la plupart des positions ; top 45 % → plutôt en position ou depuis les blindes ; au-delà → à jeter.');
  } else if (toCall > 0) {
    verdictLines.push(
      `Équité ${pct(equity)} ${equity >= required ? '≥' : '<'} ${pct(required)} requis : payer ${equity >= required ? 'gagne' : 'perd'} de l’argent à long terme. ` +
        'Le coach parle de décision limite quand l’écart est de quelques points.',
    );
  } else {
    verdictLines.push('Personne n’a misé : checker est gratuit. Repères du coach : plus de 60 % d’équité → mise pour la valeur ; 40 à 60 % → check ou petite mise ; moins de 40 % → check, ou bluff avec un tirage.');
  }
  sections.push({ id: 'verdict', title: 'Verdict', value: advice.verdict.split(' :')[0], lines: verdictLines });

  return {
    handNumber: table.handNumber,
    street: table.street,
    hole: p.hole.map(cardToString),
    board: table.board.map(cardToString),
    pot: table.pot,
    toCall,
    sections,
  };
}
