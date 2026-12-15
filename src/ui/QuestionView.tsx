import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Question, Selection } from '../logic/types';
import { Card, T } from './kit';
import { colors, radius } from './theme';

interface Props {
  q: Question;
  /** teks bacaan/data bersama untuk soal grup */
  stimulus?: string | null;
  selection: Selection | null;
  onChange: (next: Selection | null) => void;
  /** jawaban tidak dapat diubah lagi */
  locked: boolean;
  /** tampilkan benar/salah pada tiap opsi */
  reveal: boolean;
}

export function QuestionView({ q, stimulus, selection, onChange, locked, reveal }: Props) {
  return (
    <View style={{ gap: 12 }}>
      {stimulus ? (
        <Card tone="soft">
          <T v="label">BACAAN / DATA</T>
          <T>{stimulus}</T>
        </Card>
      ) : null}
      <T v="h3">{q.stem}</T>
      {q.type === 'multi' ? <T v="muted">Pilih semua jawaban yang benar.</T> : null}
      {q.type === 'category' ? <T v="muted">Tentukan Benar atau Salah untuk setiap pernyataan.</T> : null}
      {q.type === 'category' ? (
        <CategoryList q={q} selection={selection} onChange={onChange} locked={locked} reveal={reveal} />
      ) : (
        <OptionList q={q} selection={selection} onChange={onChange} locked={locked} reveal={reveal} />
      )}
    </View>
  );
}

type ListProps = Omit<Props, 'stimulus'>;

function OptionList({ q, selection, onChange, locked, reveal }: ListProps) {
  const picked = Array.isArray(selection) ? selection : [];
  const key = q.answer as string[];

  const press = (id: string) => {
    if (locked) return;
    if (q.type === 'single') {
      onChange([id]);
      return;
    }
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    onChange(next.length ? next : null);
  };

  return (
    <View style={{ gap: 8 }}>
      {q.options.map((o, i) => {
        const selected = picked.includes(o.id);
        const isKey = key.includes(o.id);
        const state = reveal ? (isKey ? 'correct' : selected ? 'wrong' : 'idle') : selected ? 'selected' : 'idle';
        const multi = q.type === 'multi';
        return (
          <Pressable
            key={o.id}
            accessibilityRole={multi ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: selected, selected, disabled: locked }}
            accessibilityLabel={`${String.fromCharCode(65 + i)}. ${o.text}${reveal ? (isKey ? '. Jawaban benar' : selected ? '. Jawabanmu salah' : '') : ''}`}
            onPress={() => press(o.id)}
            style={[styles.option, stateStyles[state]]}
          >
            <View style={[styles.letter, selected && !reveal && { backgroundColor: colors.primary }]}>
              <Text style={[styles.letterText, selected && !reveal && { color: colors.white }]}>
                {multi ? (selected ? '✓' : String.fromCharCode(65 + i)) : String.fromCharCode(65 + i)}
              </Text>
            </View>
            <Text style={styles.optionText}>{o.text}</Text>
            {reveal && isKey ? <Ionicons name="checkmark-circle" size={22} color={colors.success} /> : null}
            {reveal && !isKey && selected ? <Ionicons name="close-circle" size={22} color={colors.danger} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function CategoryList({ q, selection, onChange, locked, reveal }: ListProps) {
  const map: Record<string, boolean> = selection && !Array.isArray(selection) ? selection : {};
  const key = q.answer as Record<string, boolean>;

  const set = (id: string, value: boolean) => {
    if (locked) return;
    onChange({ ...map, [id]: value });
  };

  return (
    <View style={{ gap: 10 }}>
      {q.options.map((o) => {
        const chosen = map[o.id];
        const right = chosen !== undefined && chosen === key[o.id];
        return (
          <View key={o.id} style={styles.statement}>
            <Text style={styles.optionText}>{o.text}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {([true, false] as const).map((val) => {
                const selected = chosen === val;
                const isKey = key[o.id] === val;
                const state = reveal ? (isKey ? 'correct' : selected ? 'wrong' : 'idle') : selected ? 'selected' : 'idle';
                return (
                  <Pressable
                    key={String(val)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, selected, disabled: locked }}
                    accessibilityLabel={`${val ? 'Benar' : 'Salah'} untuk: ${o.text}${reveal && isKey ? '. Ini jawaban yang benar' : ''}`}
                    onPress={() => set(o.id, val)}
                    style={[styles.choice, stateStyles[state]]}
                  >
                    <Text style={styles.choiceText}>{val ? 'Benar' : 'Salah'}</Text>
                  </Pressable>
                );
              })}
            </View>
            {reveal ? (
              <T v="small" style={{ color: right ? colors.success : colors.danger, fontWeight: '700' }}>
                {right ? 'Tepat' : chosen === undefined ? 'Belum dijawab' : 'Kurang tepat'}
              </T>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const stateStyles = StyleSheet.create({
  idle: { backgroundColor: colors.white, borderColor: colors.border },
  selected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  correct: { backgroundColor: colors.successSoft, borderColor: colors.success },
  wrong: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
});

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 8 },
  letter: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#EEF0F6', alignItems: 'center', justifyContent: 'center' },
  letterText: { fontSize: 13, fontWeight: '700', color: colors.text },
  optionText: { flex: 1, fontSize: 15, color: colors.text, lineHeight: 21 },
  statement: { gap: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, padding: 12 },
  choice: { flex: 1, minHeight: 44, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontSize: 14, fontWeight: '700', color: colors.text },
});
