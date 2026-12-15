# Latihan TKA (nama sementara)

Aplikasi mobile (Expo / React Native) untuk berlatih **Tes Kemampuan Akademik (TKA)** kelas **6 (SD/MI), 9 (SMP/MTs), dan 12 (SMA/SMK/MA)**.

**Versi 1.1.0 (beta).** Berjalan penuh secara offline; akun online dan peringkat bersifat opsional.

## Isi v1

| Fitur | Keterangan |
|---|---|
| Orientasi | Nama panggilan, pilih kelas 6/9/12, sekolah (opsional) |
| Bank soal | 131 soal orisinal: Matematika dan Bahasa Indonesia untuk kelas 6, 9, 12; Bahasa Inggris untuk kelas 12 |
| Bentuk soal | Pilihan ganda, multi-jawaban, kategori (Benar/Salah), dan soal grup dengan bacaan/data bersama |
| Mode | Latihan per bab, kuis harian, remedial otomatis, paket tryout resmi (soal tetap, waktu per paket, pembahasan setelah selesai), simulasi acak berwaktu |
| Penilaian | Skor 0-100 dengan kredit sebagian, poin tertimbang kesulitan, waktu per soal, pembahasan |
| Dashboard | Progres mapel, target harian, hari beruntun, tren skor mingguan, peta kompetensi kuat/lemah, riwayat |
| Peringkat | Poin pekanan per kelas (anti-"farming", bonus konsistensi); papan online opsional via Supabase |
| Lencana | 8 lencana progres pribadi |
| Laporan | Ringkasan mingguan yang dapat dibagikan ke orang tua/guru lewat menu bagikan |
| Privasi | Data di perangkat; nama tampil sebagai inisial secara default; hapus data lokal dan hapus akun online dari dalam aplikasi |

**Belum ada di v1:** soal mapel pilihan kelas 12 (Fisika, Biologi, dll.), akun/dashboard terpisah untuk orang tua dan guru, penilaian sisi server. Lihat `docs/04-roadmap.md`.

## Mulai cepat

```bash
npm run setup      # npm install + npx expo install --fix (menyelaraskan versi dengan Expo SDK), lalu commit package-lock.json
npm run check      # validasi soal + cek tipe + tes
npx expo start     # jalankan di Expo Go / emulator
```

Build APK uji coba (EAS) dan rilis: lihat **`docs/05-build-dan-rilis.md`**.

> **Penting, status verifikasi.** Repo ini disusun di lingkungan tanpa akses `npm install`, jadi **aplikasi belum pernah dijalankan atau dibuild**. Yang sudah diverifikasi: validator bank soal, 39 tes logika (Node), pengecekan tipe ketat untuk lapisan logika, dan sintaks seluruh berkas TSX. Yang belum: pengecekan tipe UI penuh, bundel Metro, dan tampilan di perangkat. Jalankan `npm run setup` dan `npm run check`; kemungkinan ada perbaikan kecil pada percobaan pertama (lihat bagian Pemecahan masalah di `docs/05-build-dan-rilis.md`).

## Struktur repo

```
app/                     # layar (Expo Router): onboarding, tab, sesi, hasil, akun
  (tabs)/                # Beranda, Latihan, Statistik, Peringkat, Profil
src/
  logic/                 # logika murni TypeScript (skor, pemilihan soal, sesi, statistik, peringkat) + tes
  state/                 # context aplikasi dan sesi, penyimpanan lokal
  ui/                    # komponen dan tema
  lib/                   # klien Supabase (opsional)
  content/index.ts       # memuat bank soal JSON
content/questions/       # bank soal (JSON), sumber kebenaran
scripts/                 # validate-content.mjs, make-icons.py
tests/                   # tes Node (node:test)
supabase/migrations/     # SQL peringkat + hapus akun (belum diuji pada instance nyata)
.github/workflows/       # ci.yml, build-android.yml
docs/                    # rancangan, cakupan TKA, layar, roadmap, build, keamanan
design/mockup-rekap.html # rekap mockup 12 layar (rancangan awal)
db/target-schema.sql     # skema target jangka panjang (bukan yang dipakai v1)
```

## Catatan penting

- **Soal berstatus `draft`** (belum ditelaah guru). Jangan rilis ke publik sebelum soal ditelaah; setelah itu ubah status dan set `INCLUDE_DRAFT_QUESTIONS = false` di `src/config.ts`. Lihat `content/README.md`.
- Repo ini **private**. Jangan commit `.env`, keystore, atau data siswa. Kunci `anon` Supabase memang publik; kunci `service_role` tidak boleh masuk aplikasi atau repo.
- Detail resmi TKA (jadwal, durasi, mapel pilihan) dapat berubah. Jumlah soal dan waktu simulasi di aplikasi adalah pendekatan, bukan ketentuan resmi. Rujukan: `docs/02-cakupan-tka.md`.
- Aplikasi ini bukan produk resmi Kemendikdasmen.
