import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { describeKey, describeSelection } from '../../src/logic/review';
import { summarize } from '../../src/logic/scoring';
import { competencyStats } from '../../src/logic/stats';
import { SUBJECT_INFO } from '../../src/logic/curriculum';
import { tryoutPackages } from '../../src/content';
import { scoreView } from '../../src/logic/simtro';
import { ShareCard } from '../../src/ui/ShareCard';
import { useApp } from '../../src/state/AppContext';
import { useStartSession } from '../../src/state/useStartSession';
import { formatDuration, percent } from '../../src/ui/format';
import { Bar, Button, Card, Row, Screen, T } from '../../src/ui/kit';
import { colors } from '../../src/ui/theme';

const MODE_LABEL = { practice: 'Latihan', daily: 'Kuis harian', remedial: 'Remedial', tryout: 'Simulasi acak' } as const;

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

export default function Result() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { attempts, bank, profile } = useApp();
  const router = useRouter();
  const starter = useStartSession();
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const attempt = attempts.find((a) => a.id === id);
  const sum = useMemo(() => (attempt ? summarize(attempt.answers) : null), [attempt]);
  const comps = useMemo(
    () => (attempt ? competencyStats([attempt], bank.byId).sort((a, b) => a.accuracy - b.accuracy) : []),
    [attempt, bank],
  );

  if (!attempt || !sum) return <Redirect href="/(tabs)" />;

  // Skor simulasi SIMTRO: kelas 6 dan 9 persen, kelas 12 skala 200–800 dengan kategori.
  const isSim = attempt.mode === 'tryout';
  const view = isSim ? scoreView(attempt.grade, sum.score) : null;
  const pkgTitle = attempt.packageId ? tryoutPackages.find((p) => p.id === attempt.packageId)?.title : undefined;
  const title = pkgTitle
    ?? (attempt.subject === 'ALL' ? MODE_LABEL[attempt.mode] : `${MODE_LABEL[attempt.mode]} · ${SUBJECT_INFO[attempt.subject].name}`);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <T v="label">{title.toUpperCase()}</T>
      <Card tone="primary">
        <Row style={{ gap: 16 }}>
          <View style={{ alignItems: 'center', minWidth: 90 }}>
            {view ? (
              <>
                <T style={{ color: colors.white, fontSize: 44, fontWeight: '800', lineHeight: 50 }}>{String(Math.round(view.value))}</T>
                <T v="small" style={{ color: '#E8E9FB' }}>{view.category ?? 'skala 200–800'}</T>
              </>
            ) : (
              <>
                <T style={{ color: colors.white, fontSize: 44, fontWeight: '800', lineHeight: 50 }}>{String(Math.round(sum.score))}</T>
                <T v="small" style={{ color: '#E8E9FB' }}>dari 100</T>
              </>
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ color: colors.white }}>{`Benar penuh: ${sum.correctCount}`}</T>
            <T style={{ color: colors.white }}>{`Belum tepat: ${sum.wrongCount}`}</T>
            <T style={{ color: colors.white }}>{`Kosong: ${sum.blankCount}`}</T>
            <T v="small" style={{ color: '#E8E9FB' }}>{`${sum.points} poin · ${formatDuration(attempt.durationSec)}`}</T>
          </View>
        </Row>
      </Card>

      {comps.length > 0 ? (
        <>
          <T v="h2">Per kompetensi</T>
          <Card>
            {comps.map((c) => (
              <View key={c.competency} style={{ gap: 4, marginBottom: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="small" style={{ flex: 1 }}>{bank.competencies[c.competency] ?? c.competency}</T>
                  <T v="small" style={{ fontWeight: '700' }}>{percent(c.accuracy)}</T>
                </Row>
                <Bar value={c.accuracy} color={c.accuracy >= 0.7 ? colors.success : c.accuracy >= 0.4 ? colors.warn : colors.danger} />
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {isSim && view ? (
        <>
          <T v="h2">Bagikan</T>
          <ShareCard
            title={pkgTitle ?? 'Simulasi'}
            view={view}
            initials={initialsOf(profile?.name ?? 'Peserta')}
            points={sum.points}
          />
          <T v="small" style={{ color: colors.muted }}>
            {`Skor ini mengikuti aturan penilaian yang serupa dengan TKA, tetapi bukan skor resmi.`}
          </T>
        </>
      ) : null}

      <T v="h2">Pembahasan</T>
      {attempt.answers.map((a, i) => {
        const q = bank.byId[a.qid];
        if (!q) return null;
        const expanded = !!open[a.qid];
        const blank = a.selected == null;
        const tone = a.correct ? 'success' : blank ? 'warn' : 'danger';
        return (
          <Card key={a.qid} tone="plain">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setOpen((o) => ({ ...o, [a.qid]: !expanded }))}
              style={{ minHeight: 44, justifyContent: 'center', gap: 4 }}
            >
              <Row style={{ alignItems: 'flex-start' }}>
                <Ionicons
                  name={a.correct ? 'checkmark-circle' : blank ? 'remove-circle' : 'close-circle'}
                  size={22}
                  color={tone === 'success' ? colors.success : tone === 'warn' ? colors.warn : colors.danger}
                />
                <T v="small" style={{ flex: 1, fontWeight: '700' }} numberOfLines={expanded ? undefined : 2}>{`${i + 1}. ${q.stem}`}</T>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </Row>
            </Pressable>
            {expanded ? (
              <View style={{ gap: 8 }}>
                {q.group ? <T v="muted">{bank.groups[q.group]}</T> : null}
                <T v="label">JAWABANMU</T>
                {describeSelection(q, a.selected).map((line, k) => (
                  <T key={k} v="small">{line}</T>
                ))}
                <T v="label">JAWABAN BENAR</T>
                {describeKey(q).map((line, k) => (
                  <T key={k} v="small">{line}</T>
                ))}
                <T v="label">PEMBAHASAN</T>
                <T v="small">{q.explanation}</T>
              </View>
            ) : null}
          </Card>
        );
      })}

      <View style={{ gap: 8 }}>
        {sum.wrongCount + sum.blankCount > 0 ? <Button label="Latih ulang soal yang salah" variant="secondary" onPress={() => starter.remedial()} /> : null}
        <Button label="Kembali ke beranda" onPress={() => router.replace('/(tabs)')} />
      </View>
    </Screen>
  );
}
