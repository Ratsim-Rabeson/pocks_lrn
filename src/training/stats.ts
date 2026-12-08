import { load, save } from '../storage/local';
import type { Level } from './types';

export interface DayStat {
  attempts: number;
  correct: number;
  totalMs: number;
}

export interface DrillStat {
  attempts: number;
  correct: number;
  totalMs: number;
  bestStreak: number;
  byDay: Record<string, DayStat>;
  byLevel: Partial<Record<Level, { attempts: number; correct: number }>>;
}

export type Stats = Record<string, DrillStat>;

const KEY = 'pocks.stats.v1';

export const dayKey = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function loadStats(): Stats {
  return load<Stats>(KEY, {});
}

export function recordAttempt(drillId: string, level: Level, correct: boolean, ms: number, streak: number, now = Date.now()) {
  const stats = loadStats();
  const s = (stats[drillId] ??= { attempts: 0, correct: 0, totalMs: 0, bestStreak: 0, byDay: {}, byLevel: {} });
  s.attempts++;
  if (correct) s.correct++;
  s.totalMs += ms;
  s.bestStreak = Math.max(s.bestStreak, streak);
  const d = (s.byDay[dayKey(now)] ??= { attempts: 0, correct: 0, totalMs: 0 });
  d.attempts++;
  if (correct) d.correct++;
  d.totalMs += ms;
  const l = (s.byLevel[level] ??= { attempts: 0, correct: 0 });
  l.attempts++;
  if (correct) l.correct++;
  save(KEY, stats);
}

export function resetStats() {
  save(KEY, {});
}

/** Totaux par jour, tous exercices confondus, sur les n derniers jours. */
export function dailyTotals(stats: Stats, days = 14, now = Date.now()): { day: string; attempts: number; correct: number }[] {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = dayKey(now - i * 24 * 3600 * 1000);
    let attempts = 0;
    let correct = 0;
    for (const s of Object.values(stats)) {
      const d = s.byDay[day];
      if (d) {
        attempts += d.attempts;
        correct += d.correct;
      }
    }
    out.push({ day, attempts, correct });
  }
  return out;
}
