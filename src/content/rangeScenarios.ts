import { HandClass, parseRange } from '../engine/hands';
import { RFI_6MAX } from './ranges';

/**
 * Situations préflop pour les exercices de lecture de range (6 joueurs, 100 blindes).
 * Ranges simplifiées et arrondies à partir des sorties de solvers : les fréquences mixtes sont tranchées.
 */
export interface RangeScenario {
  id: string;
  /** Ce qu'a fait l'adversaire. */
  label: string;
  /** Où tu es dans le coup. */
  heroSpot: string;
  range: Set<HandClass>;
  /** Ce qu'il faut retenir de cette range. */
  takeaway: string;
}

export const RANGE_SCENARIOS: RangeScenario[] = [
  {
    id: 'rfi-UTG',
    label: 'Il ouvre UTG',
    heroSpot: 'Tu es au bouton',
    range: RFI_6MAX.UTG,
    takeaway: 'Ouverture UTG : la range la plus serrée de la table, grosses paires et Broadways.',
  },
  {
    id: 'rfi-CO',
    label: 'Il ouvre au cutoff',
    heroSpot: 'Tu es au bouton',
    range: RFI_6MAX.CO,
    takeaway: 'Au cutoff, la range s’élargit : toutes les paires, beaucoup d’assorties.',
  },
  {
    id: 'rfi-BTN',
    label: 'Il ouvre au bouton',
    heroSpot: 'Tu es en grosse blinde',
    range: RFI_6MAX.BTN,
    takeaway: 'Au bouton, près de la moitié des mains : ne lui prête pas toujours une grosse main.',
  },
  {
    id: 'bbdefend-BTN',
    label: 'Il paie ton ouverture depuis la grosse blinde',
    heroSpot: 'Tu as ouvert au bouton',
    range: parseRange(
      '22-99, A2s-AJs, K2s-KJs, Q2s-QJs, J4s-JTs, T6s-T9s, 96s+, 85s+, 74s+, 63s+, 52s+, 42s+, 32s, ' +
        'A2o-AJo, K5o-KJo, Q8o-QJo, J8o-JTo, T8o+, 97o+, 87o, 76o',
    ),
    takeaway: 'Défense de grosse blinde : très large et plafonnée, ses TT+ et AQ+ auraient fait 3-bet.',
  },
  {
    id: '3bet-BTN-vs-CO',
    label: 'Il fait 3-bet au bouton sur ton ouverture',
    heroSpot: 'Tu as ouvert au cutoff',
    range: parseRange('TT+, AJs+, KQs, AQo+, A5s-A4s, 76s, 65s'),
    takeaway: 'Range de 3-bet polarisée : des mains premium et quelques bluffs assortis (A5s, A4s, 76s, 65s).',
  },
  {
    id: 'flat-BTN-vs-UTG',
    label: 'Il paie (flat) ton ouverture au bouton',
    heroSpot: 'Tu as ouvert UTG',
    range: parseRange('22-JJ, ATs-AQs, KJs-KQs, QJs, JTs, T9s, 98s, 87s, 76s, AQo'),
    takeaway: 'Le flat d’un bon joueur est plafonné : presque jamais AA, KK ou AK, qu’il aurait relancés.',
  },
];

export const SCENARIO_BY_ID: Record<string, RangeScenario> = Object.fromEntries(RANGE_SCENARIOS.map((s) => [s.id, s]));

/** Mains « valeur » de référence pour l'exercice de retrait de cartes (blockers). */
export const PREMIUM: Set<HandClass> = parseRange('AA, KK, QQ, AKs, AKo');
