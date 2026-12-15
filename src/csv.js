// CSV: parser, templat, ekspor, dan perencanaan impor massal. Murni (tanpa DOM), tidak mengubah masukan.
import {
  SUBJECTS, GRADES, DIFFS, TYPES, STATUSES, fileKey, emptyFile, slugify, nextQuestionId, validateQuestion, validateAll,
} from './schema.js';

export const COLUMNS = [
  'id', 'mapel', 'kelas', 'bab', 'kompetensi', 'kesulitan', 'tipe', 'grup', 'bacaan', 'soal',
  'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'opsi_e', 'opsi_f', 'kunci', 'pembahasan', 'status',
];
const OPT_COLS = ['opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'opsi_e', 'opsi_f'];
const ALIASES = {
  subject: 'mapel', grade: 'kelas', chapter: 'bab', competency: 'kompetensi', difficulty: 'kesulitan', type: 'tipe',
  group: 'grup', stimulus: 'bacaan', stem: 'soal', pertanyaan: 'soal', answer: 'kunci', jawaban: 'kunci',
  explanation: 'pembahasan', option_a: 'opsi_a', option_b: 'opsi_b', option_c: 'opsi_c', option_d: 'opsi_d',
  option_e: 'opsi_e', option_f: 'opsi_f', opsi_1: 'opsi_a', opsi_2: 'opsi_b', opsi_3: 'opsi_c', opsi_4: 'opsi_d', opsi_5: 'opsi_e',
};

/** Parser CSV (RFC 4180): kutip ganda, baris baru di dalam sel, BOM, pemisah , ; atau tab terdeteksi otomatis. */
export function parseCsv(text) {
  let s = String(text).replace(/^﻿/, '');
  const firstLine = s.split(/\r?\n/, 1)[0] ?? '';
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let inQ = false;
  for (const ch of firstLine) {
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch in counts) counts[ch]++;
  }
  const delimiter = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0
    ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  const endCell = () => { row.push(cell); cell = ''; };
  const endRow = () => { endCell(); rows.push({ line: rowLine, cells: row }); row = []; rowLine = line + 1; };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else { if (ch === '\n') line++; cell += ch; }
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delimiter) endCell();
    else if (ch === '\r') { /* diabaikan */ }
    else if (ch === '\n') { endRow(); line++; rowLine = line; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { endCell(); rows.push({ line: rowLine, cells: row }); }
  const unterminated = quoted;
  return { delimiter, rows, unterminated };
}

function csvCell(v, d) {
  const t = v == null ? '' : String(v);
  return /["\r\n]/.test(t) || t.includes(d) || /^\s|\s$/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
export function toCsv(rows, delimiter = ';') {
  return '﻿' + rows.map((r) => r.map((c) => csvCell(c, delimiter)).join(delimiter)).join('\r\n') + '\r\n';
}

const LETTER_OF = (i) => 'abcdef'[i];

/** Ekspor seluruh bank (atau sebagian) ke CSV yang dapat diimpor kembali. */
export function exportCsv(files, { delimiter = ';' } = {}) {
  const rows = [COLUMNS];
  for (const f of Object.values(files)) {
    const chap = Object.fromEntries(f.chapters.map((c) => [c.id, c.title]));
    const comp = Object.fromEntries(f.competencies.map((c) => [c.id, c.title]));
    const grp = Object.fromEntries(f.groups.map((g) => [g.id, g.stimulus]));
    const seenGroups = new Set();
    for (const q of f.questions) {
      const opts = OPT_COLS.map((_, i) => q.options[i]?.text ?? '');
      let kunci;
      if (q.type === 'category') kunci = q.options.map((o) => (q.answer[o.id] ? 'B' : 'S')).join('|');
      else kunci = q.options.map((o, i) => (q.answer.includes(o.id) ? LETTER_OF(i).toUpperCase() : null)).filter(Boolean).join('|');
      const showStim = q.group && !seenGroups.has(q.group);
      if (q.group) seenGroups.add(q.group);
      rows.push([
        q.id, f.subject, f.grade, chap[q.chapter] ?? q.chapter, comp[q.competency] ?? q.competency,
        DIFFS[q.difficulty]?.toLowerCase() ?? q.difficulty, { single: 'tunggal', multi: 'multi', category: 'kategori' }[q.type],
        q.group ?? '', showStim ? grp[q.group] ?? '' : '', q.stem, ...opts, kunci, q.explanation, q.status,
      ]);
    }
  }
  return toCsv(rows, delimiter);
}

export function templateCsv(delimiter = ';') {
  const rows = [
    COLUMNS,
    ['', 'MAT', 6, 'Pecahan', 'Penjumlahan pecahan', 'mudah', 'tunggal', '', '', 'Hasil dari 1/2 + 1/4 adalah ...', '1/4', '3/4', '2/6', '1/8', '', '', 'B', '1/2 + 1/4 = 2/4 + 1/4 = 3/4.', 'draft'],
    ['', 'MAT', 6, 'Pecahan', 'Penjumlahan pecahan', 'sedang', 'multi', '', '', 'Pilih SEMUA pecahan yang bernilai sama dengan 1/2.', '2/4', '3/5', '4/8', '5/9', '', '', 'A|C', '2/4 dan 4/8 dapat disederhanakan menjadi 1/2.', 'draft'],
    ['', 'MAT', 6, 'Pecahan', 'Membandingkan pecahan', 'sedang', 'kategori', '', '', 'Tentukan Benar (B) atau Salah (S) untuk tiap pernyataan.', '1/2 lebih besar dari 1/3', '2/4 sama dengan 1/2', '3/4 lebih kecil dari 2/3', '', '', '', 'B|B|S', '1/2 > 1/3; 2/4 = 1/2; 3/4 > 2/3.', 'draft'],
    ['', 'BIN', 6, 'Membaca teks', 'Menemukan gagasan utama', 'mudah', 'tunggal', 'teks-hujan', 'Hujan turun deras sejak pagi. Sungai di dekat desa meluap dan warga mengungsi ke balai desa.', 'Apa penyebab warga mengungsi?', 'Sungai meluap', 'Balai desa dibangun', 'Pagi hari cerah', '', '', '', 'A', 'Teks menyebut sungai meluap karena hujan deras.', 'draft'],
    ['', 'BIN', 6, 'Membaca teks', 'Menemukan gagasan utama', 'sedang', 'tunggal', 'teks-hujan', '', 'Tempat warga mengungsi adalah ...', 'Sekolah', 'Balai desa', 'Masjid', '', '', '', 'B', 'Teks menyebut balai desa.', 'draft'],
  ];
  return toCsv(rows, delimiter);
}

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const normHeader = (h) => {
  const k = norm(h).replace(/[ -]+/g, '_');
  return ALIASES[k] ?? k;
};
const SUBJ_LOOKUP = {};
for (const [code, name] of Object.entries(SUBJECTS)) { SUBJ_LOOKUP[norm(code)] = code; SUBJ_LOOKUP[norm(name)] = code; }
Object.assign(SUBJ_LOOKUP, { matematika: 'MAT', 'b. indonesia': 'BIN', 'b indonesia': 'BIN', 'b. inggris': 'BING', 'b inggris': 'BING', 'bahasa indonesia': 'BIN', 'bahasa inggris': 'BING' });
const DIFF_LOOKUP = { mudah: 'easy', easy: 'easy', sedang: 'medium', medium: 'medium', sulit: 'hard', hard: 'hard', susah: 'hard' };
const TYPE_LOOKUP = {
  tunggal: 'single', single: 'single', pilgan: 'single', 'pilihan ganda': 'single',
  multi: 'multi', 'multi-jawaban': 'multi', 'multi jawaban': 'multi', majemuk: 'multi',
  kategori: 'category', category: 'category', 'benar/salah': 'category', 'benar salah': 'category',
};
const STATUS_LOOKUP = { draft: 'draft', draf: 'draft', reviewed: 'reviewed', ditelaah: 'reviewed', published: 'published', terbit: 'published', terbitkan: 'published' };
const TRUE_WORDS = new Set(['b', 'benar', 't', 'true', '1', 'ya', 'y']);
const FALSE_WORDS = new Set(['s', 'salah', 'f', 'false', '0', 'tidak']);

const clone = (x) => JSON.parse(JSON.stringify(x));

/**
 * Merencanakan impor. Tidak mengubah `files`.
 * opts.overwrite: timpa soal yang id-nya sudah ada (default: lewati dengan peringatan).
 * Hasil: { files (salinan baru), added[], updated[], skipped[], newChapters[], newCompetencies[], newGroups[], newFiles[],
 *          errors[{line,msg}], warnings[{line,msg}], rows (jumlah baris data) }
 */
export function planImport(text, files, opts = {}) {
  const res = {
    files: clone(files), added: [], updated: [], skipped: [], newChapters: [], newCompetencies: [], newGroups: [], newFiles: [],
    errors: [], warnings: [], rows: 0, delimiter: ',',
  };
  const parsed = parseCsv(text);
  res.delimiter = parsed.delimiter;
  if (parsed.unterminated) res.errors.push({ line: 0, msg: 'Tanda kutip ganda tidak ditutup; periksa sel yang berisi tanda kutip.' });
  if (!parsed.rows.length) { res.errors.push({ line: 0, msg: 'CSV kosong.' }); return res; }
  const header = parsed.rows[0].cells.map(normHeader);
  const idx = Object.fromEntries(header.map((h, i) => [h, i]));
  const missing = ['mapel', 'kelas', 'bab', 'kompetensi', 'kesulitan', 'tipe', 'soal', 'kunci', 'pembahasan'].filter((c) => !(c in idx));
  if (missing.length) {
    res.errors.push({ line: 1, msg: `Kolom wajib tidak ditemukan: ${missing.join(', ')}. Unduh templat untuk melihat format.` });
    return res;
  }
  const unknown = header.filter((h) => h && !COLUMNS.includes(h));
  if (unknown.length) res.warnings.push({ line: 1, msg: `Kolom tidak dikenal diabaikan: ${unknown.join(', ')}` });

  const get = (cells, col) => (col in idx ? String(cells[idx[col]] ?? '').trim() : '');
  const groupLabels = new Map(); // `${key}|${label}` -> id grup
  const importedIds = new Set();

  for (const { line, cells } of parsed.rows.slice(1)) {
    if (cells.every((c) => !String(c).trim())) continue;
    res.rows++;
    const errs = [];
    const E = (m) => errs.push(m);

    const subject = SUBJ_LOOKUP[norm(get(cells, 'mapel'))];
    const gradeNum = parseInt(get(cells, 'kelas').replace(/[^0-9]/g, ''), 10);
    if (!subject) E(`mapel tidak dikenal: "${get(cells, 'mapel')}" (gunakan MAT, BIN, atau BING)`);
    if (!GRADES.includes(gradeNum)) E(`kelas harus 6, 9, atau 12 (terbaca "${get(cells, 'kelas')}")`);
    const difficulty = DIFF_LOOKUP[norm(get(cells, 'kesulitan'))];
    if (!difficulty) E(`kesulitan tidak dikenal: "${get(cells, 'kesulitan')}" (mudah/sedang/sulit)`);
    const type = TYPE_LOOKUP[norm(get(cells, 'tipe'))];
    if (!type) E(`tipe tidak dikenal: "${get(cells, 'tipe')}" (tunggal/multi/kategori)`);
    const statusRaw = get(cells, 'status');
    const status = statusRaw ? STATUS_LOOKUP[norm(statusRaw)] : 'draft';
    if (!status) E(`status tidak dikenal: "${statusRaw}" (draft/ditelaah/terbit)`);
    const chapterTitle = get(cells, 'bab');
    const compTitle = get(cells, 'kompetensi');
    if (!chapterTitle) E('bab kosong');
    if (!compTitle) E('kompetensi kosong');
    if (errs.length && (!subject || !GRADES.includes(gradeNum))) { errs.forEach((m) => res.errors.push({ line, msg: m })); continue; }

    const key = fileKey(subject, gradeNum);
    // Bekerja pada salinan berkas; bila baris gagal, perubahan berkas untuk baris ini dibatalkan.
    const before = res.files[key] ? clone(res.files[key]) : null;
    const isNewFile = !before;
    const f = res.files[key] ?? (res.files[key] = emptyFile(subject, gradeNum));
    const rollback = () => { if (before) res.files[key] = before; else delete res.files[key]; };
    const created = { chapters: [], competencies: [], groups: [] };
    let newLabelKey = null;

    // Bab dan kompetensi: cocokkan id atau judul (tanpa membedakan huruf).
    const findBy = (list, v) => list.find((x) => x.id === v) ?? list.find((x) => norm(x.title) === norm(v));
    const ensure = (list, title, prefix, bucket) => {
      let it = findBy(list, title);
      if (!it) {
        let id = `${subject.toLowerCase()}${gradeNum}-${slugify(title)}`;
        let n = 2;
        while (list.some((x) => x.id === id)) id = `${subject.toLowerCase()}${gradeNum}-${slugify(title)}-${n++}`;
        it = { id, title };
        list.push(it);
        bucket.push(`${key}: ${title}`);
      }
      return it.id;
    };
    let chapter = null;
    let competency = null;
    if (chapterTitle) chapter = ensure(f.chapters, chapterTitle, 'bab', created.chapters);
    if (compTitle) competency = ensure(f.competencies, compTitle, 'kompetensi', created.competencies);

    // Grup
    let group = null;
    const label = get(cells, 'grup');
    const stimulus = get(cells, 'bacaan');
    if (label) {
      const gk = `${key}|${norm(label)}`;
      const existingById = f.groups.find((g) => g.id === label);
      if (existingById) {
        group = existingById.id;
        if (stimulus && stimulus !== existingById.stimulus) res.warnings.push({ line, msg: `bacaan grup ${label} berbeda dari yang sudah ada; bacaan lama dipakai` });
      } else if (groupLabels.has(gk)) {
        group = groupLabels.get(gk);
      } else if (!stimulus) {
        E(`grup "${label}" baru tetapi kolom bacaan kosong`);
      } else {
        let n = 1;
        while (f.groups.some((g) => g.id === `${subject}${gradeNum}-G${n}`)) n++;
        group = `${subject}${gradeNum}-G${n}`;
        f.groups.push({ id: group, stimulus });
        groupLabels.set(gk, group);
        newLabelKey = gk;
        created.groups.push(`${key}: ${label}`);
      }
    } else if (stimulus) E('kolom bacaan terisi tetapi kolom grup kosong');

    // Opsi dan kunci
    const rawOpts = OPT_COLS.map((c) => get(cells, c));
    const kunci = get(cells, 'kunci');
    let options = [];
    let answer = null;
    if (type === 'category') {
      const texts = rawOpts.filter(Boolean);
      options = texts.map((t, i) => ({ id: `s${i + 1}`, text: t }));
      const toks = kunci.split(/[|,;/\s]+/).filter(Boolean).map((t) => norm(t));
      if (toks.length !== options.length) E(`kunci kategori harus ${options.length} nilai B/S dipisah "|" (terbaca ${toks.length})`);
      else {
        answer = {};
        toks.forEach((t, i) => {
          if (TRUE_WORDS.has(t)) answer[options[i].id] = true;
          else if (FALSE_WORDS.has(t)) answer[options[i].id] = false;
          else E(`nilai kunci "${t}" bukan B/S`);
        });
      }
    } else if (type) {
      options = rawOpts.map((t, i) => (t ? { id: LETTER_OF(i), text: t } : null)).filter(Boolean);
      const letters = kunci.toLowerCase().split(/[^a-f]+/).filter(Boolean);
      const bad = kunci.toLowerCase().split(/[|,;/+\s]+/).filter((t) => t && !/^[a-f]$/.test(t));
      if (bad.length) E(`kunci "${kunci}" tidak valid (gunakan huruf A-F, mis. B atau A|C)`);
      answer = [...new Set(letters)];
    }

    const idRaw = get(cells, 'id');
    let id = idRaw;
    const q = type && difficulty && status ? {
      id: id || '(baru)', chapter, competency, difficulty, type, group, stem: get(cells, 'soal'),
      options, answer: answer ?? [], explanation: get(cells, 'pembahasan'), status,
    } : null;

    let existingIn = null;
    for (const [k, ff] of Object.entries(res.files)) if (id && ff.questions.some((x) => x.id === id)) existingIn = k;
    if (id && importedIds.has(id)) E(`id ${id} muncul lebih dari sekali dalam CSV`);
    if (id && existingIn && existingIn !== key) E(`id ${id} sudah dipakai di ${existingIn}.json`);

    if (q && !errs.length) {
      if (!id) { id = nextQuestionId(res.files, subject, gradeNum); q.id = id; }
      const v = validateQuestion(q, f);
      v.errors.forEach((e) => E(e.msg));
      v.warnings.forEach((w) => res.warnings.push({ line, msg: `${id}: ${w.msg}` }));
    }
    if (errs.length) {
      rollback();
      if (newLabelKey) groupLabels.delete(newLabelKey);
      errs.forEach((m) => res.errors.push({ line, msg: m }));
      continue;
    }

    const ordered = {
      id, chapter, competency, difficulty, type, group, stem: q.stem, options, answer, explanation: q.explanation, status,
    };
    const at = f.questions.findIndex((x) => x.id === id);
    if (at >= 0) {
      if (!opts.overwrite) {
        rollback();
        res.skipped.push(id);
        res.warnings.push({ line, msg: `${id} sudah ada, dilewati (centang "timpa" untuk memperbarui)` });
        continue;
      }
      f.questions[at] = ordered;
      res.updated.push(id);
    } else {
      f.questions.push(ordered);
      res.added.push(id);
    }
    importedIds.add(id);
    res.newChapters.push(...created.chapters);
    res.newCompetencies.push(...created.competencies);
    res.newGroups.push(...created.groups);
    if (isNewFile && !res.newFiles.includes(key)) res.newFiles.push(key);
  }

  // Pemeriksaan akhir seluruh bank (mis. konflik lintas berkas) hanya untuk berkas yang tersentuh.
  const touched = new Set([...res.added, ...res.updated]);
  if (touched.size) {
    const v = validateAll(res.files);
    for (const e of v.errors) if (e.id && touched.has(e.id)) res.errors.push({ line: 0, msg: `${e.id}: ${e.msg}` });
  }
  return res;
}
