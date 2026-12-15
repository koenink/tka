import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Alert } from 'react-native';
import { SESSION_DEFAULTS, subjectsForGrade } from '../logic/curriculum';
import { dayKey } from '../logic/dates';
import { pickDaily, pickPractice, pickRemedial, pickTryout, shuffleOptions } from '../logic/selection';
import { questionHistory } from '../logic/stats';
import type { Question, SessionMode, SubjectCode, TryoutPackage } from '../logic/types';
import { useApp } from './AppContext';
import { useSession } from './SessionContext';

/** Pembantu untuk memulai berbagai jenis sesi dari layar mana pun. */
export function useStartSession() {
  const { bank, attempts, profile } = useApp();
  const { start } = useSession();
  const router = useRouter();
  const history = useMemo(() => questionHistory(attempts), [attempts]);

  const gradeQuestions = useMemo(
    () => (profile ? bank.questions.filter((q) => q.grade === profile.grade && subjectsForGrade(profile.grade).includes(q.subject)) : []),
    [bank, profile],
  );

  const remedialAll = useMemo(() => pickRemedial(gradeQuestions, history, 9999), [gradeQuestions, history]);

  function begin(opts: {
    mode: SessionMode;
    subject: SubjectCode | 'ALL';
    chapter: string | null;
    questions: Question[];
    seed: string;
    limitSec?: number | null;
    packageId?: string | null;
    emptyTitle: string;
    emptyBody: string;
  }) {
    if (!profile) return;
    if (opts.questions.length === 0) {
      Alert.alert(opts.emptyTitle, opts.emptyBody);
      return;
    }
    start({
      mode: opts.mode,
      grade: profile.grade,
      subject: opts.subject,
      chapter: opts.chapter,
      questions: shuffleOptions(opts.questions, opts.seed),
      limitSec: opts.limitSec ?? null,
      packageId: opts.packageId ?? null,
    });
    router.push('/session');
  }

  return {
    /** Memulai paket tryout resmi: urutan soal tetap, opsi diacak per percobaan, waktu dari paket. */
    pkg(pkg: TryoutPackage, questions: Question[]) {
      const seed = `pkg:${pkg.id}:${Date.now()}`;
      begin({
        mode: 'tryout',
        subject: pkg.subject,
        chapter: null,
        questions,
        seed,
        limitSec: pkg.durationMin * 60,
        packageId: pkg.id,
        emptyTitle: 'Paket belum siap',
        emptyBody: 'Soal paket ini belum lengkap di perangkat ini.',
      });
    },

    /** jumlah soal yang menunggu diulang */
    remedialCount: remedialAll.length,

    chapter(chapterId: string) {
      const chapter = bank.chapterById[chapterId];
      const qs = gradeQuestions.filter((q) => q.chapter === chapterId);
      const seed = `p:${chapterId}:${Date.now()}`;
      begin({
        mode: 'practice',
        subject: chapter?.subject ?? 'ALL',
        chapter: chapterId,
        questions: pickPractice(qs, history, SESSION_DEFAULTS.practiceCount, seed),
        seed,
        emptyTitle: 'Belum ada soal',
        emptyBody: 'Bab ini belum memiliki soal.',
      });
    },

    daily() {
      const day = dayKey(Date.now());
      begin({
        mode: 'daily',
        subject: 'ALL',
        chapter: null,
        questions: pickDaily(gradeQuestions, day, profile?.grade ?? 0, SESSION_DEFAULTS.dailyCount),
        seed: `daily:${day}`,
        emptyTitle: 'Belum ada soal',
        emptyBody: 'Belum ada soal untuk kuis harian.',
      });
    },

    remedial() {
      begin({
        mode: 'remedial',
        subject: 'ALL',
        chapter: null,
        questions: pickRemedial(gradeQuestions, history, SESSION_DEFAULTS.remedialCount),
        seed: `r:${Date.now()}`,
        emptyTitle: 'Belum ada yang perlu diulang',
        emptyBody: 'Soal yang kamu jawab salah akan muncul di sini untuk dilatih ulang.',
      });
    },

    tryout(subject: SubjectCode) {
      const pool = gradeQuestions.filter((q) => q.subject === subject);
      const seed = `t:${subject}:${Date.now()}`;
      const picked = pickTryout(pool, SESSION_DEFAULTS.tryoutMaxQuestions, seed);
      begin({
        mode: 'tryout',
        subject,
        chapter: null,
        questions: picked,
        seed,
        limitSec: picked.length * SESSION_DEFAULTS.tryoutMinutesPerQuestion * 60,
        emptyTitle: 'Belum ada soal',
        emptyBody: 'Mapel ini belum memiliki soal.',
      });
    },
  };
}
