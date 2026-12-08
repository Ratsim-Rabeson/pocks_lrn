import { load, save } from '../storage/local';
import type { Question } from './types';

/**
 * Répétition espacée (système de Leitner).
 * Une question ratée ou trop lente entre en boîte 0 (à revoir tout de suite).
 * Chaque bonne réponse en révision la fait monter d'une boîte ; une erreur la renvoie en boîte 0.
 * Au-delà de la dernière boîte, la question est considérée comme acquise et sort de la file.
 */
export const BOX_INTERVALS_DAYS = [0, 1, 3, 7, 16, 35];
const DAY = 24 * 3600 * 1000;
const KEY = 'pocks.srs.v1';
const MAX_ITEMS = 500;

export interface ReviewItem {
  id: string;
  question: Question;
  box: number;
  due: number;
  lapses: number;
  addedAt: number;
}

export function loadQueue(): ReviewItem[] {
  return load<ReviewItem[]>(KEY, []);
}

function saveQueue(items: ReviewItem[]) {
  save(KEY, items.slice(-MAX_ITEMS));
}

function idOf(q: Question): string {
  return `${q.drillId}|${q.prompt}|${JSON.stringify(q.visual ?? {})}`;
}

export type Outcome = 'correct' | 'slow' | 'wrong';

/** Enregistre le résultat d'une question (nouvelle ou en révision). */
export function recordOutcome(q: Question, outcome: Outcome, now = Date.now()): void {
  const items = loadQueue();
  const id = idOf(q);
  const existing = items.find((i) => i.id === id);
  if (!existing) {
    if (outcome !== 'correct') items.push({ id, question: q, box: 0, due: now, lapses: 1, addedAt: now });
    saveQueue(items);
    return;
  }
  if (outcome === 'wrong') {
    existing.box = 0;
    existing.lapses++;
    existing.due = now;
  } else if (outcome === 'slow') {
    existing.due = now + BOX_INTERVALS_DAYS[existing.box] * DAY;
  } else {
    existing.box++;
    if (existing.box >= BOX_INTERVALS_DAYS.length) {
      items.splice(items.indexOf(existing), 1);
    } else {
      existing.due = now + BOX_INTERVALS_DAYS[existing.box] * DAY;
    }
  }
  saveQueue(items);
}

export function dueItems(drillId?: string, now = Date.now()): ReviewItem[] {
  return loadQueue()
    .filter((i) => i.due <= now && (!drillId || i.question.drillId === drillId))
    .sort((a, b) => a.due - b.due);
}

/** Ajoute directement une question à revoir (ex. erreur repérée par le coach en partie). */
export function addToReview(q: Question, now = Date.now()): void {
  recordOutcome(q, 'wrong', now);
}

export function clearQueue(): void {
  saveQueue([]);
}
