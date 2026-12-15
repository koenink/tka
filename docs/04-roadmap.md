# 04 · Roadmap

## Status per tahap

| Tahap | Isi | Status |
|---|---|---|
| 0 | Validasi cakupan dengan dokumen resmi TKA; tentukan mapel pilihan kelas 12 | Sebagian (lihat `02-cakupan-tka.md`); daftar mapel pilihan belum diputuskan |
| 1 | Skema data dan alur layar | Selesai (v1 memakai penyimpanan lokal + skema peringkat kecil; skema penuh ada di `db/target-schema.sql`) |
| 2 | MVP: orientasi, pilih kelas, latihan Matematika dan Bahasa Indonesia, pembahasan, dashboard | **Kode selesai di v1.0.0, belum dijalankan di perangkat** |
| 3 | Simulasi berwaktu, hasil, remedial, analisis kompetensi | **Kode selesai di v1.0.0** |
| 4 | Peringkat, lencana, hari beruntun | **Kode selesai di v1.0.0** (peringkat online memerlukan Supabase) |
| 5 | Pantauan orang tua dan guru | Sebagian: laporan mingguan dibagikan lewat menu bagikan. Akun orang tua/guru belum ada |
| 6 | Bahasa Inggris dan mapel pilihan kelas 12 | Bahasa Inggris kelas 12 ada (14 soal). Mapel pilihan belum |

## Prioritas berikutnya (usulan)

1. **Jalankan dan perbaiki** di perangkat nyata: `npm run setup`, `npm run check`, uji manual semua alur di Android.
2. **Telaah soal** oleh guru (ubah status `draft` ke `reviewed`), tambah bank soal ke 50 sampai 100 per bab, sesuaikan dengan kisi-kisi resmi BSKAP.
3. **Uji coba terbatas** dengan guru dan beberapa siswa kelas 6, 9, 12; kumpulkan masukan UX.
4. **Penilaian sisi server** dan peringkat tahan curang (lihat `06-keamanan-privasi.md`).
5. **Mapel pilihan kelas 12** (mulai Fisika, Biologi, Sosiologi, Sejarah) setelah daftar resmi dipastikan.
6. **Akun orang tua/guru** dengan tautan yang disetujui.
7. Kebijakan privasi, tinjauan hukum, rilis uji internal Play Store.

## Kebersihan repo private

- Jangan commit `.env`, kunci, keystore, atau data siswa. Rahasia di GitHub Secrets (CI) dan variabel EAS (build).
- Lindungi cabang `main`: wajib pull request dan CI hijau.

## Checklist sebelum rilis publik

Lihat `05-build-dan-rilis.md` bagian 5 dan `06-keamanan-privasi.md` bagian 5.
