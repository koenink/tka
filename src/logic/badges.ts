import { isEmptySelection } from './scoring.ts';
import { chapterProgress, longestStreak } from './stats.ts';
import type { Attempt, Bank } from './types.ts';

export interface BadgeDef {
  code: string;
  title: string;
  description: string;
}

export const BADGES: BadgeDef[] = [
  { code: 'first_session', title: 'Langkah pertama', description: 'Selesaikan sesi latihan pertamamu.' },
  { code: 'streak_3', title: '3 hari beruntun', description: 'Berlatih 3 hari berturut-turut.' },
  { code: 'streak_7', title: '7 hari beruntun', description: 'Berlatih 7 hari berturut-turut.' },
  { code: 'first_tryout', title: 'Simulasi pertama', description: 'Selesaikan satu simulasi acak atau paket tryout.' },
  { code: 'chapter_done', title: 'Satu bab tuntas', description: 'Jawab benar semua soal dalam satu bab.' },
  { code: 'answered_100', title: '100 soal', description: 'Kerjakan 100 soal.' },
  { code: 'answered_500', title: '500 soal', description: 'Kerjakan 500 soal.' },
  { code: 'accuracy_80', title: 'Akurasi 80%', description: 'Capai akurasi 80% setelah minimal 50 soal.' },
];

export function evaluateBadges(attempts: Attempt[], bank: Bank): string[] {
  const earned: string[] = [];
  let answered = 0;
  let correct = 0;
  for (const at of attempts) {
    for (const a of at.answers) {
      if (isEmptySelection(a.selected)) continue;
      answered++;
      if (a.correct) correct++;
    }
  }
  if (attempts.length >= 1) earned.push('first_session');
  const streak = longestStreak(attempts);
  if (streak >= 3) earned.push('streak_3');
  if (streak >= 7) earned.push('streak_7');
  if (attempts.some((a) => a.mode === 'tryout')) earned.push('first_tryout');
  if (
    bank.chapters.some((c) => {
      const p = chapterProgress(attempts, bank.questions, c.id);
      return p.total > 0 && p.mastered === p.total;
    })
  ) {
    earned.push('chapter_done');
  }
  if (answered >= 100) earned.push('answered_100');
  if (answered >= 500) earned.push('answered_500');
  if (answered >= 50 && correct / answered >= 0.8) earned.push('accuracy_80');
  return earned;
}
