import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, View } from 'react-native';
import { SESSION_DEFAULTS, SUBJECT_INFO, subjectsForGrade } from '../../src/logic/curriculum';
import { subjectProgress } from '../../src/logic/stats';
import type { SubjectCode } from '../../src/logic/types';
import { useApp } from '../../src/state/AppContext';
import { tryoutPackages } from '../../src/content';
import { packageProgress, resolvePackage, visiblePackages } from '../../src/logic/tryout';
import { formatDuration } from '../../src/ui/format';
import { useStartSession } from '../../src/state/useStartSession';
import { Bar, Button, Card, Row, Screen, T } from '../../src/ui/kit';

export default function Practice() {
  const { profile, attempts, bank } = useApp();
  const router = useRouter();
  const starter = useStartSession();
  if (!profile) return null;
  const subjects = subjectsForGrade(profile.grade);
  const packages = visiblePackages(tryoutPackages, profile.grade);

  const confirmPackage = (id: string) => {
    const pkg = packages.find((p) => p.id === id);
    if (!pkg) return;
    const r = resolvePackage(pkg, bank);
    Alert.alert(
      pkg.title,
      `${r.questions.length} soal, waktu ${formatDuration(pkg.durationMin * 60)}. Waktu langsung berjalan saat dimulai. Jika waktu habis, jawaban otomatis dikumpulkan. Mulai sekarang?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Mulai', onPress: () => starter.pkg(pkg, r.questions) },
      ],
    );
  };

  const confirmTryout = (s: SubjectCode) => {
    const total = bank.questions.filter((q) => q.grade === profile.grade && q.subject === s).length;
    const n = Math.min(SESSION_DEFAULTS.tryoutMaxQuestions, total);
    const minutes = n * SESSION_DEFAULTS.tryoutMinutesPerQuestion;
    Alert.alert(
      `Simulasi ${SUBJECT_INFO[s].name}`,
      `${n} soal, waktu ${minutes} menit. Waktu berjalan terus sampai selesai dan pembahasan baru muncul setelah simulasi selesai. Mulai sekarang?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Mulai', onPress: () => starter.tryout(s) },
      ],
    );
  };

  return (
    <Screen>
      <T v="h1">Latihan</T>

      <Card onPress={() => starter.daily()} accessibilityLabel="Kuis harian">
        <T v="h3">Kuis harian</T>
        <T v="muted">10 soal campuran mapel, berganti tiap hari.</T>
      </Card>

      <Card tone={starter.remedialCount > 0 ? 'warn' : 'plain'} onPress={() => starter.remedial()} accessibilityLabel="Remedial">
        <T v="h3">Remedial</T>
        <T v="muted">
          {starter.remedialCount > 0 ? `${starter.remedialCount} soal yang terakhir salah menunggu diulang.` : 'Belum ada soal yang perlu diulang.'}
        </T>
      </Card>

      <T v="h2">Latihan per mapel</T>
      {subjects.map((s) => {
        const p = subjectProgress(attempts, bank.questions, s, profile.grade);
        return (
          <Card key={s} onPress={() => router.push(`/subject/${s}`)} accessibilityLabel={`Mapel ${SUBJECT_INFO[s].name}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h3">{SUBJECT_INFO[s].name}</T>
              <T v="muted">{`${p.answered}/${p.total} soal`}</T>
            </Row>
            <Bar value={p.total ? p.answered / p.total : 0} />
            <T v="muted">{`${p.mastered} soal sudah dijawab benar`}</T>
          </Card>
        );
      })}

      <T v="h2">Paket tryout</T>
      <T v="muted">Soal tetap yang sama untuk semua siswa di kelasmu. Waktu berjalan terus, dan pembahasan muncul setelah selesai.</T>
      {packages.length === 0 ? <T v="muted">Belum ada paket tryout untuk kelasmu.</T> : null}
      {packages.map((pkg) => {
        const r = resolvePackage(pkg, bank);
        const prog = packageProgress(attempts, pkg.id);
        const ready = r.missing.length === 0 && r.questions.length > 0;
        return (
          <Card
            key={pkg.id}
            onPress={ready ? () => confirmPackage(pkg.id) : undefined}
            accessibilityLabel={`${pkg.title}, ${r.questions.length} soal, ${formatDuration(pkg.durationMin * 60)}`}
          >
            <T v="h3">{pkg.title}</T>
            <T v="muted">{`${r.questions.length} soal · ${formatDuration(pkg.durationMin * 60)}`}</T>
            <T v="muted">{prog.attempts === 0 ? 'Belum pernah dikerjakan.' : `Dikerjakan ${prog.attempts}× · skor tertinggi ${Math.round(prog.best?.score ?? 0)}`}</T>
            {!ready ? <T v="muted">Paket ini belum siap di perangkat ini.</T> : null}
          </Card>
        );
      })}

      <T v="h2">Simulasi acak</T>
      <T v="muted">Soal acak per mapel, berwaktu. Jumlah soal dan waktu adalah pendekatan aplikasi, bukan ketentuan resmi.</T>
      <View style={{ gap: 8 }}>
        {subjects.map((s) => (
          <Button key={s} label={`Simulasi ${SUBJECT_INFO[s].name}`} variant="secondary" onPress={() => confirmTryout(s)} />
        ))}
      </View>

      {profile.grade === 12 ? (
        <Card tone="soft">
          <T v="h3">Mapel pilihan</T>
          <T v="muted">Soal untuk dua mapel pilihan kelas 12 (misalnya Fisika dan Biologi) belum tersedia di versi 1.</T>
        </Card>
      ) : null}
    </Screen>
  );
}
