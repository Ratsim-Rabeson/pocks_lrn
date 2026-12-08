import { HandClass, parseRange } from '../engine/hands';

/**
 * Ranges d'ouverture (raise first in) en 6 joueurs, 100 blindes, cash game.
 * Approximation simplifiée et arrondie des ranges de solvers (PioSOLVER, GTO Wizard) :
 * les mains en fréquence mixte sont tranchées. À affiner au fil du projet.
 */
export const POSITIONS_6MAX = ['UTG', 'HJ', 'CO', 'BTN', 'SB'] as const;
export type Position6 = (typeof POSITIONS_6MAX)[number];

export const POSITION_NAMES_FR: Record<Position6, string> = {
  UTG: 'UTG (premier de parole)',
  HJ: 'Hijack',
  CO: 'Cutoff',
  BTN: 'Bouton',
  SB: 'Petite blinde',
};

const RFI_TEXT: Record<Position6, string> = {
  UTG: '55+, A2s+, KTs+, QTs+, JTs, T9s, 98s, 87s, AJo+, KQo',
  HJ: '33+, A2s+, K8s+, Q9s+, J9s+, T8s+, 97s+, 86s+, 76s, 65s, ATo+, KJo+, QJo',
  CO: '22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 75s+, 64s+, 54s, A8o+, KTo+, QTo+, JTo',
  BTN: '22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K8o+, Q9o+, J9o+, T8o+, 98o',
  SB: '22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 64s+, 54s, A2o+, K9o+, Q9o+, J9o+, T9o',
};

export const RFI_6MAX: Record<Position6, Set<HandClass>> = Object.fromEntries(
  POSITIONS_6MAX.map((p) => [p, parseRange(RFI_TEXT[p])]),
) as Record<Position6, Set<HandClass>>;

/**
 * Groupes de Sklansky-Malmuth ("Hold'em Poker for Advanced Players").
 * Groupe 1 = le meilleur. Les mains absentes sont "à jeter" (groupe 9).
 */
const SKLANSKY_TEXT: string[] = [
  'AA, KK, QQ, JJ, AKs',
  'TT, AQs, AJs, KQs, AKo',
  '99, JTs, QJs, KJs, ATs, AQo',
  'T9s, KQo, 88, QTs, 98s, J9s, AJo, KTs',
  '77, 87s, Q9s, T8s, KJo, QJo, JTo, 76s, 97s, A9s, A8s, A7s, A6s, A5s, A4s, A3s, A2s, 65s',
  '66, ATo, 55, 86s, KTo, QTo, 54s, K9s, J8s, 75s',
  '44, J9o, 64s, T9o, 53s, 33, 98o, 43s, 22, K8s, K7s, K6s, K5s, K4s, K3s, K2s, T7s, Q8s',
  '87o, A9o, Q9o, 76o, 42s, 32s, 96s, 85s, J8o, J7s, 65o, 54o, 74s, K9o, T8o',
];

export const SKLANSKY_GROUP: Record<HandClass, number> = (() => {
  const out: Record<string, number> = {};
  SKLANSKY_TEXT.forEach((txt, i) => {
    for (const hc of parseRange(txt)) out[hc] = i + 1;
  });
  return out;
})();

export function sklanskyGroup(hc: HandClass): number {
  return SKLANSKY_GROUP[hc] ?? 9;
}

export type SklanskyTier = 'premium' | 'forte' | 'jouable' | 'marginale' | 'jeter';

export function sklanskyTier(group: number): SklanskyTier {
  if (group <= 2) return 'premium';
  if (group <= 4) return 'forte';
  if (group <= 6) return 'jouable';
  if (group <= 8) return 'marginale';
  return 'jeter';
}

export const TIER_LABELS: Record<SklanskyTier, string> = {
  premium: 'Premium (groupes 1-2)',
  forte: 'Forte (groupes 3-4)',
  jouable: 'Jouable (groupes 5-6)',
  marginale: 'Marginale (groupes 7-8)',
  jeter: 'À jeter',
};
