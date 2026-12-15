import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { CLOUD_ENABLED } from '../../src/config';
import { GRADE_INFO } from '../../src/logic/curriculum';
import { shortDate } from '../../src/logic/dates';
import { DAILY_BONUS, displayLabel, weeklyPoints } from '../../src/logic/leaderboard';
import { currentUserEmail, fetchLeaderboard, submitWeeklyPoints, type LeaderRow } from '../../src/lib/cloud';
import { useApp } from '../../src/state/AppContext';
import { Button, Card, EmptyState, Row, Screen, T } from '../../src/ui/kit';
import { colors } from '../../src/ui/theme';

export default function Leaderboard() {
  const { profile, attempts, bank } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [rows, setRows] = useState<{ top: LeaderRow[]; me: LeaderRow | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pts = useMemo(() => weeklyPoints(attempts, bank.byId, Date.now()), [attempts, bank]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      currentUserEmail().then((e) => alive && setEmail(e));
      return () => {
        alive = false;
      };
    }, []),
  );

  const refresh = useCallback(async () => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    const label = displayLabel(profile.name, profile.showNameOnLeaderboard);
    const sent = await submitWeeklyPoints(pts.weekStart, profile.grade, label, pts.total);
    if (!sent.ok) {
      setError(sent.error);
      setBusy(false);
      return;
    }
    const res = await fetchLeaderboard(pts.weekStart, profile.grade);
    if (res.ok) setRows(res.data);
    else setError(res.error);
    setBusy(false);
  }, [profile, pts.weekStart, pts.total]);

  useEffect(() => {
    if (email) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);

  if (!profile) return null;

  return (
    <Screen>
      <T v="h1">Peringkat</T>
      <T v="muted">{`${GRADE_INFO[profile.grade].label} · pekan ${shortDate(pts.weekStart)}`}</T>

      <Card tone="primary">
        <T v="label" style={{ color: '#E8E9FB' }}>POINMU PEKAN INI</T>
        <T style={{ color: colors.white, fontSize: 36, fontWeight: '800', lineHeight: 42 }}>{String(pts.total)}</T>
        <T v="small" style={{ color: '#E8E9FB' }}>
          {`${pts.questionPoints} dari soal + ${pts.bonus} bonus konsistensi (${pts.activeDays} hari aktif × ${DAILY_BONUS})`}
        </T>
      </Card>
      <T v="muted">
        Poin dihitung dari tingkat kesulitan soal dan konsistensi belajar. Satu soal hanya dihitung sekali per pekan, jadi mengulang soal yang sama tidak menambah poin.
      </T>

      {!CLOUD_ENABLED ? (
        <EmptyState
          title="Peringkat online belum aktif"
          body="Versi ini belum terhubung ke server peringkat. Poin pekananmu tetap tercatat di perangkat ini."
        />
      ) : !email ? (
        <Card>
          <T v="h3">Ikut peringkat kelas</T>
          <T v="muted">Masuk dengan akun untuk membandingkan poinmu dengan siswa lain di kelas yang sama. Namamu tampil sebagai inisial kecuali kamu mengubahnya di Profil.</T>
          <Button label="Masuk atau daftar" onPress={() => router.push('/auth')} />
        </Card>
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="h2">Peringkat pekan ini</T>
            <Button label={busy ? 'Memuat…' : 'Perbarui'} variant="ghost" disabled={busy} onPress={() => void refresh()} style={{ minHeight: 44 }} />
          </Row>
          {error ? <Card tone="danger"><T v="small" style={{ color: colors.danger }}>{error}</T></Card> : null}
          {rows && rows.top.length > 0 ? (
            <Card>
              {rows.top.map((r) => (
                <Row
                  key={`${r.rank}-${r.label}-${r.points}`}
                  style={{
                    minHeight: 44,
                    paddingHorizontal: 6,
                    borderRadius: 10,
                    backgroundColor: r.isMe ? colors.primarySoft : 'transparent',
                    borderWidth: r.isMe ? 2 : 0,
                    borderColor: colors.primary,
                  }}
                >
                  <T style={{ width: 32, fontWeight: '800', color: r.rank <= 3 ? colors.primary : colors.muted }}>{String(r.rank)}</T>
                  <T style={{ flex: 1, fontWeight: r.isMe ? '700' : '500' }}>{r.isMe ? `${r.label} (kamu)` : r.label}</T>
                  <T style={{ fontWeight: '700' }}>{String(r.points)}</T>
                </Row>
              ))}
              {rows.me && !rows.top.some((r) => r.isMe) ? (
                <View style={{ gap: 4, marginTop: 6 }}>
                  <T v="muted" style={{ textAlign: 'center' }}>···</T>
                  <Row style={{ minHeight: 44, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.primarySoft, borderWidth: 2, borderColor: colors.primary }}>
                    <T style={{ width: 32, fontWeight: '800', color: colors.primary }}>{String(rows.me.rank)}</T>
                    <T style={{ flex: 1, fontWeight: '700' }}>{`${rows.me.label} (kamu)`}</T>
                    <T style={{ fontWeight: '700' }}>{String(rows.me.points)}</T>
                  </Row>
                </View>
              ) : null}
            </Card>
          ) : !busy && !error ? (
            <EmptyState title="Belum ada peserta" body="Selesaikan satu sesi latihan lalu tekan Perbarui untuk masuk peringkat." />
          ) : null}
          <T v="muted">Poin dihitung di perangkat dan dapat ditinjau ulang pada versi berikutnya.</T>
        </>
      )}
    </Screen>
  );
}
