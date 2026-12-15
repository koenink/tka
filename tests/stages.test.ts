import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, finishSession, pauseSession, remainingSec, resumeSession, setSelection, goTo } from '../src/logic/session.ts';
import { nextStageStart, restoreRun, serializeRun, stageAnswered, stageBudgetSec, stageCount, stageExpired, stageOf, stageRemainingSec, stageUsedSec } from '../src/logic/stages.ts';
import type { Question } from '../src/logic/types.ts';
import { loadBank, correctSelection } from './helpers.ts';

const T0 = 1_000_000;
const bank = loadBank();
const base = bank.questions[0];

/** Soal tiruan berbasis satu soal nyata, dengan id unik. */
function makeQuestions(n: number): Question[] {
  return Array.from({ length: n }, (_, i) => ({ ...base, id: `t${i}` }));
}

function sessionOf(n: number, limitSec: number | null = 600) {
  return createSession({
    id: 's1',
    mode: 'tryout',
    grade: 9,
    subject: 'MAT',
    chapter: null,
    questions: makeQuestions(n),
    now: T0,
    limitSec,
    packageId: 'pkg-1',
  });
}

test('jumlah tahap dan nomor tahap', () => {
  assert.equal(stageCount(20), 4);
  assert.equal(stageCount(16), 4);
  assert.equal(stageCount(1), 1);
  assert.equal(stageOf(0), 0);
  assert.equal(stageOf(4), 0);
  assert.equal(stageOf(5), 1);
});

test('anggaran tahap proporsional dan jumlahnya sama dengan batas sesi', () => {
  const s = sessionOf(20, 600);
  const budgets = [0, 1, 2, 3].map((t) => stageBudgetSec(s, t)!);
  assert.deepEqual(budgets, [150, 150, 150, 150]);
  assert.equal(budgets.reduce((a, b) => a + b, 0), 600);

  const s2 = sessionOf(18, 360);
  const b2 = [0, 1, 2, 3].map((t) => stageBudgetSec(s2, t)!);
  assert.equal(b2[3], Math.round((360 * 3) / 18));
  assert.equal(b2.reduce((a, b) => a + b, 0), 360);
});

test('tanpa batas waktu tidak ada anggaran tahap', () => {
  const s = sessionOf(10, null);
  assert.equal(stageBudgetSec(s, 0), null);
  assert.equal(stageRemainingSec(s, 0, T0), null);
  assert.equal(stageExpired(s, 0, T0), false);
});

test('waktu tahap berjalan dan habis', () => {
  const s = sessionOf(10, 100); // tiap tahap 50 detik
  assert.equal(stageRemainingSec(s, 0, T0), 50);
  assert.equal(stageRemainingSec(s, 0, T0 + 20_000), 30);
  assert.equal(stageExpired(s, 0, T0 + 49_000), false);
  assert.equal(stageExpired(s, 0, T0 + 50_000), true);
  // tahap kedua belum dimulai, jadi masih penuh
  assert.equal(stageUsedSec(s, 1, T0 + 20_000), 0);
});

test('waktu soal yang sudah ditinggal masuk ke tahap yang benar', () => {
  let s = sessionOf(10, 100);
  s = goTo(s, 1, T0 + 10_000); // 10 dtk di soal 1
  s = goTo(s, 5, T0 + 30_000); // 20 dtk di soal 2 (tahap 1 tetap); masuk tahap 2
  assert.equal(stageUsedSec(s, 0, T0 + 30_000), 30);
  assert.equal(stageUsedSec(s, 1, T0 + 35_000), 5);
  assert.equal(stageRemainingSec(s, 0, T0 + 30_000), 20);
});

test('pindah tahap berikutnya dan jawaban per tahap', () => {
  let s = sessionOf(10, 100);
  s = setSelection(s, s.questions[0].id, correctSelection(s.questions[0]));
  assert.equal(stageAnswered(s, 0), 1);
  assert.equal(nextStageStart(s), 5);
  s = goTo(s, 5, T0 + 1000);
  assert.equal(nextStageStart(s), null);
});

test('jeda membekukan jam dan lanjut menggeser jam sebesar lama jeda', () => {
  let s = sessionOf(10, 100);
  s = pauseSession(s, T0 + 20_000); // 20 dtk terpakai
  assert.equal(remainingSec(s, T0 + 999_000), 80, 'selama jeda sisa waktu tidak berkurang');
  assert.equal(stageRemainingSec(s, 0, T0 + 999_000), 30);
  s = resumeSession(s, T0 + 500_000);
  assert.equal(s.pausedAt, null);
  assert.equal(remainingSec(s, T0 + 500_000), 80);
  assert.equal(stageRemainingSec(s, 0, T0 + 500_000), 30);
  assert.equal(remainingSec(s, T0 + 520_000), 60);
});

test('jeda dan lanjut berulang tidak mengubah sesi yang sudah dijeda atau berjalan', () => {
  let s = sessionOf(5, 100);
  const once = pauseSession(s, T0 + 5000);
  assert.equal(pauseSession(once, T0 + 9000), once);
  assert.equal(resumeSession(s, T0 + 9000), s);
});

test('selesai saat dijeda memakai durasi tanpa jeda', () => {
  let s = sessionOf(5, 600);
  s = pauseSession(s, T0 + 60_000);
  s = resumeSession(s, T0 + 600_000);
  const attempt = finishSession(s, T0 + 660_000);
  // 60 dtk sebelum jeda + 60 dtk setelah lanjut; 480 dtk jeda tidak dihitung
  assert.equal(attempt.durationSec, 120);
});

test('simpan lalu pulihkan: sesi tanpa jeda dianggap dijeda pada waktu simpan', () => {
  const s = sessionOf(10, 100);
  const raw = serializeRun(s, T0 + 15_000);
  const back = restoreRun(raw);
  assert.ok(back);
  assert.equal(back!.pausedAt, T0 + 15_000);
  assert.equal(back!.questions.length, 10);
  const resumed = resumeSession(back!, T0 + 900_000);
  assert.equal(remainingSec(resumed, T0 + 900_000), 85);
});

test('restoreRun menolak data rusak', () => {
  assert.equal(restoreRun('bukan json'), null);
  assert.equal(restoreRun('{"v":2,"savedAt":1,"session":{}}'), null);
  assert.equal(restoreRun(JSON.stringify({ v: 1, savedAt: 1, session: { id: 'x', questions: [] } })), null);
  const s = sessionOf(5, 100);
  const broken = JSON.parse(serializeRun(s, T0));
  broken.session.answers = {};
  assert.equal(restoreRun(JSON.stringify(broken)), null);
});
