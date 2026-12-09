import { choose, hitProbability, rule24 } from '../engine/odds';

/**
 * Textes des tooltips de calcul (la formule avec les vrais chiffres, puis le sens),
 * partagés par les exercices et le coach. Ils passent dans calc() : ni `|`, ni accolades doubles.
 */

const f1 = (x: number) => x.toFixed(1);
const int = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Règle du 2 et du 4. */
export function howRule24(outs: number, cardsToCome: 1 | 2, corrected = false): string {
  if (cardsToCome === 1) {
    return `Règle du 2 (une carte à venir) : ${outs} outs × 2 = ${outs * 2} %.\nChaque out a un peu plus de 2 % de chances de sortir.`;
  }
  if (corrected && outs > 8) {
    return (
      `Règle du 4 corrigée : ${outs} × 4 − (${outs} − 8) = ${rule24(outs, 2, true)} %.\n` +
      'Au-delà de 8 outs, la règle du 4 surestime : on retire 1 point par out au-delà de 8.'
    );
  }
  return `Règle du 4 (deux cartes à venir) : ${outs} outs × 4 = ${outs * 4} %.\nRaccourci de tête, proche du calcul exact jusqu’à 8 outs environ.`;
}

/**
 * Probabilité exacte de toucher un out. `villainKnown` : les cartes adverses sont visibles
 * (elles ne font plus partie des cartes inconnues).
 */
export function howHit(outs: number, boardLen: number, villainKnown: boolean, cardsToCome: 1 | 2): string {
  const unseen = 52 - 2 - (villainKnown ? 2 : 0) - boardLen;
  const deck = `Cartes inconnues : 52 − 2 (tes cartes)${villainKnown ? ' − 2 (les siennes)' : ''} − ${boardLen} (board) = ${unseen}.`;
  const p = 100 * hitProbability(outs, unseen, cardsToCome);
  if (cardsToCome === 1) return `${deck}\n${outs} outs sur ${unseen} cartes : ${outs} / ${unseen} = ${f1(p)} %.`;
  const miss = 100 - p;
  return (
    `${deck}\nChance de rater deux fois : ${unseen - outs}/${unseen} × ${unseen - outs - 1}/${unseen - 1} = ${f1(miss)} %.\n` +
    `Toucher au moins une fois : 100 − ${f1(miss)} = ${f1(p)} %.`
  );
}

/** Équité minimale pour payer. */
export function howRequired(toCall: number, finalPot: number): string {
  const r = f1((100 * toCall) / finalPot);
  return `Tu paies ${toCall} pour un pot final de ${finalPot} : ${toCall} / ${finalPot} = ${r} %.\nPayer est rentable si tu gagnes le coup au moins ${r} % du temps.`;
}

/** Cote du pot, en « x contre 1 ». */
export function howOdds(toCall: number, finalPot: number): string {
  return `Ce que tu peux gagner contre ce que tu paies : (${finalPot} − ${toCall}) / ${toCall} = ${f1((finalPot - toCall) / toCall)} contre 1.`;
}

/** Espérance d'un call. */
export function howEV(equity: number, finalPot: number, toCall: number): string {
  const ev = equity * finalPot - toCall;
  return (
    `EV = équité × pot final − mise = ${f1(equity * 100)} % × ${finalPot} − ${toCall} = ${ev >= 0 ? '+' : ''}${f1(ev)}.\n` +
    'C’est le gain moyen par call si tu rejouais ce coup un très grand nombre de fois.'
  );
}

/** Cartes encore inconnues quand les deux mains sont visibles. */
function unseenKnown(boardLen: number): string {
  return `Cartes inconnues : 52 − 2 (tes cartes) − 2 (les siennes) − ${boardLen} (board) = ${52 - 4 - boardLen}.`;
}

/**
 * Équité exacte entre deux mains connues, board de 3 ou 4 cartes, hero derrière.
 * Au turn, l'équité se lit directement sur les outs : (outs + égalités × ½) / rivers possibles.
 */
export function howEquityExact(boardLen: number, outs: number, ties = 0): string {
  const remaining = 52 - 4 - boardLen;
  if (boardLen === 4) {
    const losses = remaining - outs - ties;
    const result = f1((100 * (outs + ties / 2)) / remaining);
    const split =
      ties > 0
        ? `Tes ${outs} outs gagnent (1), ${ties} river${ties > 1 ? 's' : ''} donne${ties > 1 ? 'nt' : ''} l’égalité (½), les ${losses} autres perdent (0) : ` +
          `(${outs} + ${ties} × ½) / ${remaining} = ${result} %.`
        : `Tes ${outs} outs gagnent, les ${losses} autres rivers le laissent devant : ${outs} / ${remaining} = ${result} %.`;
    return `${unseenKnown(boardLen)} Ce sont les ${remaining} rivers possibles.\n${split}`;
  }
  return (
    `${unseenKnown(boardLen)} Deux cartes à venir : ${remaining} × ${remaining - 1} / 2 = ${(remaining * (remaining - 1)) / 2} combinaisons turn + river, toutes jouées (victoire 1, égalité ½).\n` +
    `Plus précis que tes ${outs} outs × 4 : le calcul compte aussi les tirages qui demandent deux cartes, les égalités et les cartes qui l’améliorent lui.`
  );
}

/** Marge d'erreur (à 95 %) d'une simulation de `n` donnes autour de l'équité `p`. */
function margin(p: number, n: number): string {
  return f1(196 * Math.sqrt((p * (1 - p)) / n));
}

/** Simulation du coach : nombre de donnes, définition de l'équité, marge d'erreur. */
export function howSimulation(equity: number, iterations: number): string {
  return (
    `Simulation : ${int(iterations)} donnes ; l’équité est la part moyenne du pot gagnée (égalité partagée). ` +
    `Marge d’erreur : environ ± ${margin(equity, iterations)} points.`
  );
}

/** Équité préflop simulée sur des boards tirés au hasard (deux mains visibles, aucune carte au board). */
export function howEquitySimulated(equity: number, iterations: number): string {
  return (
    `Cartes inconnues : 52 − 4 (vos deux mains) = 48, dont 5 vont sortir : ${int(choose(48, 5))} boards possibles, trop pour un calcul de tête.\n` +
    `Simulation : ${int(iterations)} de ces boards tirés au hasard ; on compte la part des pots gagnés (égalité = ½).\n` +
    `Marge d’erreur : environ ± ${margin(equity, iterations)} point.`
  );
}

/** Équité exacte contre une range où chaque combo pèse autant (turn ou river). */
export function howEquityVsRange(combos: number, boardLen: number): string {
  const runout = boardLen === 4 ? 'toutes les rivers possibles sont jouées' : 'on compare les deux mains sur ce board';
  return `Calcul exact : pour chacun de ses ${combos} combos, ${runout} (victoire 1, égalité ½).\nL’équité est la moyenne sur tous ses combos.`;
}

/** Équité du coach en partie : simulation contre des mains aléatoires ou contre des ranges estimées. */
export function howEquityCoach(
  equity: number,
  iterations: number,
  hand: string,
  opponents: number,
  ranges: { name: string; percent: number }[],
): string {
  const against = ranges.length
    ? `Chaque adversaire reçoit une main tirée dans sa range estimée d’après ses actions :\n` +
      ranges.map((r) => `${r.name} ≈ ${Math.max(1, Math.round(r.percent * 100))} % des mains`).join('\n')
    : `Tes ${hand} contre ${opponents} main${opponents > 1 ? 's' : ''} aléatoire${opponents > 1 ? 's' : ''}.`;
  return (
    `Simulation : ${int(iterations)} donnes. ${against}\n` +
    `Équité = part moyenne du pot gagnée (égalité partagée). Marge d’erreur : environ ± ${margin(equity, iterations)} points.`
  );
}

/** Part des mains de départ couverte par une range. */
export function howRangePercent(combos: number): string {
  return `${combos} combinaisons dans la range / 1326 mains de départ possibles = ${f1((100 * combos) / 1326)} %.\n(1326 = 52 × 51 / 2 façons de recevoir deux cartes.)`;
}

/** Part de sa range qui bat hero. */
export function howShareAhead(ahead: number, total: number): string {
  return `Ta main comparée à chacun de ses combos sur ce board : ${ahead} te battent sur ${total}.\n${ahead} / ${total} = ${f1((100 * ahead) / total)} %.`;
}
