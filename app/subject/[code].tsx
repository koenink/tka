import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Pressable } from 'react-native';
import { SUBJECT_INFO, subjectsForGrade } from '../../src/logic/curriculum';
import { chapterProgress } from '../../src/logic/stats';
import type { SubjectCode } from '../../src/logic/types';
import { useApp } from '../../src/state/AppContext';
import { useStartSession } from '../../src/state/useStartSession';
import { Bar, Card, EmptyState, Row, Screen, T } from '../../src/ui/kit';
import { colors } from '../../src/ui/theme';

export default function SubjectScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { profile, bank, attempts } = useApp();
  const router = useRouter();
  const starter = useStartSession();
  if (!profile) return null;

  const subject = code as SubjectCode;
  const valid = subjectsForGrade(profile.grade).includes(subject);
  const chapters = valid ? bank.chapters.filter((c) => c.grade === profile.grade && c.subject === subject) : [];

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={() => router.back()} style={{ minHeight: 44, justifyContent: 'center' }}>
        <T v="small" style={{ color: colors.primary, fontWeight: '700' }}>‹ Kembali</T>
      </Pressable>
      <T v="h1">{valid ? SUBJECT_INFO[subject].name : 'Mapel tidak ditemukan'}</T>
      {chapters.length === 0 ? (
        <EmptyState title="Belum ada bab" body="Mapel ini belum tersedia untuk kelasmu." />
      ) : (
        <>
          <T v="muted">Pilih bab untuk berlatih 10 soal. Soal baru dan soal yang pernah salah didahulukan.</T>
          {chapters.map((c) => {
            const p = chapterProgress(attempts, bank.questions, c.id);
            return (
              <Card key={c.id} onPress={() => starter.chapter(c.id)} accessibilityLabel={`Bab ${c.title}`}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="h3" style={{ flex: 1 }}>{c.title}</T>
                  <T v="muted">{`${p.answered}/${p.total}`}</T>
                </Row>
                <Bar value={p.total ? p.answered / p.total : 0} />
                <T v="muted">{`${p.mastered} dari ${p.total} soal sudah benar`}</T>
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}
