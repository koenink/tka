import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from './theme';

/**
 * Latar kelas dekoratif: papan tulis, guru, dan teman kelas hanya hiasan.
 * Tidak menampilkan data nyata siapa pun.
 */
export function Classroom({
  stageLabel,
  timerLabel,
  answered,
  stageSize,
  expired,
}: {
  stageLabel: string;
  timerLabel: string | null;
  answered: number;
  stageSize: number;
  expired: boolean;
}) {
  return (
    <View style={styles.room} accessible accessibilityLabel={`${stageLabel}. ${answered} dari ${stageSize} soal terjawab`}>
      <View style={styles.board}>
        <Text style={styles.boardText}>{stageLabel}</Text>
        {timerLabel != null ? (
          <Text style={[styles.boardTimer, expired && { color: '#FFB4AB' }]}>{expired ? 'Waktu tahap habis' : `Waktu tahap ${timerLabel}`}</Text>
        ) : null}
      </View>
      <View style={styles.people}>
        {['🧑‍🎓', '👩‍🎓', '🧑‍🎓'].map((p, i) => (
          <Text key={i} style={styles.student} importantForAccessibility="no">{p}</Text>
        ))}
      </View>
      <View style={styles.teacherRow}>
        <Text style={styles.teacher} importantForAccessibility="no">🧑‍🏫</Text>
        <View style={styles.dots}>
          {Array.from({ length: stageSize }, (_, i) => (
            <View key={i} style={[styles.dot, i < answered && styles.dotOn]} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { borderRadius: radius.lg, backgroundColor: '#E9EEFA', borderWidth: 1, borderColor: colors.border, padding: 12, gap: 8, overflow: 'hidden' },
  board: { backgroundColor: '#2F4A3F', borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 6, borderColor: '#8B6B4A', gap: 2 },
  boardText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  boardTimer: { color: '#D7F5E3', fontSize: 13, fontVariant: ['tabular-nums'] },
  people: { flexDirection: 'row', justifyContent: 'space-around' },
  student: { fontSize: 28 },
  teacherRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  teacher: { fontSize: 34 },
  dots: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.track, borderWidth: 1, borderColor: colors.border },
  dotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
