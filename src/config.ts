import Constants from 'expo-constants';

/**
 * v1 beta: seluruh soal berstatus "draft" (belum ditelaah guru). Setelah penelaahan, ubah status soal
 * menjadi "reviewed"/"published" di content/questions/*.json lalu set nilai ini menjadi false agar
 * hanya soal yang sudah ditelaah yang tampil.
 */
export const INCLUDE_DRAFT_QUESTIONS = true;

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
/** Fitur akun cloud dan peringkat aktif hanya jika dua variabel lingkungan di atas terisi. */
export const CLOUD_ENABLED = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Batas riwayat yang disimpan di perangkat (yang tertua dibuang). */
export const MAX_STORED_ATTEMPTS = 400;

export const APP_VERSION: string = Constants.expoConfig?.version ?? '1.0.0';
