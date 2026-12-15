import { Share, StyleSheet, View } from 'react-native';
import React from 'react';
import { Button, T } from './kit';
import { colors, radius } from './theme';
import type { ScoreView } from '../logic/simtro';

/** Kartu hasil untuk dibagikan. Tidak memuat soal, kunci jawaban, atau nama lengkap. */
export function ShareCard({ title, view, initials, points }: { title: string; view: ScoreView; initials: string; points: number }) {
  const value = `${Math.round(view.value)}`;
  const unit = view.scale === 'pct' ? 'dari 100' : 'skala 200–800';
  const message = [
    `SIMTRO · ${title}`,
    `Skor simulasi: ${value} (${unit})${view.category ? ` · ${view.category}` : ''}`,
    'Bukan skor resmi. Ini latihan dengan aturan penilaian yang serupa.',
  ].join('\n');

  return (
    <View style={styles.card} accessible accessibilityLabel={`Kartu hasil ${title}, skor ${value}`}>
      <T v="label" style={{ color: '#E8E9FB' }}>SIMTRO · SIMULATOR TRYOUT</T>
      <T v="h3" style={{ color: colors.white }}>{title}</T>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 4 }}>
        <T style={styles.big}>{value}</T>
        <T v="small" style={{ color: '#E8E9FB', marginBottom: 8 }}>{unit}</T>
      </View>
      {view.category ? <T style={{ color: colors.white, fontWeight: '800' }}>{view.category}</T> : null}
      <T v="small" style={{ color: '#E8E9FB' }}>{`${points} poin · peserta ${initials}`}</T>
      <T v="small" style={{ color: '#C9CBF5', marginTop: 6 }}>Bukan skor resmi</T>
      <Button
        label="Bagikan hasil"
        variant="secondary"
        onPress={() => {
          void Share.share({ message }).catch(() => undefined);
        }}
        style={{ marginTop: 10 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: 16, gap: 2 },
  big: { color: colors.white, fontSize: 48, fontWeight: '800', lineHeight: 54 },
});
