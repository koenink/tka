# Malas Belajar · Admin Bank Soal

**v1.1.0**: paket tryout resmi.

Dashboard administrator untuk bank soal **Latihan TKA**. Berupa situs statis (HTML + JavaScript tanpa framework), **tanpa server**: semua perubahan dikirim sebagai komit ke repo GitHub, dan GitHub Pages menerbitkan versi publik.

Repo ini adalah **sumber kebenaran soal**. Repo aplikasi (`latihan-tka`) tidak lagi mengedit soal; ia mengambil soal yang sudah ditelaah dari situs ini (lihat "Integrasi aplikasi" di bawah).

## Fitur

- **Bank soal**: filter per mapel, kelas, bab, status, tipe, dan pencarian; ubah status massal; hapus terpilih.
- **Editor soal**: tiga tipe (pilihan ganda, multi-jawaban, kategori Benar/Salah), soal grup dengan bacaan bersama, bab dan kompetensi baru, validasi langsung sebelum disimpan.
- **Impor CSV massal**: unduh templat, isi, unggah. Pratinjau menunjukkan soal baru, yang diperbarui, dan galat per nomor baris. Baris yang salah dilewati; baris yang benar tetap diterapkan.
- **Ekspor CSV** seluruh bank (format yang sama dengan impor, bisa diedit lalu diimpor ulang).
- **Mapel & bab**: ubah nama, tambah, dan hapus bab/kompetensi (hanya yang tidak dipakai).
- **Paket tryout**: buat paket tetap (judul, mapel, kelas, durasi, deskripsi, urutan soal 5–60). Pilih soal dari bank dengan mapel dan kelas yang sama. Durasi bisa diatur otomatis (2 menit per soal).
- **Kirim**: satu komit atomik per penyimpanan. Jika cabang berubah di tempat lain, komit ditolak dan tidak ada yang tertimpa.

## Alur kerja

1. Tulis atau impor soal. Status baru: `draft`.
2. Guru menelaah, lalu ubah status ke `ditelaah` (`reviewed`).
3. Saat siap tampil, ubah ke `terbit` (`published`). Hanya `ditelaah` dan `terbit` yang masuk ke situs publik.
4. Kirim. GitHub Actions memvalidasi, membangun `dist/`, dan menerbitkannya ke Pages (±1–2 menit).

## Paket tryout

Paket disimpan di `content/tryouts.json`. Aturan:

- Paket hanya tampil di aplikasi siswa dengan **status Terbit**.
- Situs publik hanya memuat paket terbit yang **semua soalnya sudah ditelaah atau terbit**. Paket lain tercatat di log build ("tidak terbit") dan tidak mengganggu situs.
- Galat validasi (soal tidak ada, mapel/kelas tidak cocok, jumlah di luar 5–60, durasi di luar 5–180 menit) menghalangi kirim.

## Format CSV

Pemisah kolom koma atau titik koma (Excel Indonesia) dikenali otomatis. Kolom:

| Kolom | Isi | Contoh |
|---|---|---|
| `id` | Kosongkan untuk id otomatis | `MAT6-024` |
| `mapel` | MAT, BIN, atau BING | `MAT` |
| `kelas` | 6, 9, atau 12 | `6` |
| `bab`, `kompetensi` | Judul; dibuat otomatis bila belum ada | `Pecahan` |
| `kesulitan` | mudah / sedang / sulit | `mudah` |
| `tipe` | tunggal / multi / kategori | `multi` |
| `grup`, `bacaan` | Id grup (opsional) dan teks bacaan. `bacaan` wajib pada baris pertama grup baru | `teks-hujan` |
| `soal` | Pertanyaan | |
| `opsi_a` … `opsi_f` | Pilihan (3–5; kategori 2–6 pernyataan) | |
| `kunci` | Pilihan/multi: huruf dipisah `\|` (`A\|C`). Kategori: `B\|S\|B` untuk tiap pernyataan | `B` |
| `pembahasan` | Wajib | |
| `status` | draft / ditelaah / terbit (kosong = draft) | `draft` |

Templat siap pakai tersedia di tombol **Unduh templat CSV**.

## Setup (sekali)

1. Buat repo baru **privat atau publik** (lihat catatan keamanan). Unggah isi folder ini, atau push dari terminal.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Buat **fine-grained personal access token** di GitHub (Settings → Developer settings):
   - Repository access: hanya repo ini.
   - Permissions: **Contents: Read and write**. Tidak perlu izin lain.
   - Masa berlaku pendek (mis. 90 hari).
4. Buka situs (`https://<user>.github.io/<repo>/`), isi pemilik, nama repo, cabang, dan token di tab **Pengaturan**. Token disimpan di browser ini; centang "ingat" hanya di komputer pribadi.

## Menjalankan lokal

```bash
npm run check          # validasi bank + tes unit
npm run serve          # http://localhost:8080 (dashboard)
npm run e2e            # uji browser Chromium dengan GitHub API tiruan (butuh Playwright)
npm run build          # membangun dist/ seperti Pages
```

## Integrasi aplikasi

Pages menerbitkan:

- `data/manifest.json`: daftar berkas, jumlah soal publik, dan `hash` per berkas.
- `data/<mapel>-<kelas>.json`: soal berstatus ditelaah/terbit saja, tanpa draf.

- `data/tryouts.json`: paket tryout yang lolos (lihat bagian Paket tryout).

Aplikasi cukup mengambil `manifest.json`, lalu mengunduh hanya berkas yang `hash`-nya berubah, dan menyimpannya di cache perangkat. Bank yang dibundel di aplikasi tetap dipakai sebagai cadangan saat offline. **Integrasi ini belum dikerjakan di aplikasi** (lihat catatan di ringkasan).

## Keamanan dan keterbatasan (baca sebelum dipakai)

- **Repo publik = soal dan kunci jawaban terbaca siapa pun.** GitHub Pages untuk repo privat memerlukan paket berbayar. Kunci jawaban pada akhirnya ada di aplikasi juga, jadi untuk latihan ini biasanya dapat diterima; untuk asesmen berisiko tinggi tidak.
- **Token** dengan izin tulis disimpan di `sessionStorage` (hilang saat tab ditutup) atau `localStorage` (jika dicentang "ingat"). Siapa pun yang membuka browser itu bisa memakainya. Jangan pakai di komputer bersama. Cabut token di GitHub bila perangkat hilang.
- **Tidak ada login dan peran.** Siapa pun yang memegang token bisa menulis. Pembatasan dilakukan lewat izin token dan proteksi cabang.
- **Proteksi cabang** (disarankan): Settings → Branches → aktifkan pull request wajib. Dengan itu, token hanya bisa membuka PR; penggabungan dilakukan admin. Dashboard saat ini menulis langsung ke cabang, jadi jika proteksi aktif, kirim akan gagal dan perlu diubah ke alur PR (belum diimplementasikan).
- **Cache CDN** tidak dipakai di sini; data diambil langsung dari Pages atau GitHub, sehingga perubahan tampil setelah workflow selesai.
- Dashboard diberi `noindex` tetapi tetap dapat dibuka siapa pun; ia tidak menampilkan data tanpa token.

## Struktur

```
index.html            dashboard
css/style.css
src/schema.js         validasi (dipakai dashboard, CLI, dan build)
src/csv.js            parser CSV, templat, ekspor, rencana impor
src/store.js          operasi bank di memori
src/github.js         klien GitHub (baca, komit atomik)
src/app.js            antarmuka
content/questions/    bank soal (sumber kebenaran)
src/tryouts.js         validasi paket tryout dan penyaringan untuk publikasi
content/tryouts.json  paket tryout (sumber kebenaran)
scripts/              validate.mjs, build-public.mjs, serve.mjs
tests/                tes unit (node:test) dan e2e.mjs (Playwright)
.github/workflows/    ci.yml (validasi + tes), pages.yml (terbitkan)
```
