import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, radius } from './theme';

// ---------- Layar ----------
export function Screen({
  children,
  scroll = true,
  edges = ['top', 'left', 'right'],
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  footer?: React.ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={styles.fixedContent}>{children}</View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

// ---------- Teks ----------
type Variant = 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'muted' | 'label';

export function T({ v = 'body', style, ...rest }: TextProps & { v?: Variant }) {
  return <Text {...rest} style={[textStyles[v], style]} />;
}

// ---------- Tombol ----------
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = buttonVariants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, v.box, pressed && { opacity: 0.85 }, disabled && { opacity: 0.45 }, style]}
    >
      <Text style={[styles.buttonText, { color: v.color }]}>{label}</Text>
    </Pressable>
  );
}

// ---------- Kartu ----------
export function Card({
  children,
  tone = 'plain',
  onPress,
  style,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  tone?: 'plain' | 'soft' | 'success' | 'warn' | 'danger' | 'primary';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const t = cardTones[tone];
  const box = [styles.card, { backgroundColor: t.bg, borderColor: t.border }, style];
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [box, pressed && { opacity: 0.9 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={box}>{children}</View>;
}

// ---------- Bilah progres ----------
export function Bar({ value, color = colors.primary, height = 8 }: { value: number; color?: string; height?: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={[styles.barTrack, { height, borderRadius: height / 2 }]}
    >
      <View style={{ width: `${pct}%` as `${number}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

// ---------- Chip dan kontrol segmen ----------
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <Text style={[styles.chipText, selected && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<V extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
}) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, on && styles.segmentItemOn]}
          >
            <Text style={[styles.segmentText, on && { color: colors.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Ubin angka ----------
export function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <Card tone="soft">
      <T v="h3">{title}</T>
      <T v="muted">{body}</T>
    </Card>
  );
}

// ---------- Gaya ----------
const textStyles: Record<Variant, TextStyle> = {
  h1: { fontSize: 24, fontWeight: '700', color: colors.text, lineHeight: 30 },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text, lineHeight: 24 },
  h3: { fontSize: 16, fontWeight: '600', color: colors.text, lineHeight: 23 },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  small: { fontSize: 13, color: colors.text, lineHeight: 18 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '700', color: colors.muted, letterSpacing: 0.3 },
};

const buttonVariants = {
  primary: { box: { backgroundColor: colors.primary, borderColor: colors.primary } as ViewStyle, color: colors.white },
  secondary: { box: { backgroundColor: colors.white, borderColor: colors.primary } as ViewStyle, color: colors.primary },
  ghost: { box: { backgroundColor: colors.white, borderColor: colors.border } as ViewStyle, color: colors.text },
  danger: { box: { backgroundColor: colors.white, borderColor: colors.danger } as ViewStyle, color: colors.danger },
};

const cardTones = {
  plain: { bg: colors.card, border: colors.border },
  soft: { bg: '#F1F2FA', border: '#F1F2FA' },
  success: { bg: colors.successSoft, border: colors.successSoft },
  warn: { bg: colors.warnSoft, border: colors.warnSoft },
  danger: { bg: colors.dangerSoft, border: colors.dangerSoft },
  primary: { bg: colors.primary, border: colors.primary },
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 32 },
  fixedContent: { flex: 1, padding: 16, gap: 12 },
  footer: { padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
  button: { minHeight: 48, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: 14, gap: 8 },
  barTrack: { width: '100%', backgroundColor: colors.track, overflow: 'hidden' },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  segment: { flexDirection: 'row', backgroundColor: '#EEF0F6', borderRadius: radius.md, padding: 3, gap: 3 },
  segmentItem: { flex: 1, minHeight: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentItemOn: { backgroundColor: colors.white },
  segmentText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  tile: { flex: 1, minWidth: 90, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, padding: 12, alignItems: 'center', gap: 2 },
  tileValue: { fontSize: 20, fontWeight: '700', color: colors.text },
  tileLabel: { fontSize: 11, color: colors.muted, textAlign: 'center' },
});
