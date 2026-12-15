// Paket tryout resmi: penyusunan, validasi, dan ringkasan kemajuan. Murni TypeScript (tanpa React).
import type { Attempt, Bank, Grade, Question, SubjectCode, TryoutFile, TryoutPackage } from './types.ts';

export const TRYOUT_LIMITS = { minQuestions: 5, maxQuestions: 60, minMinutes: 5, maxMinutes: 180 } as const;
const SUBJECTS: SubjectCode[] = ['MAT', 'BIN', 'BING'];
const GRADES: Grade[] = [6, 9, 12];
const ID_RE = /^[a-z0-9][a-z0-9-]{1,60}$/;

export interface ResolvedPackage {
  pkg: TryoutPackage;
  questions: Question[];
  missing: string[];
}

/** Mengubah daftar id menjadi soal (urutan dipertahankan). Id yang tidak ditemukan dicatat di `missing`. */
export function resolvePackage(pkg: TryoutPackage, bank: Bank): ResolvedPackage {
  const questions: Question[] = [];
  const missing: string[] = [];
  for (const id of pkg.questionIds) {
    const q = bank.byId[id];
    if (q) questions.push(q);
    else missing.push(id);
  }
  return { pkg, questions, missing };
}

/** Paket yang ditampilkan untuk satu kelas: hanya berstatus published, diurutkan mapel lalu judul. */
export function visiblePackages(all: TryoutPackage[], grade: Grade): TryoutPackage[] {
  return all
    .filter((p) => p.grade === grade && p.status === 'published')
    .sort((a, b) => SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject) || a.title.localeCompare(b.title));
}

export interface PackageProgress {
  attempts: number;
  /** percobaan dengan skor tertinggi (seri: yang terbaru) */
  best: Attempt | null;
  /** percobaan terakhir */
  last: Attempt | null;
}

export function packageProgress(attempts: Attempt[], packageId: string): PackageProgress {
  const mine = attempts.filter((a) => a.packageId === packageId);
  if (mine.length === 0) return { attempts: 0, best: null, last: null };
  const last = mine.reduce((a, b) => (b.finishedAt > a.finishedAt ? b : a));
  const best = mine.reduce((a, b) => (b.score > a.score || (b.score === a.score && b.finishedAt > a.finishedAt) ? b : a));
  return { attempts: mine.length, best, last };
}

/**
 * Memeriksa berkas paket. Galat menghalangi pemakaian; peringatan tidak.
 * bank opsional: bila diberikan, id soal, mapel, dan kelas dicek terhadapnya.
 */
export function validateTryouts(file: unknown, bank?: Bank): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const f = file as Partial<TryoutFile> | null;
  if (!f || typeof f !== 'object') return { errors: ['berkas paket bukan objek JSON'], warnings };
  if (f.schema !== 1) errors.push('schema harus 1');
  if (!Array.isArray(f.packages)) return { errors: [...errors, 'packages harus berupa larik'], warnings };
  const seen = new Set<string>();
  for (const p of f.packages) {
    const id = p?.id ?? '?';
    const E = (m: string) => errors.push(`${id}: ${m}`);
    if (!p || typeof p !== 'object') { errors.push('paket bukan objek'); continue; }
    if (!ID_RE.test(String(p.id))) E('id harus huruf kecil, angka, dan tanda hubung');
    if (seen.has(p.id)) E('id ganda');
    seen.add(p.id);
    if (!p.title || !String(p.title).trim()) E('judul kosong');
    if (!SUBJECTS.includes(p.subject)) E(`mapel tidak dikenal: ${p.subject}`);
    if (!GRADES.includes(p.grade)) E(`kelas tidak dikenal: ${p.grade}`);
    if (!Number.isInteger(p.durationMin) || p.durationMin < TRYOUT_LIMITS.minMinutes || p.durationMin > TRYOUT_LIMITS.maxMinutes) {
      E(`durasi harus bilangan bulat ${TRYOUT_LIMITS.minMinutes}-${TRYOUT_LIMITS.maxMinutes} menit`);
    }
    if (p.status !== 'draft' && p.status !== 'published') E(`status tidak valid: ${p.status}`);
    if (!Array.isArray(p.questionIds)) { E('questionIds harus larik'); continue; }
    if (p.questionIds.length < TRYOUT_LIMITS.minQuestions || p.questionIds.length > TRYOUT_LIMITS.maxQuestions) {
      E(`jumlah soal harus ${TRYOUT_LIMITS.minQuestions}-${TRYOUT_LIMITS.maxQuestions}`);
    }
    if (new Set(p.questionIds).size !== p.questionIds.length) E('ada soal yang muncul dua kali');
    for (const qid of p.questionIds) {
      if (!bank) continue;
      const q = bank.byId[qid];
      if (!q) { E(`soal tidak ada di bank: ${qid}`); continue; }
      if (q.subject !== p.subject || q.grade !== p.grade) E(`soal ${qid} bukan ${p.subject} kelas ${p.grade}`);
      if (q.status === 'draft' && p.status === 'published') warnings.push(`${id}: soal ${qid} masih draf`);
    }
  }
  return { errors, warnings };
}
