import type { Rng } from '../engine/cards';

export type Level = 'debutant' | 'intermediaire' | 'avance';

export const LEVELS: Level[] = ['debutant', 'intermediaire', 'avance'];
export const LEVEL_NAMES: Record<Level, string> = {
  debutant: 'Débutant',
  intermediaire: 'Intermédiaire',
  avance: 'Avancé',
};

/** Une range affichée en grille 13x13 : part de chaque classe encore présente (0..1). */
export interface RangeVisual {
  label: string;
  weights: Record<string, number>;
  /** 'after' : la grille n'apparaît qu'une fois la réponse donnée (sinon elle la trahirait). */
  reveal: 'before' | 'after';
}

/** Données affichées par la table visuelle d'une question (cartes en texte "As"). */
export interface QuestionVisual {
  hero?: string[];
  villain?: string[];
  board?: string[];
  /** Libellés/valeurs affichés en pastilles (pot, mise, position...). */
  info?: [string, string][];
  ranges?: RangeVisual[];
}

export interface Option {
  label: string;
  value: string;
}

/** Une question est un objet JSON pur : elle peut être stockée telle quelle pour la révision. */
export interface Question {
  drillId: string;
  /** Clé de concept (sert aux statistiques et à la répétition espacée). */
  key: string;
  prompt: string;
  visual?: QuestionVisual;
  options: Option[];
  answer: string;
  explanation: string;
  level: Level;
}

export interface Drill {
  id: string;
  module: number;
  title: string;
  short: string;
  /** Identifiant de la fiche de leçon associée. */
  lessonId: string;
  generate(level: Level, rng: Rng): Question;
  /** Temps accordé par question, en secondes (0 = pas de chrono). */
  timeLimit(level: Level): number;
}
