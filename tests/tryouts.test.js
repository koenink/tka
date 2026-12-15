import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { validateTryouts, publicTryouts, LIMITS } from '../src/tryouts.js';

const files = {};
for (const f of readdirSync('content/questions')) files[f.replace('.json', '')] = JSON.parse(readFileSync(`content/questions/${f}`, 'utf8'));
const data = JSON.parse(readFileSync('content/tryouts.json', 'utf8'));
const pool = (subject, grade) => Object.values(files).flatMap((f) => f.questions.filter((q) => f.subject === subject && f.grade === grade));
const base = (o = {}) => {
  const ids = pool('MAT', 6).slice(0, 6).map((q) => q.id);
  return { id: 'to-mat-6-uji', title: 'Uji', subject: 'MAT', grade: 6, description: '', durationMin: 12, status: 'published', questionIds: ids, ...o };
};

test('paket bawaan lolos validasi tanpa galat', () => {
  assert.deepEqual(validateTryouts(data, files).errors, []);
  assert.equal(data.packages.length, 7);
});

test('galat: id tidak ada, mapel/kelas salah, jumlah, durasi, duplikat, status, id format', () => {
  const cases = [
    [{ questionIds: [...base().questionIds, 'X-999'] }, /tidak ada di bank/],
    [{ subject: 'BIN' }, /bukan BIN kelas 6/],
    [{ questionIds: base().questionIds.slice(0, 2) }, /jumlah soal/],
    [{ durationMin: 1 }, /durasi/],
    [{ questionIds: [base().questionIds[0], base().questionIds[0], ...base().questionIds.slice(1)] }, /dua kali/],
    [{ status: 'x' }, /status/],
    [{ id: 'BAD ID' }, /id harus/],
  ];
  for (const [patch, re] of cases) {
    const r = validateTryouts({ schema: 1, packages: [base(patch)] }, files);
    assert.ok(r.errors.some((e) => re.test(e.msg)), `${JSON.stringify(patch).slice(0, 60)} -> ${r.errors.map((e) => e.msg)}`);
  }
  const dup = validateTryouts({ schema: 1, packages: [base(), base()] }, files);
  assert.ok(dup.errors.some((e) => /ganda/.test(e.msg)));
  assert.equal(LIMITS.minQuestions, 5);
});

test('peringatan draf untuk paket terbit; publikasi mengecualikan paket berisi draf', () => {
  const r = validateTryouts({ schema: 1, packages: [base()] }, files);
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((w) => /masih draf/.test(w.msg)));
  // semua soal paket dibuat ditelaah -> ikut terbit
  const reviewed = JSON.parse(JSON.stringify(files));
  for (const f of Object.values(reviewed)) for (const q of f.questions) q.status = 'reviewed';
  const pub = publicTryouts({ schema: 1, packages: [base(), base({ id: 'draf-1', status: 'draft' })] }, reviewed);
  assert.deepEqual(pub.packages.map((p) => p.id), ['to-mat-6-uji']);
  // paket terbit tetapi soalnya draf -> dikecualikan dan tercatat
  const withDraft = publicTryouts({ schema: 1, packages: [base()] }, files);
  assert.equal(withDraft.packages.length, 0);
  assert.match(withDraft.excluded[0], /masih draf/);
});
