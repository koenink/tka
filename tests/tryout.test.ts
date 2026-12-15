import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank } from './helpers.ts';
import { packageProgress, resolvePackage, validateTryouts, visiblePackages, TRYOUT_LIMITS } from '../src/logic/tryout.ts';
import { createSession, finishSession, setSelection } from '../src/logic/session.ts';
import { correctSelection } from './helpers.ts';
import type { Attempt, TryoutFile, TryoutPackage } from '../src/logic/types.ts';

const file = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'tryouts.json'), 'utf8')) as TryoutFile;
const bank = loadBank();

const base = (o: Partial<TryoutPackage> = {}): TryoutPackage => ({
  id: 'to1-test-6', title: 'Uji', subject: 'MAT', grade: 6, description: '', durationMin: 30, status: 'published',
  questionIds: bank.questions.filter((q) => q.grade === 6 && q.subject === 'MAT').slice(0, 6).map((q) => q.id), ...o,
});

test('paket bawaan lolos validasi terhadap bank (tanpa galat)', () => {
  const r = validateTryouts(file, bank);
  assert.deepEqual(r.errors, []);
  assert.equal(file.packages.length, 7);
});

test('setiap paket bawaan menyelesaikan semua id soal, urutan dipertahankan', () => {
  for (const p of file.packages) {
    const r = resolvePackage(p, bank);
    assert.deepEqual(r.missing, []);
    assert.deepEqual(r.questions.map((q) => q.id), p.questionIds);
    assert.ok(p.questionIds.length >= TRYOUT_LIMITS.minQuestions);
  }
});

test('paket bawaan: mapel dan kelas soal sesuai paket', () => {
  for (const p of file.packages) {
    for (const q of resolvePackage(p, bank).questions) {
      assert.equal(q.subject, p.subject);
      assert.equal(q.grade, p.grade);
    }
  }
});

test('durasi paket bawaan sama dengan 2 menit per soal (pendekatan aplikasi)', () => {
  for (const p of file.packages) assert.equal(p.durationMin, p.questionIds.length * 2);
});

test('validasi menolak id soal tidak ada, duplikat, jumlah tak wajar, dan durasi salah', () => {
  const ids = base().questionIds;
  const cases: [Partial<TryoutPackage>, RegExp][] = [
    [{ questionIds: [...ids, 'NOPE-999'] }, /soal tidak ada/],
    [{ questionIds: [...ids, ids[0]] }, /dua kali/],
    [{ questionIds: ids.slice(0, 3) }, /jumlah soal/],
    [{ durationMin: 2 }, /durasi/],
    [{ durationMin: 12.5 }, /durasi/],
    [{ subject: 'BIN' }, /bukan BIN kelas 6/],
    [{ id: 'Salah Id' }, /id harus/],
  ];
  for (const [patch, re] of cases) {
    const r = validateTryouts({ schema: 1, packages: [base(patch)] }, bank);
    assert.ok(r.errors.some((e) => re.test(e)), `harus gagal: ${JSON.stringify(patch).slice(0, 80)} -> ${r.errors.join(' | ')}`);
  }
});

test('validasi menolak id paket ganda dan schema salah; draf di paket terbit hanya peringatan', () => {
  const dup = validateTryouts({ schema: 1, packages: [base(), base()] }, bank);
  assert.ok(dup.errors.some((e) => /id ganda/.test(e)));
  assert.ok(validateTryouts({ schema: 2, packages: [] }).errors.some((e) => /schema/.test(e)));
  const draftQ = validateTryouts({ schema: 1, packages: [base()] }, bank);
  assert.deepEqual(draftQ.errors, []);
  assert.ok(draftQ.warnings.some((w) => /masih draf/.test(w)));
});

test('visiblePackages: hanya kelas yang sama dan status terbit, urut mapel', () => {
  const all = [
    base({ id: 'a-6', subject: 'BIN', grade: 6, title: 'Z' }),
    base({ id: 'b-6', subject: 'MAT', grade: 6, title: 'A' }),
    base({ id: 'c-9', subject: 'MAT', grade: 9 }),
    base({ id: 'd-6', subject: 'MAT', grade: 6, status: 'draft' }),
  ];
  assert.deepEqual(visiblePackages(all, 6).map((p) => p.id), ['b-6', 'a-6']);
  assert.deepEqual(visiblePackages(all, 12), []);
});

test('packageProgress: jumlah, skor tertinggi (seri: terbaru), percobaan terakhir; abaikan sesi lain', () => {
  const mk = (id: string, score: number, finishedAt: number, packageId: string | null): Attempt => ({
    id, mode: 'tryout', grade: 6, subject: 'MAT', chapter: null, startedAt: 0, finishedAt, durationSec: 1, answers: [], score, points: 0, packageId,
  });
  const attempts = [mk('1', 60, 100, 'p'), mk('2', 80, 200, 'p'), mk('3', 80, 300, 'p'), mk('4', 99, 400, null), mk('5', 99, 500, 'other')];
  const p = packageProgress(attempts, 'p');
  assert.equal(p.attempts, 3);
  assert.equal(p.best?.id, '3');
  assert.equal(p.last?.id, '3');
  assert.deepEqual(packageProgress([], 'p'), { attempts: 0, best: null, last: null });
});

test('sesi paket membawa packageId sampai hasil akhir', () => {
  const pkg = file.packages[0];
  const qs = resolvePackage(pkg, bank).questions;
  let s = createSession({ id: 's1', mode: 'tryout', grade: pkg.grade, subject: pkg.subject, chapter: null, questions: qs, now: 0, limitSec: pkg.durationMin * 60, packageId: pkg.id });
  s = setSelection(s, qs[0].id, correctSelection(qs[0]));
  const a = finishSession(s, 1000);
  assert.equal(a.packageId, pkg.id);
  assert.equal(a.mode, 'tryout');
  // sesi tanpa paket tetap tanpa packageId (kompatibel dengan data lama)
  const plain = finishSession(createSession({ id: 's2', mode: 'practice', grade: 6, subject: 'MAT', chapter: null, questions: qs, now: 0 }), 1000);
  assert.equal(plain.packageId, null);
});
