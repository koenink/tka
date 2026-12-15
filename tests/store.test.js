import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { getOrCreateFile, ensureEntity, ensureGroup, saveQuestion, deleteQuestions, setStatus, removeEntity, usageCount, filterQuestions, findQuestion } from '../src/store.js';
import { validateAll } from '../src/schema.js';

const load = () => {
  const files = {};
  for (const f of readdirSync('content/questions')) files[f.replace('.json', '')] = JSON.parse(readFileSync(`content/questions/${f}`, 'utf8'));
  return files;
};

test('simpan soal baru: id otomatis, bab/kompetensi/grup baru, hasil valid', () => {
  const files = load();
  const f = getOrCreateFile(files, 'MAT', 6);
  const chapter = ensureEntity(f, 'chapters', 'Bab Baru Ini');
  const competency = ensureEntity(f, 'competencies', 'Komp Baru');
  const group = ensureGroup(f, 'Data bersama');
  const id = saveQuestion(files, 'mat-6', {
    chapter, competency, difficulty: 'easy', type: 'single', group, stem: 'S?',
    options: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }, { id: 'c', text: 'z' }], answer: ['b'], explanation: 'E.', status: 'draft',
  });
  assert.equal(id, 'MAT6-024');
  assert.equal(chapter, 'mat6-bab-baru-ini');
  assert.equal(group, 'MAT6-G' + (files['mat-6'].groups.length)); // melanjutkan nomor grup yang ada
  assert.equal(ensureEntity(f, 'chapters', ' bab baru ini '), chapter); // tidak menggandakan
  assert.deepEqual(validateAll(files).errors, []);
});

test('simpan dengan id yang ada = mengganti di tempat (urutan tetap)', () => {
  const files = load();
  const q = { ...files['mat-6'].questions[3], stem: 'Diganti?' };
  saveQuestion(files, 'mat-6', q);
  assert.equal(files['mat-6'].questions[3].stem, 'Diganti?');
  assert.equal(files['mat-6'].questions.length, 23);
});

test('hapus soal membuang grup yatim; ubah status massal', () => {
  const files = load();
  const f = files['bin-6'];
  const gid = f.questions.find((q) => q.group).group;
  const ids = f.questions.filter((q) => q.group === gid).map((q) => q.id);
  assert.ok(ids.length >= 1);
  assert.equal(deleteQuestions(files, ids), ids.length);
  assert.ok(!f.groups.some((g) => g.id === gid));
  assert.equal(setStatus(files, ['MAT6-001', 'MAT6-002', 'NOPE'], 'reviewed'), 2);
  assert.equal(setStatus(files, ['MAT6-001'], 'reviewed'), 0);
  assert.deepEqual(validateAll(files).errors, []);
});

test('hapus bab hanya bila tidak dipakai', () => {
  const files = load();
  const f = files['mat-6'];
  const used = f.chapters[0].id;
  assert.ok(usageCount(f, 'chapters', used) > 0);
  assert.equal(removeEntity(f, 'chapters', used), false);
  const fresh = ensureEntity(f, 'chapters', 'Kosong');
  assert.equal(removeEntity(f, 'chapters', fresh), true);
});

test('filter dan cari', () => {
  const files = load();
  assert.equal(filterQuestions(files, {}).length, 131);
  assert.equal(filterQuestions(files, { grade: '12', subject: 'BING' }).length, 14);
  assert.equal(filterQuestions(files, { status: 'published' }).length, 0);
  const one = filterQuestions(files, { q: 'MAT6-001' });
  assert.equal(one.length, 1);
  assert.equal(findQuestion(files, 'MAT6-001').key, 'mat-6');
  assert.equal(findQuestion(files, 'nope'), null);
});
