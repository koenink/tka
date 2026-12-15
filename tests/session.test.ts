import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  answeredCount,
  checkCurrent,
  createSession,
  currentQuestion,
  finishSession,
  goTo,
  remainingSec,
  setSelection,
  toggleFlag,
} from '../src/logic/session.ts';
import { loadBank, correctSelection, wrongSelection } from './helpers.ts';

const bank = loadBank();
const qs = bank.questions.filter((q) => q.grade === 9 && q.subject === 'MAT').slice(0, 4);
const T0 = 1_000_000_000_000;

function newSession(mode: 'practice' | 'tryout' = 'practice', limitSec: number | null = null) {
  return createSession({ id: 's', mode, grade: 9, subject: 'MAT', chapter: null, questions: qs, now: T0, limitSec });
}

test('latihan: jawaban terkunci setelah diperiksa dan waktu berhenti dihitung', () => {
  let s = newSession();
  const q0 = currentQuestion(s);
  s = setSelection(s, q0.id, correctSelection(q0));
  s = checkCurrent(s, T0 + 12_000);
  assert.equal(s.answers[q0.id].checked, true);
  assert.equal(s.answers[q0.id].timeSec, 12);
  const locked = setSelection(s, q0.id, wrongSelection(q0));
  assert.deepEqual(locked.answers[q0.id].selected, correctSelection(q0));
  s = goTo(s, 1, T0 + 50_000);
  assert.equal(s.answers[q0.id].timeSec, 12, 'waktu soal terperiksa tidak bertambah');
  assert.equal(s.index, 1);
});

test('memeriksa tanpa jawaban tidak mengunci soal', () => {
  const s = newSession();
  const checked = checkCurrent(s, T0 + 1000);
  assert.equal(checked.answers[currentQuestion(s).id].checked, false);
});

test('simulasi: berpindah soal mengakumulasi waktu, tanda ragu, dan hitungan terjawab', () => {
  let s = newSession('tryout', 600);
  const [a, b] = [qs[0], qs[1]];
  s = setSelection(s, a.id, correctSelection(a));
  s = goTo(s, 1, T0 + 20_000);
  s = toggleFlag(s, b.id);
  s = setSelection(s, b.id, wrongSelection(b));
  s = goTo(s, 0, T0 + 50_000);
  assert.equal(s.answers[a.id].timeSec, 20);
  assert.equal(s.answers[b.id].timeSec, 30);
  assert.equal(answeredCount(s), 2);
  assert.equal(s.answers[b.id].flagged, true);
  s = setSelection(s, a.id, wrongSelection(a)); // simulasi: jawaban masih bisa diubah
  assert.deepEqual(s.answers[a.id].selected, wrongSelection(a));
});

test('sisa waktu simulasi', () => {
  const s = newSession('tryout', 600);
  assert.equal(remainingSec(s, T0), 600);
  assert.equal(remainingSec(s, T0 + 100_000), 500);
  assert.equal(remainingSec(s, T0 + 900_000), 0);
  assert.equal(remainingSec(newSession(), T0), null);
});

test('selesai: skor, soal kosong, dan batas durasi simulasi', () => {
  let s = newSession('tryout', 300);
  s = setSelection(s, qs[0].id, correctSelection(qs[0]));
  s = setSelection(s, qs[1].id, wrongSelection(qs[1]));
  const attempt = finishSession(s, T0 + 999_000);
  assert.equal(attempt.answers.length, 4);
  assert.equal(attempt.answers[0].correct, true);
  assert.equal(attempt.answers[1].correct, false);
  assert.equal(attempt.answers[2].selected, null);
  assert.equal(attempt.score, 25);
  assert.equal(attempt.durationSec, 300, 'durasi dibatasi limit');
  assert.equal(attempt.mode, 'tryout');
});

test('waktu per soal dibatasi 10 menit', () => {
  let s = newSession();
  s = setSelection(s, qs[0].id, correctSelection(qs[0]));
  const attempt = finishSession(s, T0 + 5 * 60 * 60 * 1000);
  assert.equal(attempt.answers[0].timeSec, 600);
});
