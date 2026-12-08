import { Rng, shuffle } from '../engine/cards';
import type { Option } from './types';

/**
 * Construit 4 choix numériques autour de la bonne réponse, espacés de `step`,
 * en restant dans [min, max]. La bonne réponse n'est pas toujours au milieu.
 */
export function numericOptions(
  correct: number,
  step: number,
  rng: Rng,
  fmt: (n: number) => string = String,
  min = 0,
  max = Infinity,
  count = 4,
): { options: Option[]; answer: string } {
  let offset = Math.floor(rng() * count);
  while (offset > 0 && correct - offset * step < min) offset--;
  while (offset < count - 1 && correct + (count - 1 - offset) * step > max && correct - (offset + 1) * step >= min) offset++;
  const sorted: number[] = [];
  for (let i = 0; i < count; i++) {
    const v = round(correct + (i - offset) * step);
    if (v >= min && v <= max) sorted.push(v);
  }
  return {
    options: sorted.map((v) => ({ label: fmt(v), value: String(v) })),
    answer: String(round(correct)),
  };
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export function shuffledOptions(labels: [string, string][], rng: Rng): Option[] {
  return shuffle(labels.map(([value, label]) => ({ value, label })), rng);
}

export const pct = (n: number) => `${Math.round(n)} %`;
