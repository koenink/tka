import type { Difficulty, Grade, SubjectCode } from './types.ts';

export const GRADES: Grade[] = [6, 9, 12];

export const GRADE_INFO: Record<Grade, { label: string; level: string; color: string }> = {
  6: { label: 'Kelas 6', level: 'SD/MI', color: '#0E7C7B' },
  9: { label: 'Kelas 9', level: 'SMP/MTs', color: '#A85400' },
  12: { label: 'Kelas 12', level: 'SMA/SMK/MA', color: '#3A3FCF' },
};

export const SUBJECT_INFO: Record<SubjectCode, { name: string; short: string }> = {
  MAT: { name: 'Matematika', short: 'Matematika' },
  BIN: { name: 'Bahasa Indonesia', short: 'B. Indonesia' },
  BING: { name: 'Bahasa Inggris', short: 'B. Inggris' },
};

/**
 * Mapel wajib per kelas pada TKA: kelas 6 dan 9 = Bahasa Indonesia dan Matematika;
 * kelas 12 = Bahasa Indonesia, Matematika, Bahasa Inggris (+ 2 mapel pilihan, belum tersedia di v1).
 */
export function subjectsForGrade(grade: Grade): SubjectCode[] {
  return grade === 12 ? ['MAT', 'BIN', 'BING'] : ['MAT', 'BIN'];
}

/** Bobot poin per tingkat kesulitan (kebijakan aplikasi, bukan ketentuan resmi TKA). */
export const DIFFICULTY_WEIGHT: Record<Difficulty, number> = { easy: 1, medium: 1.5, hard: 2 };

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Mudah',
  medium: 'Sedang',
  hard: 'Sulit',
};

/** Pengaturan sesi. Nilai simulasi adalah pendekatan aplikasi; cek pedoman resmi TKA sebelum rilis. */
export const SESSION_DEFAULTS = {
  practiceCount: 10,
  dailyCount: 10,
  remedialCount: 10,
  tryoutMaxQuestions: 20,
  tryoutMinutesPerQuestion: 2,
  defaultDailyGoal: 20,
};
