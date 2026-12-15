// Validator bank soal. Tanpa dependensi: jalankan dengan `node scripts/validate-content.mjs`.
// Keluar dengan kode 1 jika ada galat.
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'content', 'questions');

const GRADES = [6, 9, 12];
const SUBJECTS = ['MAT', 'BIN', 'BING'];
const TYPES = ['single', 'multi', 'category'];
const DIFFS = ['easy', 'medium', 'hard'];
const STATUSES = ['draft', 'reviewed', 'published'];
const REQUIRED_PER_GRADE = { 6: ['MAT', 'BIN'], 9: ['MAT', 'BIN'], 12: ['MAT', 'BIN', 'BING'] };

const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
if (files.length === 0) errors.push('Tidak ada berkas JSON di content/questions');

const seenIds = new Set();
const coverage = new Set();
const rows = [];

for (const file of files) {
  let data;
  try {
    data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  } catch (e) {
    err(file, `JSON tidak valid (${e.message})`);
    continue;
  }
  if (data.schema !== 1) err(file, 'schema harus 1');
  if (!SUBJECTS.includes(data.subject)) err(file, `subject tidak dikenal: ${data.subject}`);
  if (!GRADES.includes(data.grade)) err(file, `grade tidak dikenal: ${data.grade}`);
  coverage.add(`${data.grade}:${data.subject}`);

  const chapters = new Set((data.chapters ?? []).map((c) => c.id));
  const comps = new Set((data.competencies ?? []).map((c) => c.id));
  const groups = new Set((data.groups ?? []).map((g) => g.id));
  const perChapter = Object.fromEntries([...chapters].map((c) => [c, 0]));
  const usedGroups = new Set();
  const stems = new Map();

  for (const q of data.questions ?? []) {
    const where = `${file} [${q.id ?? '?'}]`;
    if (!q.id || typeof q.id !== 'string') { err(file, 'soal tanpa id'); continue; }
    if (seenIds.has(q.id)) err(where, 'id ganda');
    seenIds.add(q.id);
    if (!chapters.has(q.chapter)) err(where, `bab tidak ada: ${q.chapter}`);
    else perChapter[q.chapter]++;
    if (!comps.has(q.competency)) err(where, `kompetensi tidak ada: ${q.competency}`);
    if (!DIFFS.includes(q.difficulty)) err(where, `difficulty tidak valid: ${q.difficulty}`);
    if (!TYPES.includes(q.type)) err(where, `type tidak valid: ${q.type}`);
    if (!STATUSES.includes(q.status)) err(where, `status tidak valid: ${q.status}`);
    if (!q.stem || !q.stem.trim()) err(where, 'stem kosong');
    if (!q.explanation || !q.explanation.trim()) err(where, 'pembahasan kosong');
    if (q.group) {
      if (!groups.has(q.group)) err(where, `group tidak ada: ${q.group}`);
      usedGroups.add(q.group);
    }
    // Soal kategori memakai kalimat perintah yang sama ("Tentukan apakah ..."), jadi tidak diperiksa.
    if (stems.has(q.stem) && !q.group && q.type !== 'category') warn(where, `stem sama dengan ${stems.get(q.stem)}`);
    stems.set(q.stem, q.id);

    const opts = q.options ?? [];
    const ids = opts.map((o) => o.id);
    if (new Set(ids).size !== ids.length) err(where, 'id opsi ganda');
    if (new Set(opts.map((o) => o.text)).size !== opts.length) err(where, 'teks opsi ganda');
    if (opts.some((o) => !o.text || !o.text.trim())) err(where, 'ada opsi kosong');

    if (q.type === 'single') {
      if (opts.length < 3 || opts.length > 5) err(where, 'single harus punya 3-5 opsi');
      if (!Array.isArray(q.answer) || q.answer.length !== 1) err(where, 'single harus punya tepat 1 kunci');
      else if (!ids.includes(q.answer[0])) err(where, 'kunci tidak ada di opsi');
    } else if (q.type === 'multi') {
      if (opts.length < 3 || opts.length > 5) err(where, 'multi harus punya 3-5 opsi');
      if (!Array.isArray(q.answer) || q.answer.length < 2) err(where, 'multi harus punya >= 2 kunci');
      else {
        if (q.answer.some((a) => !ids.includes(a))) err(where, 'kunci tidak ada di opsi');
        if (q.answer.length === opts.length) err(where, 'semua opsi benar (tidak ada pengecoh)');
        if (new Set(q.answer).size !== q.answer.length) err(where, 'kunci ganda');
      }
    } else if (q.type === 'category') {
      if (opts.length < 2 || opts.length > 6) err(where, 'category harus punya 2-6 pernyataan');
      const a = q.answer;
      if (!a || Array.isArray(a) || typeof a !== 'object') err(where, 'kunci category harus objek id->boolean');
      else {
        const keys = Object.keys(a);
        if (keys.length !== ids.length || keys.some((k) => !ids.includes(k))) err(where, 'kunci category tidak cocok dengan pernyataan');
        if (Object.values(a).some((v) => typeof v !== 'boolean')) err(where, 'nilai kunci category harus boolean');
        const vals = Object.values(a);
        if (vals.every(Boolean) || vals.every((v) => !v)) warn(where, 'semua pernyataan berkunci sama');
      }
    }
    if (q.status !== 'draft') {
      // soal yang sudah ditelaah/terbit harus lengkap
      if (!q.competency) err(where, 'soal reviewed/published wajib punya kompetensi');
    }
  }

  for (const g of groups) if (!usedGroups.has(g)) warn(file, `grup tidak dipakai: ${g}`);
  for (const [c, n] of Object.entries(perChapter)) if (n < 3) warn(file, `bab ${c} hanya ${n} soal`);

  const diffCount = { easy: 0, medium: 0, hard: 0 };
  for (const q of data.questions ?? []) if (diffCount[q.difficulty] !== undefined) diffCount[q.difficulty]++;
  rows.push({ file, subject: data.subject, grade: data.grade, n: (data.questions ?? []).length, chapters: chapters.size, ...diffCount });
}

for (const [g, subs] of Object.entries(REQUIRED_PER_GRADE)) {
  for (const s of subs) if (!coverage.has(`${g}:${s}`)) errors.push(`Cakupan kurang: kelas ${g} ${s}`);
}

console.log('Berkas              Soal  Bab  Mudah  Sedang  Sulit');
for (const r of rows) {
  console.log(`${r.file.padEnd(19)} ${String(r.n).padStart(4)}  ${String(r.chapters).padStart(3)}  ${String(r.easy).padStart(5)}  ${String(r.medium).padStart(6)}  ${String(r.hard).padStart(5)}`);
}
console.log(`Total ${rows.reduce((s, r) => s + r.n, 0)} soal dalam ${rows.length} berkas.`);
if (warnings.length) console.log(`\nPeringatan (${warnings.length}):\n- ${warnings.join('\n- ')}`);
if (errors.length) {
  console.error(`\nGALAT (${errors.length}):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log('\nValidasi konten: OK');
