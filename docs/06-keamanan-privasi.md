# 06 · Keamanan dan Privasi

Dokumen kerja untuk pengembang, bukan nasihat hukum. Pengguna utama adalah anak di bawah umur; mintalah pendampingan penasihat hukum untuk kepatuhan UU Pelindungan Data Pribadi (UU PDP) dan ketentuan terkait perlindungan anak sebelum rilis publik.

## 1. Data yang ada

| Data | Disimpan di | Kapan |
|---|---|---|
| Nama panggilan, kelas, sekolah (opsional), pengaturan | Perangkat (AsyncStorage) | Selalu |
| Riwayat jawaban, skor, waktu per soal | Perangkat | Selalu (maks 400 sesi terakhir) |
| Email, kata sandi (di-hash oleh Supabase Auth), kelas, waktu persetujuan | Supabase | Hanya jika siswa membuat akun online |
| Label tampilan (inisial/nama), poin pekanan, kelas | Supabase (`leaderboard_entries`) | Hanya jika siswa membuat akun dan membuka Peringkat |

Tidak ada analitik, iklan, pelacak pihak ketiga, atau izin perangkat (kamera, lokasi, kontak) di v1.

## 2. Prinsip yang dipakai

- **Offline-first dan minimisasi data**: tanpa akun, tidak ada data yang keluar dari perangkat.
- **Inisial secara default** di peringkat; nama baru tampil jika siswa menyalakannya.
- **Persetujuan** orang tua/wali wajib dicentang saat mendaftar akun; waktu persetujuan disimpan di metadata akun.
- **Hapus data**: Profil > "Hapus semua data di perangkat" dan "Hapus akun online" (RPC `delete_my_account`, menghapus akun beserta baris peringkat lewat `on delete cascade`).
- **RLS aktif**: klien tidak dapat menulis langsung ke tabel peringkat; penulisan lewat fungsi `submit_weekly_points`. View `leaderboard_weekly` tidak membuka `user_id` atau email.
- Kunci `service_role` tidak pernah dipakai di aplikasi.

## 3. Keterbatasan yang diketahui (v1)

1. **Kunci jawaban ada di dalam paket aplikasi.** Siswa teknis dapat mengekstraknya. Dapat diterima untuk latihan, tidak untuk asesmen berisiko tinggi.
2. **Poin peringkat dihitung di perangkat.** Klien yang dimodifikasi dapat mengirim poin palsu. Server hanya membatasi: pekan harus pekan berjalan, rentang poin 0 sampai 20.000, dan poin tidak dapat turun. Tidak ada pembatasan laju.
3. **Tidak ada sinkronisasi riwayat antar-perangkat.** Riwayat hanya di perangkat; ganti HP berarti riwayat hilang kecuali ada pencadangan sistem.
4. **Penyimpanan lokal tidak dienkripsi** (AsyncStorage). Cukup untuk data non-sensitif ini, tetapi bukan untuk data yang lebih sensitif.
5. **Persetujuan orang tua hanya berupa kotak centang**, tanpa verifikasi identitas atau email orang tua.
6. **Migrasi SQL belum diuji** pada instance Supabase.
7. Belum ada halaman kebijakan privasi, syarat layanan, atau halaman web permintaan penghapusan data.

## 4. Rencana peningkatan

- Penilaian sisi server: simpan kunci di tabel terpisah (lihat `db/target-schema.sql`, `question_keys`), terima jawaban lewat RPC, hitung poin di server. Ini menutup keterbatasan 1 dan 2.
- Pembatasan laju dan deteksi pola tidak wajar pada pengiriman poin.
- Verifikasi persetujuan orang tua (email orang tua) dan peran orang tua/guru dengan tautan akun yang disetujui.
- Kebijakan privasi, syarat layanan, halaman penghapusan data, dan pemberitahuan dalam bahasa yang ramah anak.
- Pemindaian dependensi dan pembaruan SDK berkala.

## 5. Checklist sebelum rilis publik

- [ ] Tinjauan hukum atas persetujuan dan pemrosesan data anak
- [ ] Kebijakan privasi dan syarat layanan terbit, tautan di aplikasi dan toko
- [ ] Uji migrasi SQL dan RLS pada proyek Supabase staging (uji: pengguna A tidak bisa membaca/menulis baris pengguna B)
- [ ] Uji hapus akun end-to-end
- [ ] Formulir Keamanan Data di Play Console sesuai tabel di atas
- [ ] Soal ditelaah guru
