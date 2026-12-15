# Bank soal

Sumber kebenaran soal ada di `content/questions/*.json`, satu berkas per mapel dan kelas: `mat-6.json`, `mat-9.json`, `mat-12.json`, `bin-6.json`, `bin-9.json`, `bin-12.json`, `bing-12.json`. Aplikasi memuatnya lewat `src/content/index.ts`. Berkas baru harus ditambahkan di sana.

## Aturan

1. Semua soal **orisinal**. Jangan menyalin soal resmi TKA, soal bimbel, atau buku. Boleh terinspirasi dari kisi-kisi dan bentuk soal.
2. Selaraskan dengan kisi-kisi resmi (Perkaban BSKAP 047/H/AN/2025 untuk SD dan SMP). Judul bab dan kompetensi di berkas v1 adalah penyusunan awal dan **belum dipetakan satu-satu ke kisi-kisi resmi**; lakukan pemetaan saat penelaahan.
3. Setiap soal wajib punya pembahasan, tingkat kesulitan, dan kompetensi.
4. Alur status: `draft` → `reviewed` (ditelaah guru) → `published`. Semua soal v1 berstatus `draft`.
5. Soal grup berbagi satu bacaan/data (`groups`); soal-soalnya otomatis tampil berurutan.
6. Hindari opsi "semua benar/semua salah" dan petunjuk jawaban pada panjang opsi. Urutan opsi diacak oleh aplikasi saat sesi (kunci memakai id, bukan huruf).
7. Matematika: periksa hitungan dua kali (pembuat dan penelaah). Pembahasan harus menunjukkan langkah.

## Format

```jsonc
{
  "schema": 1,
  "subject": "MAT",            // MAT | BIN | BING
  "grade": 12,                 // 6 | 9 | 12
  "chapters":     [{ "id": "mat12-eksplog", "title": "Eksponen dan logaritma" }],
  "competencies": [{ "id": "mat12-sifat-logaritma", "title": "Sifat logaritma" }],
  "groups":       [{ "id": "MAT12-G1", "stimulus": "Teks bacaan atau data bersama" }],
  "questions": [{
    "id": "MAT12-001",         // unik di seluruh bank
    "chapter": "mat12-eksplog",
    "competency": "mat12-sifat-logaritma",
    "difficulty": "easy",      // easy | medium | hard
    "type": "single",          // single | multi | category
    "group": null,             // id grup atau null
    "stem": "Pertanyaan ...",
    "options": [{ "id": "a", "text": "..." }],
    "answer": ["a"],           // single: 1 id; multi: >= 2 id; category: { "s1": true, "s2": false }
    "explanation": "Pembahasan ...",
    "status": "draft"
  }]
}
```

- `single`: 3 sampai 5 opsi, tepat satu kunci.
- `multi`: 3 sampai 5 opsi, dua kunci atau lebih, tidak boleh semua opsi benar. Penilaian: (benar dipilih − salah dipilih) / jumlah kunci, minimal 0.
- `category`: 2 sampai 6 pernyataan (id `s1`, `s2`, ...), kunci `{ id: true|false }`. Penilaian: proporsi pernyataan yang tepat.
- Kredit sebagian adalah kebijakan aplikasi, bukan ketentuan resmi TKA.

## Validasi

```bash
npm run validate:content
```

Memeriksa id unik, rujukan bab/kompetensi/grup, struktur opsi dan kunci per tipe, pembahasan tidak kosong, dan cakupan minimal per kelas. Tes `tests/content.test.ts` juga memastikan kunci setiap soal dinilai benar penuh oleh mesin penilai.

## Setelah penelaahan

1. Ubah `status` soal yang sudah lolos menjadi `reviewed` atau `published`.
2. Di `src/config.ts` set `INCLUDE_DRAFT_QUESTIONS = false` agar hanya soal yang sudah ditelaah yang tampil.
3. Jalankan `npm run check`.
