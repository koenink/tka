// SIMTRO: aturan penilaian, tahap, dan komposisi soal. Murni TypeScript (tanpa React).
// Ini aturan buatan aplikasi. Bukan rumus resmi TKA dan bukan skor resmi.
import type { Difficulty, Grade, Question, QuestionType } from './types.ts';
import { DIFFICULTY_WEIGHT } from './curriculum.ts';
import { makeRng, shuffle } from './rng.ts';

/** Jumlah soal per tahap. */
export const STAGE_SIZE = 5;

/** Proporsi tipe soal yang disarankan (dapat diubah). */
export const MIX_TARGET: Record<QuestionType, number> = { single: 0.6, multi: 0.3, category: 0.1 };

export type ScaleKind = 'pct' | 'sim';
export type Category = 'Waduh' | 'Okay' | 'Good';

/** Kelas 6 dan 9: persentase 0–100. Kelas 12: skala simulasi 200–800. */
export function scaleFor(grade: Grade): ScaleKind {
  return grade === 12 ? 'sim' : 'pct';
}

/**
 * Waktu satu tahap (detik), proporsional terhadap waktu resmi:
 * menit resmi × 60 × (5 ÷ jumlah soal resmi). Contoh: SMP 75 menit untuk 30 soal → 750 detik (12,5 menit).
 */
export function stageSeconds(officialMinutes: number, officialCount: number): number {
  if (officialCount <= 0) throw new Error('jumlah soal resmi harus lebih dari 0');
  return Math.round((officialMinutes * 60 * STAGE_SIZE) / officialCount);
}

/** Membagi soal menjadi tahap berurutan, masing-masing berisi `size` soal (tahap terakhir boleh lebih kecil). */
export function splitStages<T>(items: readonly T[], size: number = STAGE_SIZE): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Persentase berbobot: Σ(bobot × kredit) ÷ Σ(bobot) × 100, dibulatkan satu desimal.
 * Bobot kesulitan memakai DIFFICULTY_WEIGHT (mudah 1, sedang 1,5, sulit 2).
 * credits: kredit per id soal (0..1). Soal tanpa kredit dihitung 0.
 */
export function weightedPercent(questions: readonly Question[], credits: Readonly<Record<string, number>>): number {
  let num = 0;
  let den = 0;
  for (const q of questions) {
    const w = DIFFICULTY_WEIGHT[q.difficulty];
    den += w;
    num += w * Math.min(1, Math.max(0, credits[q.id] ?? 0));
  }
  if (den === 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

/**
 * Konversi buatan ke skala 200–800 untuk kelas 12: linear, 0% → 200 dan 100% → 800.
 * Ini bukan konversi resmi dan tidak memperhitungkan parameter soal (IRT).
 */
export function toSimScale(pct: number): number {
  const p = Math.min(100, Math.max(0, pct));
  return Math.round(200 + 6 * p);
}

/** Kategori kelas 12 berdasarkan persentase (setara 200–800 melalui toSimScale). Ambang bisa diubah. */
export const CATEGORY_THRESHOLDS = { good: 75, okay: 50 } as const;

export function categoryFromPct(pct: number): Category {
  if (pct >= CATEGORY_THRESHOLDS.good) return 'Good';
  if (pct >= CATEGORY_THRESHOLDS.okay) return 'Okay';
  return 'Waduh';
}

export interface ScoreView {
  scale: ScaleKind;
  /** angka yang ditampilkan: persen (kelas 6/9) atau 200–800 (kelas 12) */
  value: number;
  /** kategori hanya untuk kelas 12 */
  category: Category | null;
  /** persentase asli, selalu disimpan agar bisa ditelusuri */
  percent: number;
}

export function scoreView(grade: Grade, pct: number): ScoreView {
  const scale = scaleFor(grade);
  if (scale === 'pct') return { scale, value: pct, category: null, percent: pct };
  return { scale, value: toSimScale(pct), category: categoryFromPct(pct), percent: pct };
}

/**
 * Menyusun paket dengan komposisi tipe soal mendekati MIX_TARGET.
 * - Pembulatan dengan metode sisa terbesar agar jumlahnya tepat `size`.
 * - Kelompok soal bacaan (grup) selalu dimasukkan utuh.
 * - Bila suatu tipe kurang di bank, sisanya diisi tipe lain; kekurangan dilaporkan di `shortfall`.
 * Deterministik untuk seed yang sama.
 */
export function composeMix(pool: readonly Question[], size: number, seed: string): {
  questions: Question[];
  target: Record<QuestionType, number>;
  shortfall: Record<QuestionType, number>;
} {
  const types: QuestionType[] = ['single', 'multi', 'category'];
  const raw = types.map((t) => size * MIX_TARGET[t]);
  const target = Object.fromEntries(types.map((t, i) => [t, Math.floor(raw[i])])) as Record<QuestionType, number>;
  let left = size - types.reduce((s, t) => s + target[t], 0);
  const order = types.map((t, i) => ({ t, frac: raw[i] - Math.floor(raw[i]) })).sort((a, b) => b.frac - a.frac || types.indexOf(a.t) - types.indexOf(b.t));
  for (const o of order) { if (left <= 0) break; target[o.t]++; left--; }

  // Unit: satu soal lepas, atau satu grup utuh.
  const units: Question[][] = [];
  const byGroup = new Map<string, Question[]>();
  for (const q of pool) {
    if (!q.group) { units.push([q]); continue; }
    const arr = byGroup.get(q.group) ?? [];
    arr.push(q);
    byGroup.set(q.group, arr);
  }
  units.push(...byGroup.values());
  const ordered = shuffle(units, makeRng(`${seed}:units`));

  const chosen: Question[] = [];
  const got: Record<QuestionType, number> = { single: 0, multi: 0, category: 0 };
  // Tahap 1: ambil unit selama tidak melebihi target tipe dan muat di ukuran.
  for (const u of ordered) {
    if (chosen.length + u.length > size) continue;
    const add: Record<QuestionType, number> = { single: 0, multi: 0, category: 0 };
    for (const q of u) add[q.type]++;
    if (types.every((t) => got[t] + add[t] <= target[t])) {
      chosen.push(...u);
      for (const t of types) got[t] += add[t];
    }
  }
  // Tahap 2: isi sisa kursi dengan unit apa pun yang muat (tipe lain diterima).
  for (const u of ordered) {
    if (chosen.length >= size) break;
    if (chosen.includes(u[0])) continue;
    if (chosen.length + u.length > size) continue;
    chosen.push(...u);
    for (const q of u) got[q.type]++;
  }
  const shortfall = Object.fromEntries(types.map((t) => [t, Math.max(0, target[t] - got[t])])) as Record<QuestionType, number>;
  const questions = shuffle(chosen, makeRng(`${seed}:order`));
  return { questions, target, shortfall };
}

export const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'medium', 'hard'];
