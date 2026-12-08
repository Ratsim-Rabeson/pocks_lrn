import { cardToString } from '../engine/cards';
import { equityVsRandom } from '../engine/equity';
import { HAND_PERCENTILE, classOf } from '../engine/hands';
import { describeOuts, improvementOuts, rule24 } from '../engine/odds';
import { sklanskyGroup } from '../content/ranges';
import type { Question } from '../training/types';
import type { ActionType, Table } from './table';

export interface CoachAdvice {
  equity: number;
  opponents: number;
  toCall: number;
  pot: number;
  required: number;
  outs: number;
  outsText: string;
  handClass: string;
  topPercent: number;
  sklansky: number;
  verdict: string;
}

/** Analyse la situation du joueur humain (équité contre des mains aléatoires : estimation prudente). */
export function adviseFor(table: Table, seat: number, iterations = 2000): CoachAdvice {
  const p = table.players[seat];
  const legal = table.legalActions(seat);
  const opponents = table.inHand().length - 1;
  const equity = equityVsRandom(p.hole, table.board, opponents, iterations);
  const pot = table.pot;
  const required = legal.toCall > 0 ? legal.toCall / (pot + legal.toCall) : 0;
  const outsCards = table.board.length >= 3 && table.board.length <= 4 ? improvementOuts(p.hole, table.board) : [];
  const hc = classOf(p.hole[0], p.hole[1]);
  let verdict: string;
  if (table.street === 'preflop') {
    const top = HAND_PERCENTILE[hc];
    verdict =
      top < 0.1
        ? 'Main premium : relance.'
        : top < 0.25
          ? 'Main solide : jouable de la plupart des positions.'
          : top < 0.45
            ? 'Main spéculative : plutôt en position ou depuis les blindes.'
            : 'Main faible : à jeter le plus souvent.';
  } else if (legal.toCall > 0) {
    verdict =
      equity >= required + 0.05
        ? `Call rentable : ${Math.round(equity * 100)} % d’équité pour ${Math.round(required * 100)} % requis.`
        : equity >= required - 0.03
          ? 'Décision limite : regarde les cotes implicites et le profil de l’adversaire.'
          : `Fold conseillé : il faut ${Math.round(required * 100)} %, tu as environ ${Math.round(equity * 100)} %.`;
  } else {
    verdict =
      equity > 0.6 ? 'Main forte : mise pour la valeur.' : equity > 0.4 ? 'Main moyenne : check ou petite mise.' : 'Main faible : check, ou bluff avec un tirage.';
  }
  return {
    equity,
    opponents,
    toCall: legal.toCall,
    pot,
    required,
    outs: outsCards.length,
    outsText: describeOuts(outsCards),
    handClass: hc,
    topPercent: HAND_PERCENTILE[hc],
    sklansky: sklanskyGroup(hc),
    verdict,
  };
}

/**
 * Repère une erreur nette de hero face à une mise postflop et la transforme en question de révision.
 */
export function mistakeQuestion(table: Table, seat: number, advice: CoachAdvice, action: ActionType): Question | null {
  if (table.street === 'preflop' || advice.toCall === 0) return null;
  const margin = advice.equity - advice.required;
  const isMistake = (action === 'call' && margin < -0.1) || (action === 'fold' && margin > 0.1);
  if (!isMistake) return null;
  const p = table.players[seat];
  const good = margin > 0 ? 'call' : 'fold';
  const cardsToCome = table.board.length === 3 ? 2 : 1;
  return {
    drillId: 'callfold',
    key: 'callfold:partie',
    level: 'intermediaire',
    prompt: `Partie libre, ${advice.opponents} adversaire(s) : on te mise ${advice.toCall}. Tu paies ?`,
    visual: {
      hero: p.hole.map(cardToString),
      board: table.board.map(cardToString),
      info: [
        ['Pot', String(advice.pot)],
        ['À payer', String(advice.toCall)],
      ],
    },
    options: [
      { label: 'Call', value: 'call' },
      { label: 'Fold', value: 'fold' },
    ],
    answer: good,
    explanation:
      `Équité estimée ${Math.round(advice.equity * 100)} % contre des mains aléatoires, il fallait ${Math.round(advice.required * 100)} %.` +
      (advice.outs && table.board.length < 5 ? ` ${advice.outs} outs d’amélioration (≈ ${rule24(advice.outs, cardsToCome as 1 | 2)} %).` : '') +
      ` → ${good === 'call' ? 'call' : 'fold'}.`,
  };
}
