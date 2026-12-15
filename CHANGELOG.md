# Changelog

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
