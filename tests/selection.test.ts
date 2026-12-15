import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupUnits, pickDaily, pickPractice, pickRemedial, pickTryout, shuffleOptions } from '../src/logic/selection.ts';
import { questionHistory } from '../src/logic/stats.ts';
import { makeRng, shuffle } from '../src/logic/rng.ts';
import { loadBank, makeAttempt, correctSelection, wrongSelection, MON } from './helpers.ts';

const bank = loadBank();
const mat12 = bank.questions.filter((q) => q.grade === 12 && q.subject === 'MAT');
const grade12 = bank.questions.filter((q) => q.grade === 12);

function groupsContiguous(list: { group: string | null }[]): boolean {
  const closed = new Set<string>();
  let cur: string | null = null;
  for (const q of list) {
    if (q.group !== cur) {
      if (cur) closed.add(cur);
      if (q.group && closed.has(q.group)) return false;
      cur = q.group;
    }
  }
  return true;
}

test('rng deterministik dan shuffle tidak menghilangkan item', () => {
  const a = shuffle([1, 2, 3, 4, 5, 6, 7, 8], makeRng('x'));
  const b = shuffle([1, 2, 3, 4, 5, 6, 7, 8], makeRng('x'));
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('groupUnits menyatukan soal grup', () => {
  const units = groupUnits(mat12);
  const grouped = units.find((u) => u.length > 1);
  assert.ok(grouped && grouped.every((q) => q.group === grouped[0].group));
  assert.equal(units.flat().length, mat12.length);
});

test('latihan: jumlah sesuai, tanpa duplikat, soal baru lebih dulu, grup tetap utuh', () => {
  const chapter = mat12.filter((q) => q.chapter === 'mat12-statpeluang');
  const history = questionHistory([makeAttempt(chapter.slice(0, 3), (q) => correctSelection(q), MON)]);
  const picked = pickPractice(chapter, history, 4, 'seed1');
  assert.ok(picked.length >= 1 && picked.length <= 4);
  assert.equal(new Set(picked.map((q) => q.id)).size, picked.length);
  assert.ok(groupsContiguous(picked));
  const seenIds = new Set(Object.keys(history));
  const firstUnseen = picked.findIndex((q) => !seenIds.has(q.id));
  const lastSeen = picked.map((q) => seenIds.has(q.id)).lastIndexOf(true);
  if (firstUnseen !== -1 && lastSeen !== -1) assert.ok(firstUnseen < lastSeen || lastSeen === -1);
});

test('latihan: soal yang pernah salah didahulukan dibanding yang pernah benar', () => {
  const chapter = mat12.filter((q) => q.chapter === 'mat12-eksplog'); // 4 soal tunggal
  const wrongOne = chapter[0];
  const rightOnes = chapter.slice(1);
  const history = questionHistory([
    makeAttempt([wrongOne], (q) => wrongSelection(q), MON, 'practice', 'w'),
    makeAttempt(rightOnes, (q) => correctSelection(q), MON + 1000, 'practice', 'r'),
  ]);
  const picked = pickPractice(chapter, history, 1, 'seedX');
  assert.equal(picked[0].id, wrongOne.id);
});

test('kuis harian: deterministik per hari dan kelas, berganti di hari lain', () => {
  const a = pickDaily(grade12, '2026-11-02', 12, 10).map((q) => q.id);
  const b = pickDaily(grade12, '2026-11-02', 12, 10).map((q) => q.id);
  const c = pickDaily(grade12, '2026-11-03', 12, 10).map((q) => q.id);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.ok(a.length > 0 && a.length <= 10);
  const subjects = new Set(pickDaily(grade12, '2026-11-02', 12, 10).map((q) => q.subject));
  assert.ok(subjects.size >= 2, 'mapel harus bergilir');
});

test('remedial: hanya soal yang terakhir salah, yang terbaru dulu', () => {
  const qs = mat12.filter((q) => q.chapter === 'mat12-eksplog');
  const history = questionHistory([
    makeAttempt([qs[0]], (q) => wrongSelection(q), MON, 'practice', 'a'),
    makeAttempt([qs[1]], (q) => wrongSelection(q), MON + 5000, 'practice', 'b'),
    makeAttempt([qs[2]], (q) => correctSelection(q), MON + 6000, 'practice', 'c'),
  ]);
  const picked = pickRemedial(qs, history, 10).map((q) => q.id);
  assert.deepEqual(picked, [qs[1].id, qs[0].id]);
  // salah lalu benar pada percobaan berikutnya -> keluar dari daftar remedial
  const fixed = questionHistory([
    makeAttempt([qs[0]], (q) => wrongSelection(q), MON, 'practice', 'a'),
    makeAttempt([qs[0]], (q) => correctSelection(q), MON + 9000, 'practice', 'd'),
  ]);
  assert.deepEqual(pickRemedial(qs, fixed, 10), []);
});

test('simulasi: deterministik, tersebar antar-bab, menghormati ukuran', () => {
  const a = pickTryout(mat12, 12, 'tryout-1').map((q) => q.id);
  const b = pickTryout(mat12, 12, 'tryout-1').map((q) => q.id);
  assert.deepEqual(a, b);
  assert.ok(a.length > 0 && a.length <= 12);
  assert.equal(new Set(a).size, a.length);
  const chapters = new Set(pickTryout(mat12, 12, 'tryout-1').map((q) => q.chapter));
  assert.ok(chapters.size >= 4);
  assert.ok(groupsContiguous(pickTryout(mat12, 12, 'tryout-1')));
});

test('shuffleOptions mengacak opsi tetapi kunci jawaban tetap benar', () => {
  const shuffled = shuffleOptions(mat12, 'sess');
  let moved = 0;
  for (let i = 0; i < mat12.length; i++) {
    const orig = mat12[i];
    const s = shuffled[i];
    assert.equal(s.id, orig.id);
    assert.deepEqual([...s.options.map((o) => o.id)].sort(), [...orig.options.map((o) => o.id)].sort());
    assert.deepEqual(s.answer, orig.answer);
    if (orig.type !== 'category' && s.options.map((o) => o.id).join() !== orig.options.map((o) => o.id).join()) moved++;
    if (orig.type === 'category') assert.deepEqual(s.options, orig.options);
  }
  assert.ok(moved > 0);
});
