import { dayKey, weekStartKey } from './dates.ts';
import { questionPoints } from './scoring.ts';
import type { Attempt, Question } from './types.ts';

/** Label yang ditampilkan di peringkat: nama panggilan jika diizinkan, selain itu inisial ("Bintang Surya" -> "B. S."). */
export function displayLabel(name: string, showName: boolean): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) return '?';
  if (showName) return clean.slice(0, 24);
  const initials = clean
    .split(' ')
    .slice(0, 3)
    .map((w) => Array.from(w)[0]?.toUpperCase() ?? '')
    .filter(Boolean);
  return initials.map((c) => `${c}.`).join(' ');
}

export interface WeeklyPoints {
  weekStart: string;
  questionPoints: number;
  activeDays: number;
  bonus: number;
  total: number;
}

export const DAILY_BONUS = 20;
export const MAX_BONUS_DAYS = 7;

/**
 * Poin pekanan. Anti-"farming": satu soal hanya dihitung sekali per pekan dengan poin terbaiknya,
 * sehingga mengulang soal yang sama tidak menambah poin. Bonus konsistensi: 20 poin per hari aktif.
 */
export function weeklyPoints(attempts: Attempt[], byId: Record<string, Question>, now: number): WeeklyPoints {
  const week = weekStartKey(now);
  const best = new Map<string, number>();
  const days = new Set<string>();
  for (const at of attempts) {
    if (weekStartKey(at.finishedAt) !== week) continue;
    let counted = false;
    for (const a of at.answers) {
      const q = byId[a.qid];
      if (!q || a.credit <= 0) continue;
      const pts = questionPoints(q, a.credit);
      if (pts > (best.get(a.qid) ?? 0)) best.set(a.qid, pts);
      counted = true;
    }
    if (counted) days.add(dayKey(at.finishedAt));
  }
  let qp = 0;
  for (const v of best.values()) qp += v;
  const bonus = Math.min(days.size, MAX_BONUS_DAYS) * DAILY_BONUS;
  return { weekStart: week, questionPoints: qp, activeDays: days.size, bonus, total: qp + bonus };
}
