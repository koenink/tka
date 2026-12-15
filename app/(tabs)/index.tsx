import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { GRADE_INFO, SUBJECT_INFO, subjectsForGrade } from '../../src/logic/curriculum';
import { answeredToday, currentStreak, recommendChapter, subjectProgress } from '../../src/logic/stats';
import { useApp } from '../../src/state/AppContext';
import { useSession } from '../../src/state/SessionContext';
import { useStartSession } from '../../src/state/useStartSession';
import { Bar, Button, Card, Row, Screen, T } from '../../src/ui/kit';
import { colors } from '../../src/ui/theme';

export default function Home() {
  const { profile, attempts, bank } = useApp();
  const router = useRouter();
  const starter = useStartSession();
  const { session: runningSession } = useSession();

  const now = Date.now();
  const grade = profile?.grade ?? 6;
  const subjects = subjectsForGrade(grade);
  const streak = useMemo(() => currentStreak(attempts, now), [attempts, now]);
  const today = useMemo(() => answeredToday(attempts, now), [attempts, now]);
  const rec = useMemo(() => recommendChapter(bank, grade, subjects, attempts), [bank, grade, subjects, attempts]);

  if (!profile) return null;
  const goal = profile.dailyGoal;
  const recChapter = rec ? bank.chapterById[rec.chapterId] : null;
  const recWhy = rec?.reason === 'weak' ? 'Bab ini perlu dilatih lagi' : rec?.reason === 'start' ? 'Mulai dari sini' : 'Lanjutkan bab ini';

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <T v="h1">{`Halo, ${profile.name}`}</T>
          <T v="muted">{`${GRADE_INFO[grade].label} · ${GRADE_INFO[grade].level}`}</T>
        </View>
        <View style={{ backgroundColor: colors.warnSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
          <T v="small" style={{ color: colors.warn, fontWeight: '700' }}>{`${streak} hari beruntun`}</T>
        </View>
      </Row>

      {runningSession ? (
        <Card tone="soft">
          <T v="h3">{runningSession.packageId ? 'SIMTRO belum selesai' : 'Sesi belum selesai'}</T>
          <T v="muted">{`Soal ${runningSession.index + 1} dari ${runningSession.questions.length}. Waktu berhenti saat disimpan.`}</T>
          <Button label="Lanjutkan" onPress={() => router.push('/session')} style={{ marginTop: 8 }} />
        </Card>
      ) : null}

      {recChapter ? (
        <Card tone="primary">
          <T v="label" style={{ color: '#E8E9FB' }}>{recWhy.toUpperCase()}</T>
          <T v="h2" style={{ color: colors.white }}>{`${SUBJECT_INFO[recChapter.subject].name} · ${recChapter.title}`}</T>
          <Button label="Latihan sekarang" variant="secondary" onPress={() => starter.chapter(recChapter.id)} />
        </Card>
      ) : null}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h3">Target hari ini</T>
          <T v="muted">{`${Math.min(today, goal)} dari ${goal} soal`}</T>
        </Row>
        <Bar value={today / goal} color={today >= goal ? colors.success : colors.primary} />
      </Card>

      <T v="h2">Progres mapel</T>
      <Card>
        {subjects.map((s) => {
          const p = subjectProgress(attempts, bank.questions, s, grade);
          return (
            <View key={s} style={{ gap: 4, marginBottom: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="small" style={{ fontWeight: '700' }}>{SUBJECT_INFO[s].name}</T>
                <T v="muted">{`${p.answered}/${p.total} soal`}</T>
              </Row>
              <Bar value={p.total ? p.answered / p.total : 0} />
            </View>
          );
        })}
      </Card>

      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1 }} onPress={() => starter.daily()} accessibilityLabel="Kuis harian">
          <T v="h3">Kuis harian</T>
          <T v="muted">10 soal, set sama untuk semua siswa kelasmu hari ini</T>
        </Card>
        <Card style={{ flex: 1 }} onPress={() => router.push('/(tabs)/practice')} accessibilityLabel="Simulasi acak">
          <T v="h3">Simulasi acak</T>
          <T v="muted">Berwaktu, meniru ujian berbasis komputer</T>
        </Card>
      </Row>

      {starter.remedialCount > 0 ? (
        <Card tone="warn" onPress={() => starter.remedial()} accessibilityLabel="Ulangi soal yang salah">
          <T v="h3" style={{ color: colors.warn }}>{`${starter.remedialCount} soal perlu diulang`}</T>
          <T v="small">Latih ulang soal yang terakhir kamu jawab salah.</T>
        </Card>
      ) : null}
    </Screen>
  );
}
