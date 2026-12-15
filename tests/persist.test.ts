import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_STATE, normalizeState } from '../src/logic/persist.ts';
import { loadBank, makeAttempt, correctSelection, MON } from './helpers.ts';

const bank = loadBank();
const q = bank.questions.filter((x) => x.grade === 6 && x.subject === 'MAT').slice(0, 2);

test('data rusak atau berversi lain diabaikan', () => {
  assert.deepEqual(normalizeState(null, 10), EMPTY_STATE);
  assert.deepEqual(normalizeState('x', 10), EMPTY_STATE);
  assert.deepEqual(normalizeState({ version: 2, attempts: [] }, 10), EMPTY_STATE);
});

test('profil tidak valid menjadi null dan nilai dibatasi', () => {
  assert.equal(normalizeState({ version: 1, profile: { name: '', grade: 6 }, attempts: [] }, 10).profile, null);
  assert.equal(normalizeState({ version: 1, profile: { name: 'A', grade: 7 }, attempts: [] }, 10).profile, null);
  const p = normalizeState(
    { version: 1, profile: { name: '  Dina  ', grade: 9, dailyGoal: 9999, showNameOnLeaderboard: 'ya' }, attempts: [] },
    10,
  ).profile;
  assert.equal(p?.name, 'Dina');
  assert.equal(p?.dailyGoal, 20);
  assert.equal(p?.showNameOnLeaderboard, false);
  assert.equal(p?.school, '');
});

test('riwayat: entri rusak dibuang, diurutkan, dan dipangkas ke yang terbaru', () => {
  const a1 = makeAttempt(q, correctSelection, MON + 3000, 'practice', 'c');
  const a2 = makeAttempt(q, correctSelection, MON + 1000, 'practice', 'a');
  const a3 = makeAttempt(q, correctSelection, MON + 2000, 'practice', 'b');
  const out = normalizeState({ version: 1, profile: null, attempts: [a1, { id: 1 }, a2, null, a3] }, 2);
  assert.deepEqual(
    out.attempts.map((a) => a.id),
    ['b', 'c'],
  );
});
