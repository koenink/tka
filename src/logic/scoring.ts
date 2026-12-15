import { DIFFICULTY_WEIGHT } from './curriculum.ts';
import type { AnswerRecord, Question, Selection } from './types.ts';

export interface Grading {
  /** 0..1 */
  credit: number;
  /** true hanya jika sepenuhnya benar */
  correct: boolean;
}

const BLANK: Grading = { credit: 0, correct: false };

/**
 * Menilai satu jawaban.
 * - single: benar penuh jika tepat satu opsi dipilih dan sesuai kunci.
 * - multi: kredit sebagian = (benar dipilih - salah dipilih) / jumlah kunci, minimal 0.
 * - category: kredit = proporsi pernyataan yang dikategorikan dengan benar.
 * Kredit sebagian adalah kebijakan aplikasi, bukan ketentuan resmi TKA.
 */
export function gradeAnswer(q: Question, selected: Selection | null | undefined): Grading {
  if (selected == null) return BLANK;

  if (q.type === 'category') {
    if (Array.isArray(selected)) return BLANK;
    const key = q.answer as Record<string, boolean>;
    const ids = Object.keys(key);
    if (ids.length === 0) return BLANK;
    let right = 0;
    for (const id of ids) if (selected[id] === key[id]) right++;
    return { credit: right / ids.length, correct: right === ids.length };
  }

  if (!Array.isArray(selected) || selected.length === 0) return BLANK;
  const key = q.answer as string[];

  if (q.type === 'single') {
    const ok = selected.length === 1 && selected[0] === key[0];
    return { credit: ok ? 1 : 0, correct: ok };
  }

  const keySet = new Set(key);
  const picked = new Set(selected);
  let hits = 0;
  let wrongs = 0;
  for (const id of picked) {
    if (keySet.has(id)) hits++;
    else wrongs++;
  }
  const credit = Math.max(0, (hits - wrongs) / keySet.size);
  return { credit, correct: hits === keySet.size && wrongs === 0 };
}

export function questionPoints(q: Question, credit: number): number {
  return Math.round(DIFFICULTY_WEIGHT[q.difficulty] * 10 * credit);
}

export function buildAnswerRecord(
  q: Question,
  selected: Selection | null,
  timeSec: number,
  flagged: boolean,
): AnswerRecord {
  const g = gradeAnswer(q, selected);
  return {
    qid: q.id,
    selected,
    credit: g.credit,
    correct: g.correct,
    points: questionPoints(q, g.credit),
    timeSec: Math.max(0, Math.round(timeSec)),
    flagged,
  };
}

export interface ScoreSummary {
  /** 0..100 */
  score: number;
  correctCount: number;
  /** dijawab tetapi tidak sepenuhnya benar */
  wrongCount: number;
  blankCount: number;
  points: number;
  avgTimeSec: number;
}

export function summarize(answers: AnswerRecord[]): ScoreSummary {
  const n = answers.length;
  if (n === 0) return { score: 0, correctCount: 0, wrongCount: 0, blankCount: 0, points: 0, avgTimeSec: 0 };
  let credit = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;
  let points = 0;
  let time = 0;
  for (const a of answers) {
    credit += a.credit;
    points += a.points;
    time += a.timeSec;
    if (a.selected == null || isEmptySelection(a.selected)) blankCount++;
    else if (a.correct) correctCount++;
    else wrongCount++;
  }
  return {
    score: Math.round((credit / n) * 1000) / 10,
    correctCount,
    wrongCount,
    blankCount,
    points,
    avgTimeSec: Math.round(time / n),
  };
}

export function isEmptySelection(s: Selection | null | undefined): boolean {
  if (s == null) return true;
  return Array.isArray(s) ? s.length === 0 : Object.keys(s).length === 0;
}
