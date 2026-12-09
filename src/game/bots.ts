import { Rng, defaultRng } from '../engine/cards';
import { equityVsRandom, equityVsRanges } from '../engine/equity';
import { HAND_PERCENTILE, classOf } from '../engine/hands';
import { estimateRange } from './rangeModel';
import type { Action, Table } from './table';

/**
 * Adversaires virtuels. Chaque profil reprend un style décrit dans le programme :
 * serré-agressif, large-passif, maniaque, équilibré (inspiré du jeu GTO).
 * Le niveau (1 à 3) règle la précision : bruit dans l'estimation, respect des pot odds, position,
 * et lecture des ranges après le flop (1 : mains aléatoires, 2 : ranges préflop, 3 : ranges suivies à chaque tour).
 */
export type BotStyle = 'tag' | 'lap' | 'maniac' | 'gto';
export type BotLevel = 1 | 2 | 3;

export interface BotProfile {
  style: BotStyle;
  level: BotLevel;
}

interface StyleParams {
  /** Part des mains jouées préflop (VPIP visé). */
  vpip: number;
  /** Probabilité de relancer plutôt que suivre avec une main jouable. */
  aggression: number;
  /** Fréquence de bluff quand personne n'a misé. */
  bluff: number;
  /** Tendance à payer au-delà des pot odds (station de call). */
  stickiness: number;
}

export const STYLE_PARAMS: Record<BotStyle, StyleParams> = {
  tag: { vpip: 0.22, aggression: 0.7, bluff: 0.12, stickiness: 0 },
  lap: { vpip: 0.45, aggression: 0.15, bluff: 0.03, stickiness: 0.12 },
  maniac: { vpip: 0.6, aggression: 0.85, bluff: 0.35, stickiness: 0.05 },
  gto: { vpip: 0.27, aggression: 0.55, bluff: 0.2, stickiness: 0 },
};

export const STYLE_NAMES_FR: Record<BotStyle, string> = {
  tag: 'Serré-agressif',
  lap: 'Large-passif',
  maniac: 'Maniaque',
  gto: 'Équilibré (GTO)',
};

const ITERATIONS: Record<BotLevel, number> = { 1: 150, 2: 350, 3: 700 };
const NOISE: Record<BotLevel, number> = { 1: 0.15, 2: 0.07, 3: 0.03 };

function roundTo(amount: number, unit: number) {
  return Math.max(unit, Math.round(amount / unit) * unit);
}

/** Position relative au bouton : 0 = bouton, plus c'est grand, plus on parle tôt. */
function positionFactor(table: Table, seat: number): number {
  const alive = table.activePlayers().map((p) => p.seat);
  const n = alive.length;
  const idxBtn = alive.indexOf(table.button);
  const idx = alive.indexOf(seat);
  const fromButton = (idxBtn - idx + n) % n; // 0 bouton, 1 cutoff...
  return 1 - Math.min(fromButton, 5) / 8; // 1 au bouton, ~0.4 en début de parole
}

export function decide(table: Table, seat: number, profile: BotProfile, rng: Rng = defaultRng): Action {
  const p = table.players[seat];
  const legal = table.legalActions(seat);
  const params = STYLE_PARAMS[profile.style];
  const bb = table.config.bigBlind;
  const pot = table.pot;
  const opponents = table.inHand().length - 1;
  const noise = (rng() * 2 - 1) * NOISE[profile.level];

  if (table.street === 'preflop') {
    const pct = HAND_PERCENTILE[classOf(p.hole[0], p.hole[1])];
    const posBonus = profile.level >= 2 ? positionFactor(table, seat) : 0.75;
    const facingRaise = table.currentBet > bb;
    let threshold = params.vpip * (0.6 + 0.6 * posBonus);
    if (facingRaise) threshold *= table.currentBet > 4 * bb ? 0.3 : 0.55;
    const strength = pct + noise;
    if (strength > threshold) {
      return legal.canCheck ? { type: 'check' } : { type: 'fold' };
    }
    const premium = strength < threshold * 0.35;
    const wantsRaise = premium || rng() < params.aggression * (facingRaise ? 0.4 : 0.8);
    if (wantsRaise && legal.canRaise) {
      const target = facingRaise ? table.currentBet * 3 : bb * (2.5 + (table.players.filter((o) => o.bet === bb && o.seat !== seat).length > 1 ? 1 : 0));
      return { type: 'raise', amount: Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, roundTo(target, bb / 2))) };
    }
    if (legal.canCheck) return { type: 'check' };
    // Ne pas payer un tapis énorme avec une main moyenne
    if (legal.toCall > p.stack * 0.5 && !premium && strength > threshold * 0.5) return { type: 'fold' };
    return { type: 'call', speed: premium && facingRaise ? 'snap' : undefined };
  }

  // Postflop : équité contre des mains aléatoires (niveau 1) ou contre les ranges estimées des adversaires.
  const readsRanges = profile.level >= 2;
  const eqRaw = readsRanges
    ? equityVsRanges(
        p.hole,
        table.board,
        table.inHand().filter((o) => o.seat !== seat).map((o) => estimateRange(table, o.seat, { postflop: profile.level === 3 })),
        ITERATIONS[profile.level],
        rng,
      )
    : equityVsRandom(p.hole, table.board, opponents, ITERATIONS[profile.level], rng);
  const eq = Math.min(1, Math.max(0, eqRaw + noise));
  // Contre une range, l'équité est plus basse que contre des mains aléatoires : seuils de valeur abaissés.
  const strongThreshold = readsRanges ? (opponents > 1 ? 0.45 : 0.6) : opponents > 1 ? 0.55 : 0.68;

  if (legal.canCheck) {
    if (eq > strongThreshold && rng() < 0.4 + params.aggression * 0.5 && legal.canRaise) {
      return betSize(table, seat, pot, eq > 0.85 ? 0.75 : 0.6, rng);
    }
    if (eq < 0.35 && rng() < params.bluff && legal.canRaise) {
      return betSize(table, seat, pot, 0.5, rng);
    }
    return { type: 'check' };
  }

  const required = legal.toCall / (pot + legal.toCall);
  // Niveau 1 : regarde peu les pot odds, réagit surtout à sa main.
  const threshold = profile.level === 1 ? Math.min(required, 0.3) + 0.05 : required + (profile.level === 3 ? 0.02 : 0);
  if (eq > strongThreshold + 0.1 && legal.canRaise && rng() < params.aggression) {
    const target = table.currentBet * 2.5 + pot * 0.3;
    return { type: 'raise', amount: Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, roundTo(target, bb))) };
  }
  if (eq + params.stickiness >= threshold) {
    // Main très forte : le bot paie sans réfléchir (snap call) ; décision limite : il "tanke".
    const speed = eq > 0.8 ? 'snap' : Math.abs(eq - threshold) < 0.03 && rng() < 0.5 ? 'tank' : undefined;
    return { type: 'call', speed };
  }
  // Bluff-relance occasionnel des joueurs agressifs
  if (legal.canRaise && rng() < params.bluff * 0.25 && table.street !== 'river') {
    return { type: 'raise', amount: Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, roundTo(table.currentBet * 3, bb))) };
  }
  return { type: 'fold' };
}

function betSize(table: Table, seat: number, pot: number, frac: number, rng: Rng): Action {
  const legal = table.legalActions(seat);
  const bb = table.config.bigBlind;
  const jitter = 0.85 + rng() * 0.3;
  const target = roundTo(pot * frac * jitter, bb / 2);
  return { type: 'bet', amount: Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, target)) };
}
