import { buildAnswerRecord, isEmptySelection, summarize } from './scoring.ts';
import type { Attempt, Grade, Question, Selection, SessionMode, SubjectCode } from './types.ts';

/** Batas waktu per soal yang dicatat, agar aplikasi yang ditinggal di latar belakang tidak menggelembungkan statistik. */
const MAX_TIME_PER_QUESTION_SEC = 600;

export interface SessionAnswer {
  selected: Selection | null;
  checked: boolean;
  timeSec: number;
  flagged: boolean;
}

export interface Session {
  id: string;
  mode: SessionMode;
  grade: Grade;
  subject: SubjectCode | 'ALL';
  chapter: string | null;
  questions: Question[];
  answers: Record<string, SessionAnswer>;
  index: number;
  startedAt: number;
  /** kapan soal saat ini mulai ditampilkan */
  enteredAt: number;
  /** batas waktu total (detik) untuk simulasi; null = tanpa batas */
  limitSec: number | null;
  packageId: string | null;
  /** kapan sesi dijeda (disimpan atau ditinggal); null = sedang berjalan */
  pausedAt: number | null;
}

export interface CreateSessionInput {
  id: string;
  mode: SessionMode;
  grade: Grade;
  subject: SubjectCode | 'ALL';
  chapter: string | null;
  questions: Question[];
  now: number;
  limitSec?: number | null;
  packageId?: string | null;
}

export function createSession(input: CreateSessionInput): Session {
  const answers: Record<string, SessionAnswer> = {};
  for (const q of input.questions) answers[q.id] = { selected: null, checked: false, timeSec: 0, flagged: false };
  return {
    id: input.id,
    mode: input.mode,
    grade: input.grade,
    subject: input.subject,
    chapter: input.chapter,
    questions: input.questions,
    answers,
    index: 0,
    startedAt: input.now,
    enteredAt: input.now,
    limitSec: input.limitSec ?? null,
    packageId: input.packageId ?? null,
    pausedAt: null,
  };
}

export function currentQuestion(s: Session): Question {
  return s.questions[s.index];
}

function elapsedSec(s: Session, now: number): number {
  const t = s.pausedAt ?? now;
  return Math.min(MAX_TIME_PER_QUESTION_SEC, Math.max(0, (t - s.enteredAt) / 1000));
}

/** Waktu (detik) yang sudah berjalan pada soal saat ini dan belum dicatat; 0 saat dijeda. */
export function liveTimeSec(s: Session, now: number): number {
  const a = s.answers[currentQuestion(s).id];
  if (a.checked) return 0;
  return elapsedSec(s, now);
}

/** Menjeda sesi: waktu soal berjalan dicatat dan jam berhenti sampai dilanjutkan. */
export function pauseSession(s: Session, now: number): Session {
  if (s.pausedAt != null) return s;
  return { ...settleTime(s, now), pausedAt: now };
}

/** Melanjutkan sesi yang dijeda: seluruh jam digeser sebesar lamanya jeda. */
export function resumeSession(s: Session, now: number): Session {
  if (s.pausedAt == null) return s;
  const shift = Math.max(0, now - s.pausedAt);
  return { ...s, startedAt: s.startedAt + shift, enteredAt: s.enteredAt + shift, pausedAt: null };
}

/** Menambah waktu yang dihabiskan pada soal saat ini (kecuali sudah diperiksa), lalu mengatur ulang penanda masuk. */
function settleTime(s: Session, now: number): Session {
  const q = currentQuestion(s);
  const a = s.answers[q.id];
  if (a.checked) return { ...s, enteredAt: now };
  return {
    ...s,
    enteredAt: now,
    answers: { ...s.answers, [q.id]: { ...a, timeSec: a.timeSec + elapsedSec(s, now) } },
  };
}

export function setSelection(s: Session, qid: string, selection: Selection | null): Session {
  const a = s.answers[qid];
  if (!a || a.checked) return s;
  return { ...s, answers: { ...s.answers, [qid]: { ...a, selected: selection } } };
}

/** Mode latihan: mengunci jawaban agar pembahasan dapat ditampilkan. */
export function checkCurrent(s: Session, now: number): Session {
  const q = currentQuestion(s);
  const a = s.answers[q.id];
  if (a.checked || isEmptySelection(a.selected)) return s;
  const settled = settleTime(s, now);
  const sa = settled.answers[q.id];
  return { ...settled, answers: { ...settled.answers, [q.id]: { ...sa, checked: true } } };
}

export function goTo(s: Session, index: number, now: number): Session {
  if (index < 0 || index >= s.questions.length || index === s.index) return s;
  return { ...settleTime(s, now), index };
}

export function toggleFlag(s: Session, qid: string): Session {
  const a = s.answers[qid];
  if (!a) return s;
  return { ...s, answers: { ...s.answers, [qid]: { ...a, flagged: !a.flagged } } };
}

/** Sisa waktu (detik) pada simulasi; null jika tanpa batas. */
export function remainingSec(s: Session, now: number): number | null {
  if (s.limitSec == null) return null;
  const t = s.pausedAt ?? now;
  return Math.max(0, Math.round(s.limitSec - (t - s.startedAt) / 1000));
}

export function answeredCount(s: Session): number {
  return s.questions.filter((q) => !isEmptySelection(s.answers[q.id].selected)).length;
}

export function finishSession(s: Session, now: number): Attempt {
  const settled = settleTime(s, now);
  const records = settled.questions.map((q) => {
    const a = settled.answers[q.id];
    return buildAnswerRecord(q, a.selected, a.timeSec, a.flagged);
  });
  const sum = summarize(records);
  let duration = Math.max(0, Math.round(((s.pausedAt ?? now) - s.startedAt) / 1000));
  if (s.limitSec != null) duration = Math.min(duration, s.limitSec);
  return {
    id: s.id,
    mode: s.mode,
    grade: s.grade,
    subject: s.subject,
    chapter: s.chapter,
    startedAt: s.startedAt,
    finishedAt: now,
    durationSec: duration,
    answers: records,
    score: sum.score,
    points: sum.points,
    packageId: s.packageId,
  };
}
