import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBank } from '../src/logic/bank.ts';
import { buildAnswerRecord, summarize } from '../src/logic/scoring.ts';
import type { Attempt, Bank, BankFile, Question, Selection, SessionMode } from '../src/logic/types.ts';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'questions');

export function loadBank(): Bank {
  const files: BankFile[] = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as BankFile);
  return buildBank(files, ['draft', 'reviewed', 'published']);
}

/** Jawaban yang sepenuhnya benar untuk sebuah soal. */
export function correctSelection(q: Question): Selection {
  return q.answer as Selection;
}

/** Jawaban yang pasti salah untuk soal single/multi/category. */
export function wrongSelection(q: Question): Selection {
  if (q.type === 'category') {
    const key = q.answer as Record<string, boolean>;
    return Object.fromEntries(Object.entries(key).map(([k, v]) => [k, !v]));
  }
  const key = q.answer as string[];
  const other = q.options.find((o) => !key.includes(o.id));
  return [other!.id];
}

export function makeAttempt(
  questions: Question[],
  pick: (q: Question, i: number) => Selection | null,
  finishedAt: number,
  mode: SessionMode = 'practice',
  id = `a${finishedAt}`,
): Attempt {
  const answers = questions.map((q, i) => buildAnswerRecord(q, pick(q, i), 30, false));
  const sum = summarize(answers);
  return {
    id,
    mode,
    grade: questions[0].grade,
    subject: questions[0].subject,
    chapter: questions[0].chapter,
    startedAt: finishedAt - 60_000,
    finishedAt,
    durationSec: 60,
    answers,
    score: sum.score,
    points: sum.points,
  };
}

/** Waktu tetap: Senin, 2 November 2026 pukul 09:00 WIB. */
export const MON = Date.UTC(2026, 10, 2, 2, 0, 0);
export const DAY = 24 * 60 * 60 * 1000;
