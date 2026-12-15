import { getSupabase } from './supabase';
import type { Grade } from '../logic/types';

export type Result<T = void> = ({ ok: true } & (T extends void ? object : { data: T })) | { ok: false; error: string };

export interface LeaderRow {
  rank: number;
  label: string;
  points: number;
  isMe: boolean;
}

const NOT_CONFIGURED = 'Fitur akun belum diaktifkan pada versi ini.';

function friendly(message: string | undefined): string {
  const m = (message ?? '').toLowerCase();
  if (m.includes('invalid login')) return 'Email atau kata sandi salah.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Email ini sudah terdaftar. Coba masuk.';
  if (m.includes('not confirmed')) return 'Email belum diverifikasi. Periksa kotak masuk emailmu.';
  if (m.includes('password')) return 'Kata sandi belum memenuhi syarat (minimal 8 karakter).';
  if (m.includes('rate limit') || m.includes('too many')) return 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.';
  if (m.includes('network') || m.includes('fetch')) return 'Tidak ada koneksi internet.';
  return 'Terjadi kesalahan. Coba lagi.';
}

export async function currentUserEmail(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    return data.session?.user.email ?? null;
  } catch {
    return null;
  }
}

/** Mendaftar. `consent` wajib true: persetujuan pengguna dewasa atau orang tua/wali untuk siswa di bawah umur. */
export async function signUp(email: string, password: string, grade: Grade, consent: boolean): Promise<Result> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: NOT_CONFIGURED };
  if (!consent) return { ok: false, error: 'Persetujuan orang tua/wali diperlukan untuk membuat akun.' };
  try {
    const { error } = await sb.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { grade, consent: true, consent_at: new Date().toISOString() } },
    });
    return error ? { ok: false, error: friendly(error.message) } : { ok: true };
  } catch (e) {
    return { ok: false, error: friendly(e instanceof Error ? e.message : undefined) };
  }
}

export async function signIn(email: string, password: string): Promise<Result> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: NOT_CONFIGURED };
  try {
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    return error ? { ok: false, error: friendly(error.message) } : { ok: true };
  } catch (e) {
    return { ok: false, error: friendly(e instanceof Error ? e.message : undefined) };
  }
}

export async function signOut(): Promise<void> {
  try {
    await getSupabase()?.auth.signOut();
  } catch {
    // diabaikan
  }
}

/** Mengirim poin pekanan. Server hanya menerima pekan berjalan dan tidak pernah menurunkan poin. */
export async function submitWeeklyPoints(week: string, grade: Grade, label: string, points: number): Promise<Result> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: NOT_CONFIGURED };
  try {
    const { error } = await sb.rpc('submit_weekly_points', { p_week: week, p_grade: grade, p_label: label, p_points: points });
    return error ? { ok: false, error: friendly(error.message) } : { ok: true };
  } catch (e) {
    return { ok: false, error: friendly(e instanceof Error ? e.message : undefined) };
  }
}

export async function fetchLeaderboard(week: string, grade: Grade): Promise<Result<{ top: LeaderRow[]; me: LeaderRow | null }>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: NOT_CONFIGURED };
  try {
    const toRow = (r: { rank: number; label: string; points: number; is_me: boolean }): LeaderRow => ({
      rank: r.rank,
      label: r.label,
      points: r.points,
      isMe: r.is_me,
    });
    const top = await sb
      .from('leaderboard_weekly')
      .select('rank,label,points,is_me')
      .eq('week_start', week)
      .eq('grade', grade)
      .order('rank', { ascending: true })
      .limit(20);
    if (top.error) return { ok: false, error: friendly(top.error.message) };
    const me = await sb
      .from('leaderboard_weekly')
      .select('rank,label,points,is_me')
      .eq('week_start', week)
      .eq('grade', grade)
      .eq('is_me', true)
      .maybeSingle();
    if (me.error) return { ok: false, error: friendly(me.error.message) };
    return { ok: true, data: { top: (top.data ?? []).map(toRow), me: me.data ? toRow(me.data) : null } };
  } catch (e) {
    return { ok: false, error: friendly(e instanceof Error ? e.message : undefined) };
  }
}

/** Menghapus akun cloud beserta data peringkatnya. Data latihan di perangkat tidak ikut terhapus. */
export async function deleteAccount(): Promise<Result> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: NOT_CONFIGURED };
  try {
    const { error } = await sb.rpc('delete_my_account');
    if (error) return { ok: false, error: friendly(error.message) };
    await sb.auth.signOut();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: friendly(e instanceof Error ? e.message : undefined) };
  }
}
