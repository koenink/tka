import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateBadges } from '../src/logic/badges.ts';
import { addDays, dayKey, daysBetween, weekStartKey } from '../src/logic/dates.ts';
import { DAILY_BONUS, displayLabel, weeklyPoints } from '../src/logic/leaderboard.ts';
import { buildWeeklyReport } from '../src/logic/report.ts';
import {
  answeredToday,
  chapterProgress,
  competencyStats,
  currentStreak,
  longestStreak,
  overview,
  recommendChapter,
  strongestAndWeakest,
  weeklyTrend,
} from '../src/logic/stats.ts';
import type { Profile } from '../src/logic/types.ts';
import { loadBank, makeAttempt, correctSelection, wrongSelection, MON, DAY } from './helpers.ts';

const bank = loadBank();
const mat12 = bank.questions.filter((q) => q.grade === 12 && q.subject === 'MAT');
const eksp = mat12.filter((q) => q.chapter === 'mat12-eksplog');

test('tanggal: hari dan pekan memakai WIB, pekan dimulai Senin', () => {
  // 1 Nov 2026 (Minggu) 20:00 UTC = 2 Nov 03:00 WIB -> sudah Senin
  const sundayNightUtc = Date.UTC(2026, 10, 1, 20, 0, 0);
  assert.equal(dayKey(sundayNightUtc), '2026-11-02');
  assert.equal(weekStartKey(sundayNightUtc), '2026-11-02');
  assert.equal(weekStartKey(Date.UTC(2026, 10, 1, 10, 0, 0)), '2026-10-26'); // Minggu siang WIB
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(daysBetween('2026-10-31', '2026-11-02'), 2);
});

test('hari beruntun: tetap hidup jika kemarin aktif, putus jika terlewat', () => {
  const at = (n: number) => makeAttempt(eksp.slice(0, 1), correctSelection, MON + n * DAY, 'practice', `d${n}`);
  const three = [at(0), at(1), at(2)];
  assert.equal(currentStreak(three, MON + 2 * DAY + 3600_000), 3);
  assert.equal(currentStreak(three, MON + 3 * DAY + 3600_000), 3, 'belum berlatih hari ini tetapi kemarin aktif');
  assert.equal(currentStreak(three, MON + 4 * DAY), 0);
  const gap = [at(0), at(1), at(3), at(4), at(5)];
  assert.equal(longestStreak(gap), 3);
  assert.equal(currentStreak(gap, MON + 5 * DAY + 1000), 3);
});

test('progres bab, akurasi, dan waktu rata-rata', () => {
  const attempt = makeAttempt(eksp, (q, i) => (i < 3 ? correctSelection(q) : wrongSelection(q)), MON);
  const p = chapterProgress([attempt], bank.questions, 'mat12-eksplog');
  assert.deepEqual(p, { total: eksp.length, answered: eksp.length, mastered: 3 });
  const o = overview([attempt]);
  assert.equal(o.answered, eksp.length);
  assert.equal(o.accuracy, 3 / eksp.length);
  assert.equal(o.avgTimeSec, 30);
  assert.equal(answeredToday([attempt], MON + 1000), eksp.length);
  assert.equal(answeredToday([attempt], MON + DAY), 0);
});

test('kompetensi terkuat dan terlemah membutuhkan minimal 3 jawaban', () => {
  const good = bank.questions.filter((q) => q.competency === 'mat12-sifat-logaritma');
  const attempts = [
    makeAttempt(good, correctSelection, MON, 'practice', 'g1'),
    makeAttempt(good, correctSelection, MON + 1000, 'practice', 'g2'),
    makeAttempt(good, correctSelection, MON + 2000, 'practice', 'g3'),
  ];
  const stats = competencyStats(attempts, bank.byId);
  assert.ok(stats.every((s) => s.answered >= 2));
  const { strongest, weakest } = strongestAndWeakest(stats, 3);
  assert.ok(strongest && strongest.accuracy === 1);
  assert.equal(weakest, null, 'hanya satu kompetensi: tidak ada yang "terlemah"');
  const none = strongestAndWeakest(stats, 99);
  assert.equal(none.strongest, null);
});

test('tren mingguan: pekan kosong bernilai null dan urut dari tertua', () => {
  const a1 = makeAttempt(eksp, correctSelection, MON, 'practice', 'w1'); // skor 100 pekan ini
  const a2 = makeAttempt(eksp, wrongSelection, MON - 7 * DAY, 'practice', 'w0'); // skor 0 pekan lalu
  const trend = weeklyTrend([a1, a2], MON + 2 * DAY, 4);
  assert.equal(trend.length, 4);
  assert.equal(trend[3].weekStart, '2026-11-02');
  assert.equal(trend[3].avgScore, 100);
  assert.equal(trend[2].avgScore, 0);
  assert.equal(trend[0].avgScore, null);
});

test('poin pekanan: satu soal dihitung sekali (anti-farming) ditambah bonus hari aktif', () => {
  const one = eksp[0];
  const repeat = [0, 1, 2, 3].map((i) => makeAttempt([one], correctSelection, MON + i * 1000, 'practice', `r${i}`));
  const w = weeklyPoints(repeat, bank.byId, MON + 5000);
  const single = weeklyPoints(repeat.slice(0, 1), bank.byId, MON + 5000);
  assert.equal(w.questionPoints, single.questionPoints, 'mengulang soal sama tidak menambah poin');
  assert.equal(w.activeDays, 1);
  assert.equal(w.bonus, DAILY_BONUS);
  // pengerjaan pekan lalu tidak ikut
  const old = makeAttempt([one], correctSelection, MON - 3 * DAY, 'practice', 'old');
  assert.equal(weeklyPoints([old], bank.byId, MON + 5000).total, 0);
  // salah lalu benar: poin terbaik yang dihitung
  const wrongFirst = makeAttempt([one], wrongSelection, MON, 'practice', 'wf');
  const rightLater = makeAttempt([one], correctSelection, MON + 1000, 'practice', 'rl');
  assert.equal(weeklyPoints([wrongFirst, rightLater], bank.byId, MON + 5000).questionPoints, single.questionPoints);
});

test('label peringkat: inisial secara default, nama jika diizinkan', () => {
  assert.equal(displayLabel('Bintang Surya', false), 'B. S.');
  assert.equal(displayLabel('  rafa  ', false), 'R.');
  assert.equal(displayLabel('Bintang Surya', true), 'Bintang Surya');
  assert.equal(displayLabel('', false), '?');
  assert.equal(displayLabel('Ahmad Budi Candra Dewi', false), 'A. B. C.');
});

test('lencana', () => {
  assert.deepEqual(evaluateBadges([], bank), []);
  const attempts = [0, 1, 2].map((i) => makeAttempt(eksp, correctSelection, MON + i * DAY, 'practice', `b${i}`));
  const badges = evaluateBadges(attempts, bank);
  assert.ok(badges.includes('first_session'));
  assert.ok(badges.includes('streak_3'));
  assert.ok(badges.includes('chapter_done'));
  assert.ok(!badges.includes('first_tryout'));
  assert.ok(!badges.includes('answered_100'));
  const tryout = makeAttempt(eksp, correctSelection, MON, 'tryout', 't');
  assert.ok(evaluateBadges([tryout], bank).includes('first_tryout'));
});

test('rekomendasi bab: bab lemah didahulukan, selain itu bab yang belum selesai', () => {
  const none = recommendChapter(bank, 12, ['MAT'], []);
  assert.deepEqual(none, { chapterId: 'mat12-eksplog', reason: 'start' });
  const weakAttempts = [0, 1].map((i) => makeAttempt(eksp, wrongSelection, MON + i * 1000, 'practice', `x${i}`));
  const weak = recommendChapter(bank, 12, ['MAT'], weakAttempts);
  assert.deepEqual(weak, { chapterId: 'mat12-eksplog', reason: 'weak' });
  const doneAttempt = makeAttempt(eksp, correctSelection, MON, 'practice', 'ok');
  const next = recommendChapter(bank, 12, ['MAT'], [doneAttempt]);
  assert.equal(next?.chapterId, 'mat12-kuadrat');
});

test('laporan mingguan memuat nama, kelas, dan angka utama', () => {
  const profile: Profile = { name: 'Bintang', grade: 12, school: '', showNameOnLeaderboard: false, dailyGoal: 20, createdAt: MON };
  const attempts = [makeAttempt(eksp, (q, i) => (i === 0 ? wrongSelection(q) : correctSelection(q)), MON, 'practice', 'rep')];
  const text = buildWeeklyReport(profile, attempts, bank, MON + 3600_000);
  assert.match(text, /Bintang/);
  assert.match(text, /Kelas 12/);
  assert.match(text, /Soal dikerjakan: 4/);
  assert.match(text, /Akurasi: 75%/);
  assert.match(text, /Sesi latihan: 1/);
});
