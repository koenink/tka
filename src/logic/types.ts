// Tipe data inti. Berkas ini sengaja bebas dari React/Expo agar logika dapat diuji dengan Node saja.

export type Grade = 6 | 9 | 12;
export type SubjectCode = 'MAT' | 'BIN' | 'BING';
export type QuestionType = 'single' | 'multi' | 'category';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type ReviewStatus = 'draft' | 'reviewed' | 'published';
export type SessionMode = 'practice' | 'daily' | 'remedial' | 'tryout';

export interface Option {
  id: string;
  text: string;
}

/** Jawaban benar: single/multi = daftar id opsi; category = peta id pernyataan -> benar/salah. */
export type AnswerKey = string[] | Record<string, boolean>;

/** Pilihan siswa: single/multi = daftar id opsi; category = peta id pernyataan -> benar/salah (boleh sebagian). */
export type Selection = string[] | Record<string, boolean>;

export interface Question {
  id: string;
  subject: SubjectCode;
  grade: Grade;
  chapter: string;
  competency: string;
  difficulty: Difficulty;
  type: QuestionType;
  group: string | null;
  stem: string;
  options: Option[];
  answer: AnswerKey;
  explanation: string;
  status: ReviewStatus;
}

export interface Chapter {
  id: string;
  subject: SubjectCode;
  grade: Grade;
  title: string;
}

/** Bentuk berkas JSON di folder content/questions. */
export interface BankFile {
  schema: number;
  subject: SubjectCode;
  grade: Grade;
  chapters: { id: string; title: string }[];
  competencies: { id: string; title: string }[];
  groups: { id: string; stimulus: string }[];
  questions: Omit<Question, 'subject' | 'grade'>[];
}

export interface Bank {
  questions: Question[];
  byId: Record<string, Question>;
  chapters: Chapter[];
  chapterById: Record<string, Chapter>;
  competencies: Record<string, string>;
  groups: Record<string, string>;
}

/** Paket tryout resmi: daftar soal tetap dengan urutan dan batas waktu. Dibuat di dashboard admin. */
export interface TryoutPackage {
  id: string;
  title: string;
  subject: SubjectCode;
  grade: Grade;
  description: string;
  /** batas waktu pengerjaan dalam menit */
  durationMin: number;
  status: 'draft' | 'published';
  /** id soal dalam urutan pengerjaan */
  questionIds: string[];
}

export interface TryoutFile {
  schema: number;
  packages: TryoutPackage[];
}

export interface AnswerRecord {
  qid: string;
  selected: Selection | null;
  /** 0..1 */
  credit: number;
  /** true hanya jika jawaban sepenuhnya benar */
  correct: boolean;
  points: number;
  timeSec: number;
  flagged: boolean;
}

export interface Attempt {
  id: string;
  mode: SessionMode;
  grade: Grade;
  subject: SubjectCode | 'ALL';
  chapter: string | null;
  startedAt: number;
  finishedAt: number;
  durationSec: number;
  answers: AnswerRecord[];
  /** 0..100 */
  score: number;
  points: number;
  /** id paket tryout resmi; null/tidak ada untuk sesi lain */
  packageId?: string | null;
}

export interface Profile {
  name: string;
  grade: Grade;
  school: string;
  showNameOnLeaderboard: boolean;
  dailyGoal: number;
  createdAt: number;
}
