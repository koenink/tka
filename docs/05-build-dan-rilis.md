# 05 · Build dan Rilis

## 0. Status verifikasi

Repo ini disusun tanpa bisa menjalankan `npm install`. Belum pernah dijalankan: pemasangan paket, bundel Metro, build EAS, dan aplikasi di perangkat. Sudah dijalankan: `node scripts/validate-content.mjs`, `npm test` (tes logika), dan pengecekan tipe ketat untuk `src/logic` dan `tests`. Anggap langkah di bawah sebagai prosedur yang perlu dicoba, bukan jaminan.

## 1. Prasyarat

- Node.js 22.18 atau lebih baru (tes memakai type-stripping bawaan Node).
- Akun [Expo](https://expo.dev) (gratis) untuk build EAS.
- Untuk uji di HP: aplikasi Expo Go (atau emulator Android/Simulator iOS).
- Python 3 + Pillow hanya jika ingin membuat ulang ikon (`npm run icons`).

## 2. Pemasangan pertama

```bash
npm run setup
```

`package.json` sengaja memakai versi `"*"`. Perintah di atas menjalankan `npm install` lalu `npx expo install --fix`, yang mengganti `*` dengan versi yang cocok dengan Expo SDK terpasang. Setelah itu:

1. Commit `package.json` hasil perubahan dan **`package-lock.json`**.
2. Hapus komentar `"//"` di `package.json` jika mau.
3. Di `.github/workflows/ci.yml`, aktifkan `cache: npm` pada langkah `setup-node`.

Lalu:

```bash
npm run check     # validate:content + typecheck + test
npx expo start    # tekan "a" (Android) atau pindai QR dengan Expo Go
```

## 3. Akun cloud dan peringkat (opsional)

Tanpa konfigurasi ini aplikasi tetap lengkap secara offline; menu akun menjelaskan bahwa fitur belum aktif.

1. Buat proyek di [Supabase](https://supabase.com).
2. Terapkan `supabase/migrations/20261107000000_v1_leaderboard.sql` (SQL Editor atau `supabase db push`). **File ini belum pernah dijalankan**; tinjau dulu.
3. Authentication > Providers > Email: aktifkan; pilih apakah verifikasi email wajib.
4. Salin `.env.example` menjadi `.env`, isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` (Settings > API > anon public key). Jangan pernah memakai `service_role` di aplikasi.
5. Untuk build EAS, variabel itu harus diatur di EAS (build EAS tidak membaca `.env` lokal atau GitHub Secrets):
   ```bash
   npx eas-cli env:create
   ```
6. Siapkan halaman web untuk permintaan penghapusan akun/data dan kebijakan privasi (dibutuhkan toko aplikasi). Penghapusan dari dalam aplikasi sudah tersedia di menu Profil.

## 4. Build APK uji coba (EAS)

```bash
npx eas-cli login
npx eas-cli init                                   # menulis projectId ke app.json; commit
npx eas-cli build --platform android --profile preview
```

Hasilnya tautan unduh APK. Bagikan ke penguji (guru/siswa) untuk uji coba.

### Lewat GitHub Actions

1. Buat token di expo.dev (Account settings > Access tokens), simpan sebagai GitHub Secret `EXPO_TOKEN`.
2. Jalankan workflow **Build Android (EAS)** dari tab Actions (pilih profil), atau dorong tag `v1.0.0`.
3. Workflow menjalankan gerbang kualitas (validasi konten + tes) sebelum memulai build; status build dilihat di dasbor expo.dev.

Workflow **CI** berjalan pada setiap push/PR: validasi konten, tes, cek tipe, dan uji bundel Android (`expo export`).

## 5. Rilis ke toko

1. Ganti `id.example.latihantka` (bundleIdentifier dan package) di `app.json` dengan id milikmu. Id tidak bisa diubah setelah terbit.
2. Ganti ikon sementara di `assets/` dengan desain final.
3. **Telaah soal**: setiap soal berstatus `draft`. Setelah ditelaah guru ubah menjadi `reviewed`/`published`, lalu set `INCLUDE_DRAFT_QUESTIONS = false` di `src/config.ts`.
4. Build produksi: `npx eas-cli build --platform android --profile production` (menghasilkan `.aab`).
5. Google Play Console: buat aplikasi, isi formulir Keamanan Data (data yang dikumpulkan: email, kelas, poin; lihat `docs/06-keamanan-privasi.md`), kebijakan privasi, peringkat konten, dan tautan penghapusan akun. Unggah `.aab` ke jalur pengujian internal dulu.
6. Kirim otomatis (opsional): `npx eas-cli submit --platform android` (perlu service account Google).
7. iOS memerlukan Apple Developer Program; alurnya sama dengan `--platform ios`.

Pembaruan: naikkan `version` di `app.json`; `autoIncrement` pada profil production mengurus nomor build.

## 6. Pemecahan masalah

| Gejala | Perbaikan |
|---|---|
| Peringatan/galat versi paket tidak cocok | `npx expo install --fix`, lalu `npx expo-doctor` |
| Metro gagal me-resolve `import ... from './x.ts'` (berkas di `src/logic`) | Hapus akhiran `.ts` pada impor di `src/logic/*.ts` dan `tests/*.ts`, lalu ubah skrip `test` agar memakai loader yang sesuai; atau tetap pakai `.ts` dan pastikan `allowImportingTsExtensions` aktif di `tsconfig.json` |
| `expo/tsconfig.base` tidak ditemukan saat `npm run typecheck` | Pastikan `npm install` selesai; atau jalankan `npm run typecheck:logic` untuk logika saja |
| Galat `URL.protocol is not implemented` dari Supabase | `npx expo install react-native-url-polyfill` dan tambahkan `import 'react-native-url-polyfill/auto';` di baris pertama `src/lib/supabase.ts` |
| Plugin `expo-splash-screen` memberi peringatan opsi | Sesuaikan opsi plugin di `app.json` dengan dokumentasi SDK terpasang |
| `npm test` gagal "unknown option --experimental-strip-types" | Naikkan Node ke 22.18+ |
| Tidak ada soal untuk kelas/mapel tertentu | Jalankan `npm run validate:content`; periksa `INCLUDE_DRAFT_QUESTIONS` dan status soal |
