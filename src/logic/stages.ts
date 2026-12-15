import { STAGE_SIZE } from './simtro.ts';
import { liveTimeSec, type Session, type SessionAnswer } from './session.ts';

/** Jumlah tahap untuk sejumlah soal. */
export function stageCount(total: number): number {
  return Math.ceil(total / STAGE_SIZE);
}

/** Nomor tahap (mulai 0) untuk indeks soal. */
export function stageOf(index: number): number {
  return Math.floor(index / STAGE_SIZE);
}

/** Rentang indeks soal pada tahap: [start, end). */
export function stageRange(s: Session, stage: number): { start: number; end: number } {
  const start = stage * STAGE_SIZE;
  return { start, end: Math.min(s.questions.length, start + STAGE_SIZE) };
}

/**
 * Anggaran waktu tahap (detik), proporsional terhadap jumlah soal tahap itu.
 * Jumlah seluruh tahap sama dengan batas waktu sesi. null jika sesi tanpa batas waktu.
 */
export function stageBudgetSec(s: Session, stage: number): number | null {
  if (s.limitSec == null || s.questions.length === 0) return null;
  const { start, end } = stageRange(s, stage);
  return Math.round((s.limitSec * (end - start)) / s.questions.length);
}

/** Waktu yang sudah dipakai pada tahap (detik), termasuk soal yang sedang berjalan. */
export function stageUsedSec(s: Session, stage: number, now: number): number {
  const { start, end } = stageRange(s, stage);
  let used = 0;
  for (let i = start; i < end; i++) {
    used += s.answers[s.questions[i].id].timeSec;
  }
  if (stageOf(s.index) === stage) used += liveTimeSec(s, now);
  return used;
}

/** Sisa waktu tahap (detik); null jika tanpa batas. */
export function stageRemainingSec(s: Session, stage: number, now: number): number | null {
  const budget = stageBudgetSec(s, stage);
  if (budget == null) return null;
  return Math.max(0, Math.round(budget - stageUsedSec(s, stage, now)));
}

/** Tahap sudah habis waktunya: jawaban tidak bisa diubah lagi. */
export function stageExpired(s: Session, stage: number, now: number): boolean {
  const rem = stageRemainingSec(s, stage, now);
  return rem != null && rem <= 0;
}

/** Jumlah soal yang sudah dijawab pada tahap. */
export function stageAnswered(s: Session, stage: number): number {
  const { start, end } = stageRange(s, stage);
  let n = 0;
  for (let i = start; i < end; i++) {
    const a: SessionAnswer = s.answers[s.questions[i].id];
    if (a.selected != null && (Array.isArray(a.selected) ? a.selected.length > 0 : Object.keys(a.selected).length > 0)) n++;
  }
  return n;
}

/** Indeks soal pertama tahap berikutnya, atau null bila ini tahap terakhir. */
export function nextStageStart(s: Session): number | null {
  const next = stageRange(s, stageOf(s.index)).end;
  return next < s.questions.length ? next : null;
}

// ---------- Penyimpanan sesi yang belum selesai ----------

const RUN_VERSION = 1;

/** Membungkus sesi beserta waktu simpan, agar saat dipulihkan sesi dianggap dijeda pada waktu itu. */
export function serializeRun(s: Session, savedAt: number): string {
  return JSON.stringify({ v: RUN_VERSION, savedAt, session: s });
}

/** Memulihkan sesi. Sesi yang tidak dijeda dianggap dijeda pada `savedAt`. Mengembalikan null bila data tidak valid. */
export function restoreRun(raw: string): Session | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const d = data as { v?: unknown; savedAt?: unknown; session?: unknown };
  if (d.v !== RUN_VERSION || typeof d.savedAt !== 'number' || !d.session || typeof d.session !== 'object') return null;
  const s = d.session as Partial<Session>;
  if (
    typeof s.id !== 'string' ||
    typeof s.startedAt !== 'number' ||
    typeof s.enteredAt !== 'number' ||
    !Array.isArray(s.questions) ||
    s.questions.length === 0 ||
    !s.answers ||
    typeof s.answers !== 'object' ||
    typeof s.index !== 'number' ||
    s.index < 0 ||
    s.index >= s.questions.length
  ) {
    return null;
  }
  for (const q of s.questions) {
    if (!q || typeof q.id !== 'string' || !s.answers[q.id]) return null;
  }
  const pausedAt = typeof s.pausedAt === 'number' ? s.pausedAt : d.savedAt;
  return { ...(s as Session), pausedAt };
}
