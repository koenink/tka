# 07 · SIMTRO (Simulator Tryout): spesifikasi

Keputusan produk yang sudah disepakati. Angka di sini adalah aturan aplikasi, bukan ketentuan resmi TKA.

## Konsep

- Satu mode: **Tryout** (nama game: SIMTRO). Pemisahan "Simulasi acak" dan "Paket tryout" dihapus dari sisi siswa.
- Tampilan: game dengan dekorasi kelas (guru dan teman kelas hanya hiasan, tidak menampilkan data nyata).
- Setiap tryout dibagi **tahap 5 soal**. Progres tersimpan per tahap ("belum selesai" bisa dilanjutkan).
- Waktu per tahap **proporsional** terhadap waktu resmi:
  `detik per tahap = menit resmi × 60 × 5 ÷ jumlah soal resmi`.
  Contoh: SMP 75 menit / 30 soal → 750 detik (12,5 menit). SMA Matematika 75 menit / 25 soal → 900 detik.
- Grup kompetisi dengan kode atau scan QR (memerlukan backend, lihat bagian "Belum dikerjakan").
- Bagikan hasil sebagai kartu, dengan inisial dan tulisan "bukan skor resmi".

## Penilaian

| Kelas | Tampilan | Keterangan |
|---|---|---|
| 6 dan 9 | 0–100 (persentase berbobot) | Bobot kesulitan: mudah 1, sedang 1,5, sulit 2 |
| 12 | 200–800 (skala simulasi) + kategori | Konversi linear: 0% → 200, 100% → 800. Bukan konversi resmi |

Kategori kelas 12 (ambang awal, bisa diubah di `CATEGORY_THRESHOLDS`):
- **Good**: ≥ 75%
- **Okay**: 50–74,9%
- **Waduh**: < 50%

Kredit per soal:
- PG: 1 benar, 0 salah.
- PG kompleks: (benar dipilih − salah dipilih) ÷ jumlah kunci, minimal 0.
- Benar-Salah (kategori): proporsi pernyataan yang tepat.

## Komposisi soal

Target per tryout: **60% PG, 30% PG kompleks, 10% Benar-Salah** (dapat diubah di `MIX_TARGET`).
Pembulatan dengan metode sisa terbesar, sehingga jumlahnya selalu tepat. Grup bacaan tidak pernah terpotong. Jika bank kekurangan satu tipe, sisanya diisi tipe lain dan kekurangannya dicatat (`shortfall`) agar admin tahu.

## Pembahasan dan analisis (opsional)

- Pembahasan per soal setelah tahap atau tryout selesai.
- Analisis per materi (bab) dan per tingkat kesulitan, bukan hanya angka akhir.

## Belum dikerjakan

1. **Backend untuk grup** (Supabase, akun wajib untuk ikut grup). Skor grup harus dihitung di server, dan kunci jawaban dipindah ke server. Ini mengubah keputusan sebelumnya ("skor pribadi saja, tanpa peringkat").
2. **Layar tahap dan tema kelas** (UI).
3. **Pembahasan dan analisis per materi** (UI dan agregasi).
4. **Bank soal**: 30 soal telaah per mapel per jenjang (resmi SMP dan SMA 25–30 soal per mapel).
5. **Kartu bagikan** (gambar).

## Yang sudah ada di kode

- `src/logic/simtro.ts`: skala, konversi, kategori, persentase berbobot, waktu tahap, pemisahan tahap, dan komposisi soal.
- `tests/simtro.test.ts`: 9 tes.
