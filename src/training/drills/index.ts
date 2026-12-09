import type { Drill } from '../types';
import { callFoldDrill, combosDrill, evDrill, outsDrill, potOddsDrill, preflopEquityDrill, rule24Drill } from './math';
import { openRangeDrill, sklanskyDrill } from './memory';
import { rangeDecisionDrill, rangeNarrowDrill, rangePreflopDrill } from './ranges';
import { showdownDrill } from './reading';
import { mRatioDrill } from './tournament';
import { vocabDrill } from './vocab';

/** Pour ajouter un exercice : créer un objet Drill et l'ajouter ici. */
export const DRILLS: Drill[] = [
  outsDrill,
  rule24Drill,
  potOddsDrill,
  callFoldDrill,
  preflopEquityDrill,
  combosDrill,
  evDrill,
  sklanskyDrill,
  openRangeDrill,
  showdownDrill,
  rangePreflopDrill,
  rangeNarrowDrill,
  rangeDecisionDrill,
  mRatioDrill,
  vocabDrill,
];

export const DRILL_BY_ID: Record<string, Drill> = Object.fromEntries(DRILLS.map((d) => [d.id, d]));

export const MODULE_NAMES: Record<number, string> = {
  0: 'Vocabulaire',
  1: 'Module 1 : calcul mental',
  2: 'Module 2 : mémoire',
  3: 'Module 3 : décisions et lecture',
  4: 'Module 4 : tournois',
  5: 'Module 5 : cash game',
  6: 'Module 6 : mental et bankroll',
  7: 'Module 7 : modes de jeu',
};
