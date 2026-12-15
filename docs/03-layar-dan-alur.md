# 03 · Layar dan Alur

Visual lengkap: `design/mockup-rekap.html` (buka di browser desktop).

## Alur utama

Daftar → pilih kelas (dan paket mapel untuk kelas 12) → beranda → latihan per bab → soal → pembahasan → (ulang) → simulasi TKA → hasil → statistik → peringkat.

## Daftar layar

| No | Layar | Tujuan | Komponen utama | Data yang dibutuhkan |
|---|---|---|---|---|
| 1 | Masuk & daftar | Membuat akun | Pilihan peran, form nama/email/sandi, Google, catatan persetujuan orang tua | profiles |
| 2 | Pilih kelas & mapel | Menentukan jenjang dan paket mapel | Kartu kelas 6/9/12, mapel wajib, pilihan 2 mapel (kelas 12) | subjects, subject_grades, student_subject_choices |
| 3 | Beranda | Titik masuk harian | Lanjutkan latihan, progres mapel, kuis harian, simulasi, streak | attempts, chapters |
| 4 | Latihan per bab | Memilih bab | Daftar bab + progres, tab Remedial dan Kuis harian | chapters, attempts |
| 5 | Latihan soal | Mengerjakan soal | Progres, tipe soal, opsi, tandai, periksa jawaban | questions, question_options |
| 6 | Pembahasan | Belajar dari jawaban | Status benar/salah, langkah pembahasan, kompetensi, simpan ke remedial | question_keys, explanation |
| 7 | Simulasi TKA | Meniru ujian berbasis komputer | Timer, soal grup, multi-jawaban, navigasi nomor, tanda ragu | tryout_packages, question_groups |
| 8 | Hasil simulasi | Evaluasi | Skor, benar/salah/kosong, skor per mapel, kompetensi kuat/lemah, remedial | attempts, attempt_answers |
| 9 | Statistik | Memantau perkembangan | Tren skor, peta kompetensi, akurasi, waktu per soal | attempt_answers, competencies |
| 10 | Peringkat | Membandingkan secara sehat | Lingkup (semua mapel/mapel/sekolah), periode, baris "kamu", catatan privasi | leaderboard views |
| 11 | Profil & lencana | Personalisasi | Target harian, lencana, saklar privasi dan pengingat | profiles, badges |
| 12 | Pantauan orang tua & guru | Memberi dukungan | Waktu belajar mingguan, topik perlu didampingi, ringkasan kelas, bagikan laporan | guardianships, classrooms |

## Catatan UX

- Target sentuh minimal 44 px, teks kontras baik, jangan mengandalkan warna saja untuk status.
- Mode latihan tanpa timer; mode simulasi berwaktu dengan navigasi nomor dan tanda ragu.
- Tampilan simulasi meniru pola ujian berbasis komputer agar siswa terbiasa.
- Peringkat default tampil inisial.
