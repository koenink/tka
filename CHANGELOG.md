# Changelog

## 2.0.0 · 2026-12-16 (alpha)

Nama game menjadi **SIMTRO** (Simulator Tryout). Pemisahan TKA dan tryout dihapus dari sisi siswa.

- Aturan penilaian: kelas 6 dan 9 memakai 0–100 (persentase berbobot kesulitan). Kelas 12 memakai skala simulasi 200–800 dengan kategori Waduh/Okay/Good. Konversi 200–800 bersifat linear dan buatan aplikasi.
- Waktu per tahap 5 soal dihitung proporsional terhadap waktu resmi.
- Komposisi soal 60% PG, 30% PG kompleks, 10% Benar-Salah, dengan grup bacaan yang tetap utuh.
- Modul logika baru `src/logic/simtro.ts` dengan 9 tes. Tampilan tahap, grup, dan bagikan hasil belum dikerjakan (lihat `docs/07-simtro.md`).

## 1.1.2 · 2026-12-16

- Label "Simulasi TKA" diganti menjadi "Simulasi acak" di beranda, layar soal, hasil, dan lencana. Istilah TKA hanya dipakai untuk merujuk tes resmi.
- Lencana "Simulasi pertama" kini mencakup simulasi acak dan paket tryout.

## 1.1.1 · 2026-12-16

Perbaikan build dan CI.

- Dependensi dikunci: `package.json` memakai versi set bawaan Expo SDK 58 (`node_modules/expo/bundledNativeModules.json`), dan `package-lock.json` ditambahkan. Sebelumnya semua versi `*`, sehingga CI menginstal kombinasi yang tidak cocok dan `@expo/cli` gagal.
- CI dan workflow build memakai `npm ci`. Langkah `expo install --fix` di CI dihapus.
- `react-dom` dipasang eksplisit (19.3.0) untuk menutup konflik peer dari `@expo/metro-runtime`.
- Pemeriksaan tipe lolos: ikon tab disesuaikan dengan tipe warna React Navigation; `tsconfig` menyertakan tipe Node untuk tes.
- Bundel Android (`expo export`) lolos di lingkungan uji.

## 1.1.0 · 2026-12-15

Paket tryout resmi.

- Paket tryout: soal tetap dengan urutan dan batas waktu, dikerjakan sama oleh semua siswa di kelasnya. Dibuat dan diterbitkan dari dashboard admin (`content/tryouts.json`).
- Di tab Latihan: bagian "Paket tryout" menampilkan paket untuk kelas siswa, jumlah percobaan, dan skor tertinggi. Pembahasan muncul setelah selesai; waktu habis otomatis mengumpulkan jawaban.
- Hasil sesi tryout mencatat paket asalnya (`packageId`); data lama tetap terbaca.
- Simulasi acak per mapel tetap tersedia, sekarang di bawah judul "Simulasi acak".
- Validasi paket (id soal, mapel dan kelas, jumlah 5–60 soal, durasi 5–180 menit) diuji di `tests/tryout.test.ts`.
- Peringkat antar-siswa per paket tidak dibuat (keputusan produk: skor pribadi saja). Peringkat umum yang sudah ada tidak berubah.

Belum diverifikasi di perangkat: tampilan layar paket baru (tidak dapat dikompilasi tanpa tipe React/Expo di lingkungan penyusunan).

## 1.0.0 (beta) · 2026-11-08

Rilis pertama.

- Aplikasi Expo / React Native (Expo Router, TypeScript) dengan 5 tab: Beranda, Latihan, Statistik, Peringkat, Profil, ditambah layar sesi, hasil, dan akun.
- Bank soal 131 butir (draft): Matematika dan Bahasa Indonesia kelas 6, 9, 12; Bahasa Inggris kelas 12. Tipe soal tunggal, multi-jawaban, kategori, dan soal grup.
- Latihan per bab, kuis harian deterministik per hari, remedial otomatis, simulasi berwaktu.
- Penilaian dengan kredit sebagian dan poin tertimbang kesulitan; poin pekanan anti-"farming".
- Dashboard: progres, target harian, hari beruntun (WIB), tren mingguan, peta kompetensi, riwayat, 8 lencana, laporan mingguan.
- Penyimpanan lokal offline-first; akun dan peringkat Supabase opsional dengan migrasi SQL, hapus akun, RLS.
- CI GitHub Actions (validasi konten, tes, cek tipe, uji bundel) dan workflow build Android via EAS.
- Validator bank soal dan 39 tes logika.

Belum diverifikasi: pemasangan paket, bundel Metro, build EAS, dan tampilan di perangkat (lihat `docs/05-build-dan-rilis.md`).
