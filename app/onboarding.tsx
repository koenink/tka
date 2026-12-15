import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GRADES, GRADE_INFO, SESSION_DEFAULTS, SUBJECT_INFO, subjectsForGrade } from '../src/logic/curriculum';
import type { Grade } from '../src/logic/types';
import { useApp } from '../src/state/AppContext';
import { Button, Card, Screen, T } from '../src/ui/kit';
import { colors, radius } from '../src/ui/theme';

export default function Onboarding() {
  const { profile, saveProfile } = useApp();
  const router = useRouter();
  const [name, setName] = useState('');
  const [school, setSchool] = useState('');
  const [grade, setGrade] = useState<Grade | null>(null);
  const [touched, setTouched] = useState(false);

  if (profile) return <Redirect href="/(tabs)" />;

  const cleanName = name.trim();
  const nameOk = cleanName.length >= 2 && cleanName.length <= 24;
  const canStart = nameOk && grade !== null;

  const start = () => {
    setTouched(true);
    if (!canStart || grade === null) return;
    saveProfile({
      name: cleanName,
      grade,
      school: school.trim(),
      showNameOnLeaderboard: false,
      dailyGoal: SESSION_DEFAULTS.defaultDailyGoal,
      createdAt: Date.now(),
    });
    router.replace('/(tabs)');
  };

  return (
    <Screen>
      <View style={{ gap: 4, marginTop: 8 }}>
        <T v="h1">Selamat datang di Latihan TKA</T>
        <T v="muted">Latihan soal untuk persiapan Tes Kemampuan Akademik kelas 6, 9, dan 12.</T>
      </View>

      <View style={{ gap: 6 }}>
        <T v="label">NAMA PANGGILAN</T>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Contoh: Bintang"
          placeholderTextColor={colors.muted}
          maxLength={24}
          autoCapitalize="words"
          accessibilityLabel="Nama panggilan"
          style={styles.input}
        />
        {touched && !nameOk ? <T v="small" style={{ color: colors.danger }}>Isi nama panggilan 2 sampai 24 huruf.</T> : null}
      </View>

      <View style={{ gap: 8 }}>
        <T v="label">KAMU KELAS BERAPA?</T>
        {GRADES.map((g) => {
          const info = GRADE_INFO[g];
          const selected = grade === g;
          return (
            <Pressable
              key={g}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, selected }}
              onPress={() => setGrade(g)}
              style={[styles.gradeCard, selected && { borderColor: colors.primary, backgroundColor: colors.primarySoft }]}
            >
              <View style={[styles.gradeBadge, { backgroundColor: info.color }]}>
                <Text style={styles.gradeBadgeText}>{g}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <T v="h3">{`${info.label} · ${info.level}`}</T>
                <T v="muted">{subjectsForGrade(g).map((s) => SUBJECT_INFO[s].short).join(' · ')}</T>
              </View>
              <View style={[styles.radio, selected && { borderColor: colors.primary, borderWidth: 6 }]} />
            </Pressable>
          );
        })}
        {touched && grade === null ? <T v="small" style={{ color: colors.danger }}>Pilih kelasmu dulu.</T> : null}
      </View>

      <View style={{ gap: 6 }}>
        <T v="label">SEKOLAH (OPSIONAL)</T>
        <TextInput
          value={school}
          onChangeText={setSchool}
          placeholder="Nama sekolah"
          placeholderTextColor={colors.muted}
          maxLength={60}
          accessibilityLabel="Nama sekolah, opsional"
          style={styles.input}
        />
      </View>

      <Card tone="soft">
        <T v="small">
          Data latihanmu tersimpan di perangkat ini. Akun online (untuk peringkat) bersifat opsional dan baru dibuat jika kamu memilihnya.
        </T>
      </Card>

      <Button label="Mulai berlatih" onPress={start} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 14, fontSize: 16, color: colors.text },
  gradeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.white, padding: 12 },
  gradeBadge: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  gradeBadgeText: { color: colors.white, fontSize: 17, fontWeight: '800' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#9AA0B4' },
});
