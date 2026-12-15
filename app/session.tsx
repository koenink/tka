import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { gradeAnswer } from '../src/logic/scoring';
import { answeredCount, currentQuestion, remainingSec } from '../src/logic/session';
import {
  nextStageStart,
  stageAnswered,
  stageCount,
  stageExpired,
  stageOf,
  stageRange,
  stageRemainingSec,
} from '../src/logic/stages';
import { useApp } from '../src/state/AppContext';
import { useSession } from '../src/state/SessionContext';
import { formatClock } from '../src/ui/format';
import { Button, Card, Screen, T } from '../src/ui/kit';
import { Classroom } from '../src/ui/Classroom';
import { QuestionView } from '../src/ui/QuestionView';
import { colors, radius } from '../src/ui/theme';

const MODE_LABEL = { practice: 'Latihan', daily: 'Kuis harian', remedial: 'Remedial', tryout: 'Simulasi acak' } as const;

export default function SessionScreen() {
  const { session, select, check, go, flag, pause, resume, finish, abandon } = useSession();
  const { addAttempt, bank } = useApp();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [showNav, setShowNav] = useState(false);
  const finishing = useRef(false);
  const leaving = useRef(false);

  const timed = session?.limitSec != null;
  const remaining = session ? remainingSec(session, now) : null;
  const paused = session?.pausedAt != null;

  useEffect(() => {
    if (!timed) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timed]);

  // Sesi yang dijeda (misalnya dipulihkan setelah aplikasi ditutup) dilanjutkan saat layar dibuka.
  useEffect(() => {
    if (session?.pausedAt != null && !leaving.current) resume();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.pausedAt]);

  const finishNow = () => {
    if (finishing.current) return;
    finishing.current = true;
    const attempt = finish();
    if (attempt) {
      addAttempt(attempt);
      router.replace(`/result/${attempt.id}`);
    } else {
      finishing.current = false;
    }
  };

  const saveAndLeave = () => {
    leaving.current = true;
    pause();
    router.replace('/(tabs)');
  };

  // Waktu simulasi habis: selesaikan otomatis.
  useEffect(() => {
    if (session && remaining === 0 && !paused) finishNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, session]);

  if (!session) return <Redirect href="/(tabs)" />;

  const q = currentQuestion(session);
  const ans = session.answers[q.id];
  const isTryout = session.mode === 'tryout';
  const total = session.questions.length;
  const last = session.index === total - 1;
  const hasAnswer = ans.selected != null && (Array.isArray(ans.selected) ? ans.selected.length > 0 : Object.keys(ans.selected).length > 0);
  const grading = ans.checked ? gradeAnswer(q, ans.selected) : null;

  // Tahap (hanya untuk simulasi).
  const stage = stageOf(session.index);
  const stages = stageCount(total);
  const { start: stageStart, end: stageEnd } = stageRange(session, stage);
  const stageSize = stageEnd - stageStart;
  const stageLeft = stageRemainingSec(session, stage, now);
  const expired = isTryout && stageExpired(session, stage, now);
  const locked = ans.checked || expired;
  const atStageEnd = isTryout && session.index === stageEnd - 1 && !last;
  const nextStart = nextStageStart(session);

  const confirmQuit = () =>
    Alert.alert('Keluar dari sesi?', 'Jawaban pada sesi ini tidak akan disimpan.', [
      { text: 'Lanjutkan', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: () => {
          abandon();
          router.replace('/(tabs)');
        },
      },
    ]);

  const confirmFinish = () => {
    const blank = total - answeredCount(session);
    Alert.alert(
      'Selesaikan sesi?',
      blank > 0 ? `Masih ada ${blank} soal yang belum dijawab.` : 'Semua soal sudah dijawab.',
      [
        { text: 'Periksa lagi', style: 'cancel' },
        { text: 'Selesai', onPress: finishNow },
      ],
    );
  };

  const stageNote = expired
    ? `Waktu tahap ${stage + 1} habis. Jawaban di tahap ini tidak bisa diubah lagi.`
    : atStageEnd
      ? `Tahap ${stage + 1} selesai: ${stageAnswered(session, stage)} dari ${stageSize} soal terjawab.`
      : null;

  const footer = isTryout ? (
    <View style={{ gap: 8 }}>
      {stageNote ? <T v="small" style={{ textAlign: 'center', color: expired ? colors.danger : colors.muted }}>{stageNote}</T> : null}
      {expired && nextStart != null ? (
        <Button label={`Lanjut ke tahap ${stage + 2}`} onPress={() => go(nextStart)} />
      ) : atStageEnd ? (
        <Button label={`Lanjut ke tahap ${stage + 2}`} onPress={() => go(session.index + 1)} />
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Sebelumnya" variant="ghost" disabled={session.index === 0} onPress={() => go(session.index - 1)} style={{ flex: 1 }} />
          <Button label="Berikutnya" variant="ghost" disabled={last} onPress={() => go(session.index + 1)} style={{ flex: 1 }} />
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Simpan & lanjut nanti" variant="secondary" onPress={saveAndLeave} style={{ flex: 1 }} />
        <Button label="Selesaikan" onPress={confirmFinish} style={{ flex: 1 }} />
      </View>
    </View>
  ) : ans.checked ? (
    <Button label={last ? 'Lihat hasil' : 'Soal berikutnya'} onPress={() => (last ? finishNow() : go(session.index + 1))} />
  ) : (
    <Button label="Periksa jawaban" disabled={!hasAnswer} onPress={check} />
  );

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} footer={footer}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Tutup sesi" onPress={confirmQuit} style={styles.closeBtn}>
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T v="small" style={{ fontWeight: '700' }}>{session.packageId ? 'SIMTRO' : MODE_LABEL[session.mode]}</T>
          <T v="muted">{`Soal ${session.index + 1} dari ${total}`}</T>
        </View>
        {remaining != null ? (
          <View style={[styles.timer, remaining <= 60 && { backgroundColor: colors.danger }]} accessible accessibilityLabel={`Sisa waktu ${formatClock(remaining)}`}>
            <Text style={styles.timerText}>{formatClock(remaining)}</Text>
          </View>
        ) : null}
      </View>

      {isTryout ? (
        <View style={{ gap: 8 }}>
          <Classroom
            stageLabel={`Tahap ${stage + 1} dari ${stages}`}
            timerLabel={stageLeft != null ? formatClock(stageLeft) : null}
            answered={stageAnswered(session, stage)}
            stageSize={stageSize}
            expired={expired}
          />
          <Pressable accessibilityRole="button" onPress={() => setShowNav((v) => !v)} style={styles.navToggle}>
            <T v="small" style={{ fontWeight: '700' }}>{`Daftar soal · ${answeredCount(session)}/${total} terjawab`}</T>
            <Ionicons name={showNav ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
          </Pressable>
          {showNav ? (
            <View style={styles.grid}>
              {session.questions.map((item, i) => {
                const a = session.answers[item.id];
                const done = a.selected != null && (Array.isArray(a.selected) ? a.selected.length > 0 : Object.keys(a.selected).length > 0);
                const current = i === session.index;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Soal ${i + 1}, ${done ? 'terjawab' : 'belum dijawab'}${a.flagged ? ', ragu' : ''}${current ? ', sedang dikerjakan' : ''}`}
                    onPress={() => go(i)}
                    style={[
                      styles.gridItem,
                      done && { backgroundColor: colors.primary, borderColor: colors.primary },
                      a.flagged && { backgroundColor: colors.warnSoft, borderColor: colors.warn },
                      current && { borderWidth: 3, borderColor: colors.text },
                    ]}
                  >
                    <Text style={[styles.gridText, done && !a.flagged && { color: colors.white }, a.flagged && { color: colors.warn }]}>{i + 1}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: ans.flagged }}
            disabled={locked}
            onPress={() => flag(q.id)}
            style={[styles.flagBtn, ans.flagged && { backgroundColor: colors.warnSoft, borderColor: colors.warn }, locked && { opacity: 0.5 }]}
          >
            <Ionicons name={ans.flagged ? 'flag' : 'flag-outline'} size={18} color={ans.flagged ? colors.warn : colors.muted} />
            <T v="small" style={{ fontWeight: '700', color: ans.flagged ? colors.warn : colors.text }}>{ans.flagged ? 'Ditandai ragu' : 'Tandai ragu'}</T>
          </Pressable>
        </View>
      ) : null}

      <QuestionView
        key={q.id}
        q={q}
        stimulus={q.group ? bank.groups[q.group] : null}
        selection={ans.selected}
        onChange={(sel) => {
          if (!locked) select(q.id, sel);
        }}
        locked={locked}
        reveal={ans.checked}
      />

      {grading ? (
        <Card tone={grading.correct ? 'success' : grading.credit > 0 ? 'warn' : 'danger'}>
          <T v="h3" style={{ color: grading.correct ? colors.success : grading.credit > 0 ? colors.warn : colors.danger }}>
            {grading.correct ? 'Benar!' : grading.credit > 0 ? 'Sebagian benar' : 'Belum tepat'}
          </T>
          <T v="label">PEMBAHASAN</T>
          <T>{q.explanation}</T>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  closeBtn: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: '#EEF0F6', alignItems: 'center', justifyContent: 'center' },
  timer: { minWidth: 72, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  timerText: { color: colors.white, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  navToggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridItem: { width: 44, height: 44, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  gridText: { fontSize: 14, fontWeight: '700', color: colors.text },
  flagBtn: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white },
});
