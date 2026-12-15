import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { validateAll, validateQuestion, nextQuestionId, diffFiles, publicView, serialize, summarize, emptyFile, fileKey } from '../src/schema.js';

const load = () => {
  const files = {};
  for (const f of readdirSync('content/questions')) files[f.replace('.json', '')] = JSON.parse(readFileSync(`content/questions/${f}`, 'utf8'));
  return files;
};
const mini = () => ({
  ...emptyFile('MAT', 6),
  chapters: [{ id: 'c1', title: 'Bab' }], competencies: [{ id: 'k1', title: 'Komp' }],
  questions: [],
});
const q = (o = {}) => ({
  id: 'MAT6-001', chapter: 'c1', competency: 'k1', difficulty: 'easy', type: 'single', group: null, stem: 'Soal?',
  options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }], answer: ['a'], explanation: 'Karena.', status: 'draft', ...o,
});

test('bank seed lolos validasi tanpa galat', () => {
  const r = validateAll(load());
  assert.deepEqual(r.errors, []);
  assert.equal(r.total, 131);
});

test('serialize berkas seed identik dengan isi berkas (tidak ada diff palsu)', () => {
  for (const f of readdirSync('content/questions')) {
    assert.equal(serialize(JSON.parse(readFileSync(`content/questions/${f}`, 'utf8'))), readFileSync(`content/questions/${f}`, 'utf8'));
  }
});

test('validasi soal: aturan per tipe', () => {
  const f = mini();
  const bad = (o) => validateQuestion(q(o), f).errors.map((e) => e.msg).join('|');
  assert.equal(bad({}), '');
  assert.match(bad({ answer: [] }), /tepat 1 kunci/);
  assert.match(bad({ answer: ['z'] }), /kunci tidak ada/);
  assert.match(bad({ options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }] }), /3-5 opsi/);
  assert.match(bad({ options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'A' }, { id: 'c', text: 'C' }] }), /teks opsi ganda/);
  assert.match(bad({ type: 'multi', answer: ['a'] }), /minimal 2 kunci/);
  assert.match(bad({ type: 'multi', answer: ['a', 'b', 'c'] }), /semua opsi benar/);
  assert.match(bad({ explanation: ' ' }), /pembahasan kosong/);
  assert.match(bad({ chapter: 'x' }), /bab tidak ada/);
  assert.match(bad({ group: 'g9' }), /grup tidak ada/);
  const cat = { type: 'category', options: [{ id: 's1', text: 'x' }, { id: 's2', text: 'y' }], answer: { s1: true, s2: false } };
  assert.equal(bad(cat), '');
  assert.match(bad({ ...cat, answer: { s1: true } }), /tidak cocok/);
  assert.match(bad({ ...cat, answer: { s1: 'ya', s2: false } }), /true\/false/);
});

test('id lintas berkas harus unik dan nama berkas harus sesuai isi', () => {
  const a = mini(); a.questions = [q()];
  const b = { ...emptyFile('BIN', 6), chapters: a.chapters, competencies: a.competencies, questions: [q({ id: 'MAT6-001' })] };
  const r = validateAll({ 'mat-6': a, 'bin-6': b, 'salah-nama': a });
  const msgs = r.errors.map((e) => e.msg).join('|');
  assert.match(msgs, /id sama dengan soal di/);
  assert.match(msgs, /nama berkas harus mat-6.json/);
});

test('nextQuestionId: berurutan dan melompati id terpakai', () => {
  const f = mini(); f.questions = [q({ id: 'MAT6-001' }), q({ id: 'MAT6-007' })];
  assert.equal(nextQuestionId({ 'mat-6': f }, 'MAT', 6), 'MAT6-008');
  assert.equal(nextQuestionId({ 'mat-6': f }, 'BIN', 9), 'BIN9-001');
});

test('diffFiles menghitung soal baru/diubah/dihapus', () => {
  const a = mini(); a.questions = [q({ id: 'MAT6-001' }), q({ id: 'MAT6-002' })];
  const b = JSON.parse(JSON.stringify(a));
  b.questions[0].stem = 'Diubah?'; b.questions.pop(); b.questions.push(q({ id: 'MAT6-003' }), q({ id: 'MAT6-004' }));
  const d = diffFiles({ 'mat-6': a }, { 'mat-6': b });
  assert.deepEqual(d, [{ key: 'mat-6', kind: 'diubah', added: 2, removed: 1, changed: 1 }]);
  assert.deepEqual(diffFiles({ 'mat-6': a }, { 'mat-6': JSON.parse(JSON.stringify(a)) }), []);
  assert.equal(diffFiles({}, { 'mat-6': a })[0].kind, 'baru');
});

test('publicView membuang draft dan grup yatim', () => {
  const f = mini();
  f.groups = [{ id: 'G1', stimulus: 's' }, { id: 'G2', stimulus: 't' }];
  f.questions = [q({ id: 'MAT6-001', group: 'G1', status: 'draft' }), q({ id: 'MAT6-002', group: 'G2', status: 'published' }), q({ id: 'MAT6-003', status: 'reviewed' })];
  const p = publicView(f);
  assert.deepEqual(p.questions.map((x) => x.id), ['MAT6-002', 'MAT6-003']);
  assert.deepEqual(p.groups.map((g) => g.id), ['G2']);
  assert.equal(f.questions.length, 3); // asli tidak berubah
  assert.equal(summarize({ 'mat-6': f })[0].draft, 1);
  assert.equal(fileKey('BING', 12), 'bing-12');
});
