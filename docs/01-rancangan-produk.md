# 01 · Rancangan Produk

Status: draf 1 · 7 November 2026

## 1. Tujuan

Membantu siswa kelas 6, 9, dan 12 berlatih menghadapi TKA lewat latihan terstruktur, simulasi berwaktu, analisis kelemahan, dan motivasi yang sehat. Nada aplikasi: persiapan dan pemetaan kemampuan, bukan menakut-nakuti. TKA sendiri bukan penentu kelulusan.

## 2. Pengguna dan peran

| Peran | Kemampuan utama |
|---|---|
| Siswa | Daftar, pilih kelas, latihan, simulasi, lihat statistik dan peringkat |
| Orang tua | Memantau waktu belajar dan topik lemah anak (dengan tautan akun yang disetujui) |
| Guru | Membuat kelas, melihat ringkasan kelas, (tahap lanjut) menulis soal |
| Admin | Mengelola bank soal, review, dan moderasi |

## 3. Struktur konten

Kelas → Mata pelajaran → Bab → Kompetensi → Soal.

- Kelas 6 dan 9: Bahasa Indonesia, Matematika.
- Kelas 12: Bahasa Indonesia, Matematika, Bahasa Inggris + 2 mapel pilihan.
- Tiap soal memiliki: tipe (pilihan ganda 1 jawaban, multi-jawaban, kategori), tingkat kesulitan, tag kompetensi, pembahasan, status review, dan (opsional) teks soal grup.

## 4. Pendaftaran

- Email atau Google, verifikasi email.
- Profil: nama panggilan, kelas, sekolah (opsional), paket mapel (kelas 12).
- Siswa di bawah 13 tahun: persetujuan orang tua sebelum akun aktif (perhatikan UU PDP).
- Nama di peringkat default berupa inisial; siswa dapat mengatur sendiri.

## 5. Mode latihan

1. **Latihan per bab**: tanpa timer, pembahasan langsung.
2. **Kuis harian**: 5 sampai 10 soal.
3. **Remedial otomatis**: dari soal/kompetensi yang sering salah.
4. **Simulasi TKA**: berwaktu, navigasi nomor soal, tanda ragu, pembahasan setelah selesai.

## 6. Penilaian

- Skor dasar: benar/salah (multi-jawaban dan kategori dapat diberi nilai sebagian, ditentukan kemudian).
- Skor tertimbang kesulitan soal (bobot ditentukan di konfigurasi aplikasi).
- Simpan waktu pengerjaan per soal untuk analisis kecepatan.
- Kesulitan soal dikalibrasi dari data nyata (persentase benar), bukan hanya label manual.
- Kunci jawaban tidak boleh dikirim ke perangkat sebelum siswa menjawab (lihat `db/target-schema.sql`, tabel `question_keys`).

## 7. Peringkat

- Papan: per kelas, per mapel, per sekolah; mingguan dan bulanan.
- Poin = skor tertimbang + konsistensi belajar, bukan sekadar jumlah soal.
- Tidak ada peringkat lintas jenjang.
- Privasi: inisial atau nama samaran; opsi menyembunyikan nama.

## 8. Dashboard

- Siswa: tren skor, peta kompetensi (kuat/lemah), streak, target harian, riwayat simulasi, rekomendasi latihan.
- Orang tua: waktu belajar mingguan, topik yang perlu didampingi, bagikan laporan.
- Guru: ringkasan kelas (skor, keaktifan, siswa yang jarang aktif).

## 9. Saran profesional

- **Kualitas soal adalah nyawa produk.** Proses penulis + penelaah; target awal 50 sampai 100 soal per bab untuk mapel prioritas; jangan menyalin soal berhak cipta.
- **Mulai sempit.** Rilis awal: Matematika dan Bahasa Indonesia untuk kelas 6, 9, 12; mapel lain menyusul.
- **Gamifikasi secukupnya.** Peringkat global bisa menimbulkan tekanan dan kecurangan; imbangi dengan lencana progres pribadi dan peringkat kelompok kecil.
- **Anti-curang.** Acak urutan soal dan opsi, batasi waktu, deteksi pola jawaban tidak wajar, jaga kunci jawaban di server.
- **Privasi dan keamanan.** Data anak sensitif: minimalkan data, enkripsi, patuhi UU PDP.
- **Monetisasi.** Freemium (latihan dasar gratis; simulasi dan analisis mendalam berbayar), paket sekolah/guru.
- **Aksesibilitas.** Mobile-first, ringan untuk koneksi terbatas, kontras teks baik, target sentuh minimal 44 px.
- **Metrik awal.** Retensi 7 hari, soal per sesi, tingkat penyelesaian simulasi.
