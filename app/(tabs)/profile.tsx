import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Share, StyleSheet, Switch, TextInput, View } from 'react-native';
import { APP_VERSION, CLOUD_ENABLED, INCLUDE_DRAFT_QUESTIONS } from '../../src/config';
import { BADGES, evaluateBadges } from '../../src/logic/badges';
import { GRADES, GRADE_INFO } from '../../src/logic/curriculum';
import { buildWeeklyReport } from '../../src/logic/report';
import type { Grade } from '../../src/logic/types';
import { currentUserEmail, deleteAccount, signOut } from '../../src/lib/cloud';
import { useApp } from '../../src/state/AppContext';
import { Button, Card, Row, Screen, Segmented, T } from '../../src/ui/kit';
import { colors, radius } from '../../src/ui/theme';

export default function Profile() {
  const { profile, updateProfile, attempts, bank, resetAll } = useApp();
  const router = useRouter();
  const [name, setName] = useState(profile?.name ?? '');
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => setName(profile?.name ?? ''), [profile?.name]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      currentUserEmail().then((e) => alive && setEmail(e));
      return () => {
        alive = false;
      };
    }, []),
  );

  const earned = useMemo(() => new Set(evaluateBadges(attempts, bank)), [attempts, bank]);

  if (!profile) return null;

  const saveName = () => {
    const clean = name.trim();
    if (clean.length >= 2 && clean.length <= 24) updateProfile({ name: clean });
    else setName(profile.name);
  };

  const changeGrade = (g: Grade) => {
    if (g === profile.grade) return;
    Alert.alert('Ganti kelas?', `Soal dan statistik akan mengikuti ${GRADE_INFO[g].label}. Riwayat lama tetap tersimpan.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Ganti', onPress: () => updateProfile({ grade: g }) },
    ]);
  };

  const shareReport = async () => {
    try {
      await Share.share({ message: buildWeeklyReport(profile, attempts, bank, Date.now()) });
    } catch {
      Alert.alert('Gagal membagikan', 'Coba lagi nanti.');
    }
  };

  const confirmReset = () =>
    Alert.alert('Hapus semua data di perangkat?', 'Profil dan seluruh riwayat latihan akan dihapus dan tidak dapat dikembalikan. Akun online (jika ada) tidak ikut terhapus.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          await resetAll();
          router.replace('/onboarding');
        },
      },
    ]);

  const confirmDeleteAccount = () =>
    Alert.alert('Hapus akun online?', 'Akun dan data peringkatmu di server akan dihapus permanen. Data latihan di perangkat tetap ada.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus akun',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteAccount();
          if (res.ok) {
            setEmail(null);
            Alert.alert('Akun dihapus', 'Akun online telah dihapus.');
          } else {
            Alert.alert('Gagal menghapus akun', res.error);
          }
        },
      },
    ]);

  return (
    <Screen>
      <T v="h1">Profil</T>

      <Card>
        <T v="label">NAMA PANGGILAN</T>
        <TextInput
          value={name}
          onChangeText={setName}
          onBlur={saveName}
          onSubmitEditing={saveName}
          maxLength={24}
          accessibilityLabel="Nama panggilan"
          style={styles.input}
        />
        <T v="label">KELAS</T>
        <Segmented<Grade> options={GRADES.map((g) => ({ value: g, label: String(g) }))} value={profile.grade} onChange={changeGrade} />
        <T v="muted">{`${GRADE_INFO[profile.grade].label} · ${GRADE_INFO[profile.grade].level}`}</T>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T v="h3">Tampilkan nama di peringkat</T>
            <T v="muted">Jika mati, hanya inisial yang tampil.</T>
          </View>
          <Switch
            value={profile.showNameOnLeaderboard}
            onValueChange={(v) => updateProfile({ showNameOnLeaderboard: v })}
            accessibilityLabel="Tampilkan nama di peringkat"
            trackColor={{ true: colors.primary, false: '#9AA0B4' }}
          />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T v="h3">Target harian</T>
            <T v="muted">{`${profile.dailyGoal} soal per hari`}</T>
          </View>
          <Button label="−" variant="ghost" onPress={() => updateProfile({ dailyGoal: Math.max(5, profile.dailyGoal - 5) })} style={{ width: 52 }} />
          <Button label="+" variant="ghost" onPress={() => updateProfile({ dailyGoal: Math.min(100, profile.dailyGoal + 5) })} style={{ width: 52 }} />
        </Row>
      </Card>

      <T v="h2">Lencana</T>
      <View style={styles.badgeGrid}>
        {BADGES.map((b) => {
          const on = earned.has(b.code);
          return (
            <View key={b.code} style={styles.badge} accessible accessibilityLabel={`${b.title}. ${on ? 'Sudah diraih' : 'Belum diraih'}. ${b.description}`}>
              <View style={[styles.badgeIcon, { backgroundColor: on ? colors.warnSoft : '#EEF0F6' }]}>
                <Ionicons name={on ? 'ribbon' : 'lock-closed-outline'} size={22} color={on ? colors.warn : colors.muted} />
              </View>
              <T v="small" style={{ textAlign: 'center', fontWeight: '700', color: on ? colors.text : colors.muted }}>{b.title}</T>
              <T v="muted" style={{ textAlign: 'center', fontSize: 11 }}>{b.description}</T>
            </View>
          );
        })}
      </View>

      <Button label="Bagikan laporan mingguan" variant="secondary" onPress={shareReport} />

      <T v="h2">Akun online</T>
      {!CLOUD_ENABLED ? (
        <Card tone="soft">
          <T v="muted">Akun online belum diaktifkan pada versi ini. Semua fitur latihan tetap berjalan tanpa akun.</T>
        </Card>
      ) : email ? (
        <Card>
          <T v="small">{`Masuk sebagai ${email}`}</T>
          <Button
            label="Keluar"
            variant="ghost"
            onPress={async () => {
              await signOut();
              setEmail(null);
            }}
          />
          <Button label="Hapus akun online" variant="danger" onPress={confirmDeleteAccount} />
        </Card>
      ) : (
        <Card>
          <T v="muted">Masuk untuk ikut peringkat kelas. Opsional.</T>
          <Button label="Masuk atau daftar" onPress={() => router.push('/auth')} />
        </Card>
      )}

      <T v="h2">Tentang</T>
      <Card tone="soft">
        <T v="small">{`Latihan TKA versi ${APP_VERSION}`}</T>
        {INCLUDE_DRAFT_QUESTIONS ? (
          <T v="muted">Versi beta: soal ditulis orisinal berdasarkan kisi-kisi dan belum ditelaah guru. Jika menemukan kekeliruan pada soal atau pembahasan, laporkan kepada pengembang.</T>
        ) : null}
        <T v="muted">Aplikasi ini bukan produk resmi Kemendikdasmen. Format dan jadwal TKA resmi dapat berubah; selalu rujuk pengumuman resmi.</T>
      </Card>

      <Button label="Hapus semua data di perangkat" variant="danger" onPress={confirmReset} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 14, fontSize: 16, color: colors.text },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badge: { width: '31%', flexGrow: 1, minWidth: 96, alignItems: 'center', gap: 4, padding: 8 },
  badgeIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
