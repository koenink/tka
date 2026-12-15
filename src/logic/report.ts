import { GRADE_INFO } from './curriculum.ts';
import { dayKey, shortDate, weekStartKey } from './dates.ts';
import { weeklyPoints } from './leaderboard.ts';
import { isEmptySelection } from './scoring.ts';
import { competencyStats, currentStreak, strongestAndWeakest } from './stats.ts';
import type { Attempt, Bank, Profile } from './types.ts';

/** Teks laporan mingguan yang dapat dibagikan ke orang tua atau guru. */
export function buildWeeklyReport(profile: Profile, attempts: Attempt[], bank: Bank, now: number): string {
  const week = weekStartKey(now);
  const inWeek = attempts.filter((a) => weekStartKey(a.finishedAt) === week);
  let answered = 0;
  let correct = 0;
  let timeSec = 0;
  for (const at of inWeek) {
    timeSec += at.durationSec;
    for (const a of at.answers) {
      if (isEmptySelection(a.selected)) continue;
      answered++;
      if (a.correct) correct++;
    }
  }
  const days = new Set(inWeek.map((a) => dayKey(a.finishedAt)));
  const stats = competencyStats(inWeek, bank.byId);
  const { strongest, weakest } = strongestAndWeakest(stats, 3);
  const pts = weeklyPoints(attempts, bank.byId, now);
  const minutes = Math.round(timeSec / 60);
  const title = (id: string | undefined) => (id ? (bank.competencies[id] ?? id) : '-');

  const lines = [
    `Laporan belajar mingguan: ${profile.name}`,
    `${GRADE_INFO[profile.grade].label} (${GRADE_INFO[profile.grade].level})`,
    `Pekan ${shortDate(week)} sampai hari ini`,
    '',
    `Sesi latihan: ${inWeek.length}`,
    `Hari aktif: ${days.size} dari 7`,
    `Soal dikerjakan: ${answered}`,
    `Akurasi: ${answered ? Math.round((correct / answered) * 100) : 0}%`,
    `Waktu belajar: sekitar ${minutes} menit`,
    `Hari beruntun saat ini: ${currentStreak(attempts, now)}`,
    `Poin pekan ini: ${pts.total}`,
    '',
    `Topik terkuat: ${title(strongest?.competency)}`,
    `Perlu didampingi: ${title(weakest?.competency)}`,
    '',
    'Dibuat oleh aplikasi Latihan TKA (soal beta, belum ditelaah guru).',
  ];
  return lines.join('\n');
}
