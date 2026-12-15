import type { Bank, BankFile, Chapter, Question, ReviewStatus } from './types.ts';

/** Menyusun bank soal dari berkas JSON. Hanya soal dengan status yang diizinkan yang dimasukkan. */
export function buildBank(files: BankFile[], allowed: ReviewStatus[]): Bank {
  const questions: Question[] = [];
  const chapters: Chapter[] = [];
  const competencies: Record<string, string> = {};
  const groups: Record<string, string> = {};

  for (const f of files) {
    for (const c of f.chapters) chapters.push({ id: c.id, subject: f.subject, grade: f.grade, title: c.title });
    for (const c of f.competencies) competencies[c.id] = c.title;
    for (const g of f.groups) groups[g.id] = g.stimulus;
    for (const q of f.questions) {
      if (!allowed.includes(q.status)) continue;
      questions.push({ ...q, subject: f.subject, grade: f.grade });
    }
  }

  const byId: Record<string, Question> = {};
  for (const q of questions) byId[q.id] = q;
  const chapterById: Record<string, Chapter> = {};
  for (const c of chapters) chapterById[c.id] = c;

  return { questions, byId, chapters, chapterById, competencies, groups };
}

export function questionsFor(bank: Bank, grade: number, subject?: string): Question[] {
  return bank.questions.filter((q) => q.grade === grade && (!subject || q.subject === subject));
}

export function chaptersFor(bank: Bank, grade: number, subject: string): Chapter[] {
  return bank.chapters.filter((c) => c.grade === grade && c.subject === subject);
}
