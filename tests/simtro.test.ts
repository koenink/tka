import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBank } from './helpers.ts';
import {
  stageSeconds, splitStages, weightedPercent, toSimScale, categoryFromPct, scoreView, composeMix, MIX_TARGET, scaleFor,
} from '../src/logic/simtro.ts';
import type { Question, QuestionType } from '../src/logic/types.ts';

const bank = loadBank();
const q = (id: string, o: Partial<Question> = {}): Question => ({
  id, subject: 'MAT', grade: 9, chapter: 'c', competency: 'k', difficulty: 'easy', type: 'single', group: null,
  stem: 's', options: [{ id: 'a', text: 'a' }, { id: 'b', text: 'b' }, { id: 'c', text: 'c' }], answer: ['a'], explanation: 'e', status: 'published', ...o,
});

test('skala: kelas 6 dan 9 persen, kelas 12 skala 200–800', () => {
  assert.equal(scaleFor(6), 'pct');
  assert.equal(scaleFor(9), 'pct');
  assert.equal(scaleFor(12), 'sim');
  assert.deepEqual(scoreView(9, 72.5), { scale: 'pct', value: 72.5, category: null, percent: 72.5 });
  assert.deepEqual(scoreView(12, 60), { scale: 'sim', value: 560, category: 'Okay', percent: 60 });
});

test('konversi linear 200–800 dan batas kategori', () => {
  assert.equal(toSimScale(0), 200);
  assert.equal(toSimScale(100), 800);
  assert.equal(toSimScale(50), 500);
  assert.equal(toSimScale(-5), 200);
  assert.equal(toSimScale(120), 800);
  assert.equal(categoryFromPct(75), 'Good');
  assert.equal(categoryFromPct(74.9), 'Okay');
  assert.equal(categoryFromPct(50), 'Okay');
  assert.equal(categoryFromPct(49.9), 'Waduh');
});

test('persentase berbobot memakai bobot kesulitan (mudah 1, sedang 1,5, sulit 2)', () => {
  const qs = [q('a', { difficulty: 'easy' }), q('b', { difficulty: 'hard' })];
  // benar di soal sulit saja: 2 / (1 + 2) = 66,7%
  assert.equal(weightedPercent(qs, { a: 0, b: 1 }), 66.7);
  assert.equal(weightedPercent(qs, { a: 1, b: 0 }), 33.3);
  assert.equal(weightedPercent(qs, {}), 0);
  assert.equal(weightedPercent([], {}), 0);
  // kredit di luar 0..1 dipotong
  assert.equal(weightedPercent(qs, { a: 5, b: -3 }), 33.3);
});

test('waktu tahap proporsional: SMP 75 menit / 30 soal = 12,5 menit per 5 soal', () => {
  assert.equal(stageSeconds(75, 30), 750);
  assert.equal(stageSeconds(75, 25), 900); // SMA Matematika 25 soal
  assert.equal(stageSeconds(60, 25), 720); // SMA mapel pilihan 25 soal / 60 menit
  assert.throws(() => stageSeconds(75, 0));
});

test('splitStages: tahap 5 soal, sisa di tahap terakhir', () => {
  const s = splitStages([1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(s, [[1, 2, 3, 4, 5], [6, 7]]);
  assert.deepEqual(splitStages([]), []);
});

test('komposisi: jumlah tepat, proporsi 60/30/10 untuk 30 soal, deterministik', () => {
  const pool: Question[] = [];
  for (let i = 0; i < 18; i++) pool.push(q(`s${i}`, { type: 'single' }));
  for (let i = 0; i < 9; i++) pool.push(q(`m${i}`, { type: 'multi', options: [{ id: 'a', text: 'a' }, { id: 'b', text: 'b' }, { id: 'c', text: 'c' }], answer: ['a', 'b'] }));
  for (let i = 0; i < 6; i++) pool.push(q(`c${i}`, { type: 'category', options: [{ id: 's1', text: 'x' }, { id: 's2', text: 'y' }], answer: { s1: true, s2: false } }));
  const r1 = composeMix(pool, 30, 'seed-1');
  const r2 = composeMix(pool, 30, 'seed-1');
  assert.equal(r1.questions.length, 30);
  assert.deepEqual(r1.questions.map((x) => x.id), r2.questions.map((x) => x.id));
  const count = (t: QuestionType) => r1.questions.filter((x) => x.type === t).length;
  assert.deepEqual({ s: count('single'), m: count('multi'), c: count('category') }, { s: 18, m: 9, c: 3 });
  assert.deepEqual(r1.shortfall, { single: 0, multi: 0, category: 0 });
  assert.ok(Math.abs(MIX_TARGET.single + MIX_TARGET.multi + MIX_TARGET.category - 1) < 1e-9);
});

test('komposisi: tipe kurang di bank diisi tipe lain dan dilaporkan', () => {
  const pool = Array.from({ length: 12 }, (_, i) => q(`s${i}`));
  const r = composeMix(pool, 10, 'x');
  assert.equal(r.questions.length, 10);
  assert.ok(r.shortfall.multi > 0);
  assert.ok(r.shortfall.category > 0);
  assert.equal(r.shortfall.single, 0);
});

test('komposisi: grup bacaan tetap utuh', () => {
  const grouped = [q('g1', { group: 'G' }), q('g2', { group: 'G' }), q('g3', { group: 'G' })];
  const singles = Array.from({ length: 10 }, (_, i) => q(`s${i}`));
  const r = composeMix([...grouped, ...singles], 8, 'grup');
  const inRun = r.questions.filter((x) => x.group === 'G').length;
  assert.ok(inRun === 0 || inRun === 3, `grup terpotong: ${inRun}`);
});

test('pada bank nyata: komposisi 20 soal tanpa galat', () => {
  const pool = bank.questions.filter((x) => x.grade === 9 && x.subject === 'MAT');
  const r = composeMix(pool, 20, 'bank');
  assert.equal(r.questions.length, 20);
  assert.equal(new Set(r.questions.map((x) => x.id)).size, 20);
});
