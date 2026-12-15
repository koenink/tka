import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parseCsv, planImport, templateCsv, exportCsv, toCsv, COLUMNS } from '../src/csv.js';
import { validateAll } from '../src/schema.js';

const load = () => {
  const files = {};
  for (const f of readdirSync('content/questions')) files[f.replace('.json', '')] = JSON.parse(readFileSync(`content/questions/${f}`, 'utf8'));
  return files;
};
const H = COLUMNS.join(',');

test('parser: kutip, koma, baris baru dalam sel, BOM, CRLF', () => {
  const p = parseCsv('﻿a,b,c\r\n1,"x, y","baris1\nbaris2 ""kutip"""\r\n');
  assert.equal(p.delimiter, ',');
  assert.deepEqual(p.rows[1].cells, ['1', 'x, y', 'baris1\nbaris2 "kutip"']);
  assert.equal(p.rows.length, 2);
});

test('parser: pemisah titik koma (Excel Indonesia) dan tab terdeteksi', () => {
  assert.equal(parseCsv('a;b;c\n1;2;3').delimiter, ';');
  assert.deepEqual(parseCsv('a;b;c\n1;"2,5";3').rows[1].cells, ['1', '2,5', '3']);
  assert.equal(parseCsv('a\tb\n1\t2').delimiter, '\t');
});

test('parser: nomor baris merujuk ke baris fisik walau ada sel multi-baris', () => {
  const p = parseCsv('a,b\n"x\ny",1\n2,3');
  assert.deepEqual(p.rows.map((r) => r.line), [1, 2, 4]);
});

test('templat CSV dapat diimpor tanpa galat dan menghasilkan bank valid', () => {
  const r = planImport(templateCsv(), load());
  assert.deepEqual(r.errors, []);
  assert.equal(r.added.length, 5);
  assert.equal(r.rows, 5);
  assert.deepEqual(validateAll(r.files).errors, []);
  // soal kategori terbaca benar
  const cat = r.files['mat-6'].questions.find((q) => q.type === 'category' && q.stem.startsWith('Tentukan Benar'));
  assert.deepEqual(cat.answer, { s1: true, s2: true, s3: false });
  // soal multi
  const multi = r.files['mat-6'].questions.find((q) => q.type === 'multi' && q.stem.includes('SEMUA pecahan'));
  assert.deepEqual(multi.answer, ['a', 'c']);
  // grup dipakai bersama oleh dua soal BIN
  const bin = r.files['bin-6'].questions.slice(-2);
  assert.equal(bin[0].group, bin[1].group);
  assert.ok(bin[0].group);
  assert.equal(r.files['bin-6'].groups.length, load()['bin-6'].groups.length + 1);
});

test('impor tidak mengubah masukan; id otomatis berurutan; bab/kompetensi baru dibuat', () => {
  const files = load();
  const snapshot = JSON.stringify(files);
  const r = planImport(templateCsv(), files);
  assert.equal(JSON.stringify(files), snapshot);
  assert.deepEqual(r.added.slice(0, 3), ['MAT6-024', 'MAT6-025', 'MAT6-026']);
  assert.ok(r.newCompetencies.length >= 1);
});

test('ekspor lalu impor ulang (timpa) menghasilkan bank identik', () => {
  const files = load();
  const csv = exportCsv(files);
  const r = planImport(csv, files, { overwrite: true });
  assert.deepEqual(r.errors, []);
  assert.equal(r.updated.length, 131);
  assert.deepEqual(r.files, files);
});

test('ekspor dengan pemisah koma juga bolak-balik', () => {
  const files = load();
  const r = planImport(exportCsv(files, { delimiter: ',' }), files, { overwrite: true });
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.files, files);
});

test('id sudah ada: dilewati kecuali timpa', () => {
  const files = load();
  const rows = [COLUMNS, ['MAT6-001', 'MAT', 6, 'Pecahan', 'x', 'mudah', 'tunggal', '', '', 'Soal baru?', 'a', 'b', 'c', '', '', '', 'A', 'Karena.', 'draft']];
  const r1 = planImport(toCsv(rows), files);
  assert.equal(r1.skipped.length, 1);
  assert.equal(r1.added.length, 0);
  assert.deepEqual(r1.files, files);
  const r2 = planImport(toCsv(rows), files, { overwrite: true });
  assert.equal(r2.updated.length, 1);
  assert.equal(r2.files['mat-6'].questions[0].stem, 'Soal baru?');
});

test('galat per baris: baris buruk dilewati, baris baik tetap diterapkan, pesan menyebut nomor baris', () => {
  const files = load();
  const csv = [
    H,
    ',MAT,6,Pecahan,Komp A,mudah,tunggal,,,Soal 1?,a,b,c,,,,A,Pembahasan.,draft',
    ',MAT,6,Pecahan,Komp A,gampang,tunggal,,,Soal 2?,a,b,c,,,,A,Pembahasan.,draft',
    ',MAT,6,Pecahan,Komp A,mudah,tunggal,,,Soal 3?,a,b,c,,,,Z,Pembahasan.,draft',
    ',MAT,6,Pecahan,Komp A,mudah,multi,,,Soal 4?,a,b,c,,,,A,Pembahasan.,draft',
    ',MAT,6,Pecahan,Komp A,mudah,tunggal,,,Soal 5?,a,b,c,,,,B,,draft',
    ',MAT,7,Pecahan,Komp A,mudah,tunggal,,,Soal 6?,a,b,c,,,,A,Pembahasan.,draft',
    ',MAT,6,Pecahan,Komp A,sedang,kategori,,,Soal 7?,x,y,,,,,B,Pembahasan.,draft',
    ',,,,,,,,,,,,,,,,,,',
    ',BIN,6,Bab,Komp,mudah,tunggal,grupbaru,,Soal 8?,a,b,c,,,,A,Pembahasan.,draft',
    ',BIN,6,Bab,Komp,mudah,tunggal,,Bacaan tanpa grup,Soal 9?,a,b,c,,,,A,Pembahasan.,draft',
  ].join('\n');
  const r = planImport(csv, files);
  assert.equal(r.added.length, 1);
  const byLine = Object.fromEntries(r.errors.map((e) => [e.line, e.msg]));
  assert.match(byLine[3], /kesulitan tidak dikenal/);
  assert.match(byLine[4], /kunci "Z" tidak valid/);
  assert.match(byLine[5], /minimal 2 kunci/);
  assert.match(byLine[6], /pembahasan kosong/);
  assert.match(byLine[7], /kelas harus 6, 9, atau 12/);
  assert.match(byLine[8], /kunci kategori harus 2 nilai/);
  assert.match(byLine[10], /bacaan kosong/);
  assert.match(byLine[11], /grup kosong/);
  assert.equal(r.rows, 9); // baris kosong tidak dihitung
  // baris gagal tidak meninggalkan bab/grup yatim
  assert.equal(r.files['bin-6'].groups.length, files['bin-6'].groups.length);
  assert.deepEqual(validateAll(r.files).errors, []);
});

test('kolom wajib hilang / CSV kosong / kutip tak tertutup', () => {
  assert.match(planImport('a,b\n1,2', {}).errors[0].msg, /Kolom wajib/);
  assert.match(planImport('', {}).errors[0].msg, /kosong/);
  assert.ok(planImport(`${H}\n"x,1`, {}).errors.some((e) => /kutip/.test(e.msg)));
});

test('header alias bahasa Inggris dan nilai fleksibel (nama mapel, "Kelas 9", terbit)', () => {
  const csv = 'subject,grade,chapter,competency,difficulty,type,stem,option_a,option_b,option_c,answer,explanation,status\n' +
    'Matematika,Kelas 9,Aljabar,Persamaan,Sulit,Pilihan ganda,2+2=?,3,4,5,b,Empat.,Terbit';
  const r = planImport(csv, load());
  assert.deepEqual(r.errors, []);
  const q = r.files['mat-9'].questions.at(-1);
  assert.equal(q.status, 'published');
  assert.equal(q.difficulty, 'hard');
  assert.deepEqual(q.answer, ['b']);
});

test('mapel/kelas baru membuat berkas baru', () => {
  const csv = `${H}\n,BING,6,Vocabulary,Kata benda,mudah,tunggal,,,Pilih kata benda.,run,table,fast,,,,B,Table adalah kata benda.,draft`;
  const r = planImport(csv, load());
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.newFiles, ['bing-6']);
  assert.equal(r.files['bing-6'].questions[0].id, 'BING6-001');
});

test('teks dengan koma, kutip, dan baris baru bertahan bolak-balik', () => {
  const rows = [COLUMNS, ['', 'MAT', 6, 'Bab', 'Komp', 'mudah', 'tunggal', '', '', 'Baris 1\nBaris "2", ya?', 'a,b', 'c;d', '"e"', '', '', '', 'A', 'Penjelasan;\nlengkap', 'draft']];
  const r = planImport(toCsv(rows, ';'), {});
  assert.deepEqual(r.errors, []);
  const q = r.files['mat-6'].questions[0];
  assert.equal(q.stem, 'Baris 1\nBaris "2", ya?');
  assert.deepEqual(q.options.map((o) => o.text), ['a,b', 'c;d', '"e"']);
  assert.equal(q.explanation, 'Penjelasan;\nlengkap');
});
