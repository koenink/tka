import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { SUBJECT_INFO, subjectsForGrade } from '../../src/logic/curriculum';
import { shortDate, dayKey } from '../../src/logic/dates';
import { competencyStats, overview, strongestAndWeakest, weeklyTrend } from '../../src/logic/stats';
import type { SubjectCode } from '../../src/logic/types';
import { useApp } from '../../src/state/AppContext';
import { formatDuration, percent } from '../../src/ui/format';
import { Bar, Card, Chip, EmptyState, Row, Screen, StatTile, T } from '../../src/ui/kit';
import { colors } from '../../src/ui/theme';

export default function Stats() {
  const { profile, attempts, bank } = useApp();
  const router = useRouter();
  const [filter, setFilter] = useState<SubjectCode | 'ALL'>('ALL');

  const subject = filter === 'ALL' ? undefined : filter;
  const now = Date.now();
  const gradeAttempts = useMemo(() => attempts.filter((a) => a.grade === profile?.grade), [attempts, profile?.grade]);
  const ov = useMemo(() => overview(gradeAttempts, subject), [gradeAttempts, subject]);
  const trend = useMemo(() => weeklyTrend(gradeAttempts, now, 6, subject), [gradeAttempts, now, subject]);
  const comps = useMemo(
    () => competencyStats(gradeAttempts, bank.byId, subject).sort((a, b) => a.accuracy - b.accuracy),
    [gradeAttempts, bank, subject],
  );
  const { strongest, weakest } = useMemo(() => strongestAndWeakest(comps, 3), [comps]);

  if (!profile) return null;
  const subjects = subjectsForGrade(profile.grade);
  const recent = gradeAttempts.slice().sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 8);
  const title = (id: string) => bank.competencies[id] ?? id;

  return (
    <Screen>
      <T v="h1">Statistik</T>
      <Row style={{ flexWrap: 'wrap' }}>
        <Chip label="Semua" selected={filter === 'ALL'} onPress={() => setFilter('ALL')} />
        {subjects.map((s) => (
          <Chip key={s} label={SUBJECT_INFO[s].short} selected={filter === s} onPress={() => setFilter(s)} />
        ))}
      </Row>

      {ov.answered === 0 ? (
        <EmptyState title="Belum ada data" body="Kerjakan satu sesi latihan dan statistikmu akan muncul di sini." />
      ) : (
        <>
          <Row style={{ alignItems: 'stretch' }}>
            <StatTile value={String(ov.answered)} label="Soal dikerjakan" />
            <StatTile value={percent(ov.accuracy)} label="Benar penuh" />
            <StatTile value={formatDuration(ov.avgTimeSec)} label="Waktu per soal" />
          </Row>

          <T v="h2">Skor rata-rata per pekan</T>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 120 }}>
              {trend.map((w) => (
                <View
                  key={w.weekStart}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}
                  accessible
                  accessibilityLabel={`Pekan ${shortDate(w.weekStart)}: ${w.avgScore === null ? 'belum ada sesi' : `skor ${Math.round(w.avgScore)}`}`}
                >
                  <T v="small" style={{ fontWeight: '700' }}>{w.avgScore === null ? '' : String(Math.round(w.avgScore))}</T>
                  <View
                    style={{
                      width: 24,
                      height: w.avgScore === null ? 4 : Math.max(4, Math.round((w.avgScore / 100) * 80)),
                      borderRadius: 4,
                      backgroundColor: w.avgScore === null ? colors.track : colors.primary,
                    }}
                  />
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {trend.map((w) => (
                <View key={w.weekStart} style={{ flex: 1, alignItems: 'center' }}>
                  <T v="muted" style={{ fontSize: 10 }}>{shortDate(w.weekStart)}</T>
                </View>
              ))}
            </View>
          </Card>

          {strongest || weakest ? (
            <Row style={{ alignItems: 'stretch' }}>
              {strongest ? (
                <Card tone="success" style={{ flex: 1 }}>
                  <T v="label" style={{ color: colors.success }}>TERKUAT</T>
                  <T v="small">{title(strongest.competency)}</T>
                  <T v="small" style={{ fontWeight: '700' }}>{percent(strongest.accuracy)}</T>
                </Card>
              ) : null}
              {weakest ? (
                <Card tone="warn" style={{ flex: 1 }}>
                  <T v="label" style={{ color: colors.warn }}>PERLU DILATIH</T>
                  <T v="small">{title(weakest.competency)}</T>
                  <T v="small" style={{ fontWeight: '700' }}>{percent(weakest.accuracy)}</T>
                </Card>
              ) : null}
            </Row>
          ) : null}

          <T v="h2">Peta kompetensi</T>
          <Card>
            {comps.slice(0, 10).map((c) => (
              <View key={c.competency} style={{ gap: 4, marginBottom: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="small" style={{ flex: 1 }}>{title(c.competency)}</T>
                  <T v="muted">{`${percent(c.accuracy)} · ${c.answered} soal`}</T>
                </Row>
                <Bar value={c.accuracy} color={c.accuracy >= 0.7 ? colors.success : c.accuracy >= 0.4 ? colors.warn : colors.danger} />
              </View>
            ))}
            <T v="muted">Diurutkan dari yang paling lemah. Persentase memakai kredit sebagian untuk soal multi-jawaban dan kategori.</T>
          </Card>

          <T v="h2">Riwayat</T>
          {recent.map((a) => (
            <Card key={a.id} onPress={() => router.push(`/result/${a.id}`)} accessibilityLabel={`Lihat hasil ${shortDate(dayKey(a.finishedAt))}`}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="small" style={{ fontWeight: '700' }}>
                  {`${shortDate(dayKey(a.finishedAt))} · ${a.mode === 'tryout' ? 'Simulasi' : a.mode === 'daily' ? 'Kuis harian' : a.mode === 'remedial' ? 'Remedial' : 'Latihan'}`}
                </T>
                <T v="h3">{String(Math.round(a.score))}</T>
              </Row>
              <T v="muted">{`${a.answers.length} soal · ${formatDuration(a.durationSec)}`}</T>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
