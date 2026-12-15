import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Switch, TextInput, View } from 'react-native';
import { CLOUD_ENABLED } from '../src/config';
import { signIn, signUp } from '../src/lib/cloud';
import { useApp } from '../src/state/AppContext';
import { Button, Card, Row, Screen, Segmented, T } from '../src/ui/kit';
import { colors, radius } from '../src/ui/theme';

export default function Auth() {
  const { profile } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  const submit = async () => {
    setMessage(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMessage({ kind: 'error', text: 'Masukkan alamat email yang valid.' });
    if (password.length < 8) return setMessage({ kind: 'error', text: 'Kata sandi minimal 8 karakter.' });
    if (mode === 'up' && !consent) return setMessage({ kind: 'error', text: 'Persetujuan orang tua/wali diperlukan untuk membuat akun.' });
    setBusy(true);
    const res = mode === 'in' ? await signIn(email, password) : await signUp(email, password, profile?.grade ?? 12, consent);
    setBusy(false);
    if (!res.ok) return setMessage({ kind: 'error', text: res.error });
    if (mode === 'in') {
      router.back();
    } else {
      setMessage({ kind: 'ok', text: 'Akun dibuat. Jika diminta, buka emailmu untuk verifikasi, lalu masuk.' });
      setMode('in');
      setPassword('');
    }
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <T v="h1">{mode === 'in' ? 'Masuk' : 'Buat akun'}</T>
      <T v="muted">Akun hanya diperlukan untuk ikut peringkat. Latihan tetap berjalan tanpa akun.</T>

      {!CLOUD_ENABLED ? (
        <Card tone="warn">
          <T v="small">Fitur akun belum diaktifkan pada versi ini.</T>
        </Card>
      ) : null}

      <Segmented
        options={[
          { value: 'in' as const, label: 'Masuk' },
          { value: 'up' as const, label: 'Daftar' },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setMessage(null);
        }}
      />

      <View style={{ gap: 6 }}>
        <T v="label">EMAIL</T>
        <TextInput
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          accessibilityLabel="Email"
          style={styles.input}
        />
      </View>
      <View style={{ gap: 6 }}>
        <T v="label">KATA SANDI</T>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          accessibilityLabel="Kata sandi"
          style={styles.input}
        />
      </View>

      {mode === 'up' ? (
        <Card tone="soft">
          <Row style={{ alignItems: 'flex-start' }}>
            <Switch value={consent} onValueChange={setConsent} accessibilityLabel="Persetujuan orang tua atau wali" trackColor={{ true: colors.primary, false: '#9AA0B4' }} />
            <T v="small" style={{ flex: 1 }}>
              Saya berusia 18 tahun ke atas, atau orang tua/wali saya telah menyetujui pembuatan akun ini. Data yang disimpan di server hanya email, kelas, nama tampilan (inisial), dan poin pekanan.
            </T>
          </Row>
        </Card>
      ) : null}

      {message ? (
        <Card tone={message.kind === 'error' ? 'danger' : 'success'}>
          <T v="small" style={{ color: message.kind === 'error' ? colors.danger : colors.success }}>{message.text}</T>
        </Card>
      ) : null}

      <Button label={busy ? 'Memproses…' : mode === 'in' ? 'Masuk' : 'Daftar'} disabled={busy || !CLOUD_ENABLED} onPress={submit} />
      <Button label="Batal" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 14, fontSize: 16, color: colors.text },
});
