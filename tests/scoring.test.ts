import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAnswerRecord, gradeAnswer, questionPoints, summarize } from '../src/logic/scoring.ts';
import type { Question } from '../src/logic/types.ts';

const base = {
  grade: 12 as const,
  subject: 'MAT' as const,
  chapter: 'c',
  competency: 'k',
  group: null,
  stem: 's',
  explanation: 'e',
  status: 'draft' as const,
};
const opts = ['a', 'b', 'c', 'd'].map((id) => ({ id, text: id }));

const single: Question = { ...base, id: 's1', difficulty: 'medium', type: 'single', options: opts, answer: ['b'] };
const multi: Question = { ...base, id: 'm1', difficulty: 'hard', type: 'multi', options: opts, answer: ['a', 'c'] };
const cat: Question = {
  ...base,
  id: 'c1',
  difficulty: 'easy',
  type: 'category',
  options: ['s1', 's2', 's3'].map((id) => ({ id, text: id })),
  answer: { s1: true, s2: false, s3: true },
};

test('single: benar, salah, kosong, dan jawaban ganda', () => {
  assert.deepEqual(gradeAnswer(single, ['b']), { credit: 1, correct: true });
  assert.deepEqual(gradeAnswer(single, ['a']), { credit: 0, correct: false });
  assert.deepEqual(gradeAnswer(single, null), { credit: 0, correct: false });
  assert.deepEqual(gradeAnswer(single, []), { credit: 0, correct: false });
  assert.deepEqual(gradeAnswer(single, ['b', 'a']), { credit: 0, correct: false });
});

test('multi: kredit sebagian dengan penalti pilihan salah', () => {
  assert.deepEqual(gradeAnswer(multi, ['a', 'c']), { credit: 1, correct: true });
  assert.deepEqual(gradeAnswer(multi, ['a']), { credit: 0.5, correct: false });
  assert.deepEqual(gradeAnswer(multi, ['a', 'b']), { credit: 0, correct: false }); // 1 benar - 1 salah = 0
  assert.deepEqual(gradeAnswer(multi, ['a', 'c', 'd']), { credit: 0.5, correct: false }); // 2 - 1 = 1 dari 2
  assert.deepEqual(gradeAnswer(multi, ['b', 'd']), { credit: 0, correct: false }); // tidak negatif
});

test('category: kredit sebanding dengan pernyataan benar; pernyataan kosong dihitung salah', () => {
  assert.deepEqual(gradeAnswer(cat, { s1: true, s2: false, s3: true }), { credit: 1, correct: true });
  const partial = gradeAnswer(cat, { s1: true, s2: true, s3: true });
  assert.ok(Math.abs(partial.credit - 2 / 3) < 1e-9);
  assert.equal(partial.correct, false);
  const missing = gradeAnswer(cat, { s1: true });
  assert.ok(Math.abs(missing.credit - 1 / 3) < 1e-9);
  assert.deepEqual(gradeAnswer(cat, ['s1']), { credit: 0, correct: false });
});

test('poin tertimbang kesulitan', () => {
  assert.equal(questionPoints({ ...single, difficulty: 'easy' }, 1), 10);
  assert.equal(questionPoints({ ...single, difficulty: 'medium' }, 1), 15);
  assert.equal(questionPoints({ ...single, difficulty: 'hard' }, 1), 20);
  assert.equal(questionPoints({ ...single, difficulty: 'hard' }, 0.5), 10);
  assert.equal(questionPoints({ ...single, difficulty: 'easy' }, 0), 0);
});

test('summarize: skor, hitungan benar/salah/kosong, poin, waktu rata-rata', () => {
  const answers = [
    buildAnswerRecord(single, ['b'], 20, false), // benar, 15 poin
    buildAnswerRecord(single, ['a'], 40, false), // salah
    buildAnswerRecord(multi, ['a'], 60, true), // sebagian 0.5, 10 poin
    buildAnswerRecord(cat, null, 0, false), // kosong
  ];
  const s = summarize(answers);
  assert.equal(s.correctCount, 1);
  assert.equal(s.wrongCount, 2);
  assert.equal(s.blankCount, 1);
  assert.equal(s.points, 25);
  assert.equal(s.score, 37.5); // (1 + 0 + 0.5 + 0) / 4 = 0.375
  assert.equal(s.avgTimeSec, 30);
  assert.deepEqual(summarize([]).score, 0);
});
