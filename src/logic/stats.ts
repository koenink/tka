import { addDays, dayKey, daysBetween, weekStartKey } from './dates.ts';
import { isEmptySelection } from './scoring.ts';
import type { Attempt, Bank, Question, SubjectCode } from './types.ts';

export interface QuestionHistory {
  seen: number;
  lastCorrect: boolean;
  lastAt: number;
  bestCredit: number;
}

/** Riwayat per soal. Jawaban kosong tidak dihitung sebagai "pernah dikerjakan". */
export function questionHistory(attempts: Attempt[]): Record<string, QuestionHistory> {
  const out: Record<string, QuestionHistory> = {};
  const sorted = attempts.slice().sort((a, b) => a.finishedAt - b.finishedAt);
  for (const at of sorted) {
    for (const a of at.answers) {
      if (isEmptySelection(a.selected)) continue;
      const prev = out[a.qid];
      out[a.qid] = {
        seen: (prev?.seen ?? 0) + 1,
        lastCorrect: a.correct,
        lastAt: at.finishedAt,
        bestCredit: Math.max(prev?.bestCredit ?? 0, a.credit),
      };
    }
  }
  return out;
}

export interface ChapterProgress {
  total: number;
  answered: number;
  mastered: number;
}

export function chapterProgress(attempts: Attempt[], questions: Question[], chapterId: string): ChapterProgress {
  const inChapter = questions.filter((q) => q.chapter === chapterId);
  const ids = new Set(inChapter.map((q) => q.id));
  const answered = new Set<string>();
  const mastered = new Set<string>();
  for (const at of attempts) {
    for (const a of at.answers) {
      if (!ids.has(a.qid) || isEmptySelection(a.selected)) continue;
      answered.add(a.qid);
      if (a.correct) mastered.add(a.qid);
    }
  }
  return { total: inChapter.length, answered: answered.size, mastered: mastered.size };
}

export interface SubjectProgress {
  total: number;
  answered: number;
  mastered: number;
}

export function subjectProgress(attempts: Attempt[], questions: Question[], subject: SubjectCode, grade: number): SubjectProgress {
  const inSubject = questions.filter((q) => q.subject === subject && q.grade === grade);
  const ids = new Set(inSubject.map((q) => q.id));
  const answered = new Set<string>();
  const mastered = new Set<string>();
  for (const at of attempts) {
    for (const a of at.answers) {
      if (!ids.has(a.qid) || isEmptySelection(a.selected)) continue;
      answered.add(a.qid);
      if (a.correct) mastered.add(a.qid);
    }
  }
  return { total: inSubject.length, answered: answered.size, mastered: mastered.size };
}

export interface CompetencyStat {
  competency: string;
  chapter: string;
  subject: SubjectCode;
  answered: number;
  /** 0..1, rata-rata kredit */
  accuracy: number;
}

export function competencyStats(attempts: Attempt[], byId: Record<string, Question>, subject?: SubjectCode): CompetencyStat[] {
  const map = new Map<string, { chapter: string; subject: SubjectCode; n: number; credit: number }>();
  for (const at of attempts) {
    for (const a of at.answers) {
      if (isEmptySelection(a.selected)) continue;
      const q = byId[a.qid];
      if (!q || (subject && q.subject !== subject)) continue;
      const cur = map.get(q.competency) ?? { chapter: q.chapter, subject: q.subject, n: 0, credit: 0 };
      cur.n++;
      cur.credit += a.credit;
      map.set(q.competency, cur);
    }
  }
  return [...map.entries()].map(([competency, v]) => ({
    competency,
    chapter: v.chapter,
    subject: v.subject,
    answered: v.n,
    accuracy: v.credit / v.n,
  }));
}

export function strongestAndWeakest(
  stats: CompetencyStat[],
  minAnswered = 3,
): { strongest: CompetencyStat | null; weakest: CompetencyStat | null } {
  const eligible = stats.filter((s) => s.answered >= minAnswered);
  if (eligible.length === 0) return { strongest: null, weakest: null };
  const sorted = eligible.slice().sort((a, b) => b.accuracy - a.accuracy || b.answered - a.answered);
  const strongest = sorted[0];
  const weakestCandidate = sorted[sorted.length - 1];
  const weakest = weakestCandidate.competency !== strongest.competency && weakestCandidate.accuracy < 1 ? weakestCandidate : null;
  return { strongest, weakest };
}

export interface Overview {
  sessions: number;
  answered: number;
  /** 0..1, proporsi jawaban yang sepenuhnya benar */
  accuracy: number;
  avgTimeSec: number;
}

export function overview(attempts: Attempt[], subject?: SubjectCode): Overview {
  let answered = 0;
  let correct = 0;
  let time = 0;
  let sessions = 0;
  for (const at of attempts) {
    if (subject && at.subject !== subject && at.subject !== 'ALL') continue;
    let counted = false;
    for (const a of at.answers) {
      if (isEmptySelection(a.selected)) continue;
      answered++;
      time += a.timeSec;
      if (a.correct) correct++;
      counted = true;
    }
    if (counted) sessions++;
  }
  return {
    sessions,
    answered,
    accuracy: answered ? correct / answered : 0,
    avgTimeSec: answered ? Math.round(time / answered) : 0,
  };
}

export interface WeekPoint {
  weekStart: string;
  avgScore: number | null;
  count: number;
}

/** Rata-rata skor per pekan untuk `weeks` pekan terakhir (urut dari yang tertua). */
export function weeklyTrend(attempts: Attempt[], now: number, weeks = 6, subject?: SubjectCode): WeekPoint[] {
  const thisWeek = weekStartKey(now);
  const keys: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) keys.push(addDays(thisWeek, -7 * i));
  const buckets = new Map<string, number[]>(keys.map((k) => [k, []]));
  for (const at of attempts) {
    if (subject && at.subject !== subject && at.subject !== 'ALL') continue;
    const k = weekStartKey(at.finishedAt);
    buckets.get(k)?.push(at.score);
  }
  return keys.map((weekStart) => {
    const arr = buckets.get(weekStart) ?? [];
    return {
      weekStart,
      avgScore: arr.length ? Math.round((arr.reduce((s, x) => s + x, 0) / arr.length) * 10) / 10 : null,
      count: arr.length,
    };
  });
}

function activeDayKeys(attempts: Attempt[]): string[] {
  return [...new Set(attempts.map((a) => dayKey(a.finishedAt)))].sort();
}

/** Hari beruntun saat ini. Tetap hidup jika kemarin aktif tetapi hari ini belum. */
export function currentStreak(attempts: Attempt[], now: number): number {
  const set = new Set(activeDayKeys(attempts));
  const today = dayKey(now);
  let cursor = set.has(today) ? today : addDays(today, -1);
  if (!set.has(cursor)) return 0;
  let n = 0;
  while (set.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function longestStreak(attempts: Attempt[]): number {
  const keys = activeDayKeys(attempts);
  let best = 0;
  let run = 0;
  for (let i = 0; i < keys.length; i++) {
    run = i > 0 && daysBetween(keys[i - 1], keys[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** Jumlah soal yang dijawab hari ini. */
export function answeredToday(attempts: Attempt[], now: number): number {
  const today = dayKey(now);
  let n = 0;
  for (const at of attempts) {
    if (dayKey(at.finishedAt) !== today) continue;
    for (const a of at.answers) if (!isEmptySelection(a.selected)) n++;
  }
  return n;
}

export interface Recommendation {
  chapterId: string;
  reason: 'weak' | 'unfinished' | 'start';
}

/** Saran bab berikutnya: bab dengan akurasi terendah (minimal 3 jawaban) atau bab pertama yang belum selesai. */
export function recommendChapter(bank: Bank, grade: number, subjects: SubjectCode[], attempts: Attempt[]): Recommendation | null {
  const chapters = bank.chapters.filter((c) => c.grade === grade && subjects.includes(c.subject));
  if (chapters.length === 0) return null;
  const stats = competencyStats(attempts, bank.byId);
  const perChapter = new Map<string, { n: number; credit: number }>();
  for (const s of stats) {
    const cur = perChapter.get(s.chapter) ?? { n: 0, credit: 0 };
    cur.n += s.answered;
    cur.credit += s.accuracy * s.answered;
    perChapter.set(s.chapter, cur);
  }
  let weak: { id: string; acc: number } | null = null;
  for (const c of chapters) {
    const v = perChapter.get(c.id);
    if (!v || v.n < 3) continue;
    const acc = v.credit / v.n;
    if (acc < 0.7 && (!weak || acc < weak.acc)) weak = { id: c.id, acc };
  }
  if (weak) return { chapterId: weak.id, reason: 'weak' };
  for (const c of chapters) {
    const p = chapterProgress(attempts, bank.questions, c.id);
    if (p.answered < p.total) return { chapterId: c.id, reason: p.answered === 0 ? 'start' : 'unfinished' };
  }
  return { chapterId: chapters[0].id, reason: 'unfinished' };
}
