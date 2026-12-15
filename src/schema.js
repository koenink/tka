// Skema dan validasi bank soal. Dipakai bersama oleh dashboard (browser), CLI, dan tes.
// Aturan sengaja sama dengan scripts/validate-content.mjs di repo aplikasi.

export const GRADES = [6, 9, 12];
export const SUBJECTS = { MAT: 'Matematika', BIN: 'Bahasa Indonesia', BING: 'Bahasa Inggris' };
export const TYPES = { single: 'Pilihan ganda', multi: 'Multi-jawaban', category: 'Kategori (Benar/Salah)' };
export const DIFFS = { easy: 'Mudah', medium: 'Sedang', hard: 'Sulit' };
export const STATUSES = { draft: 'Draft', reviewed: 'Ditelaah', published: 'Terbit' };
export const REQUIRED_PER_GRADE = { 6: ['MAT', 'BIN'], 9: ['MAT', 'BIN'], 12: ['MAT', 'BIN', 'BING'] };

export const fileKey = (subject, grade) => `${String(subject).toLowerCase()}-${grade}`;
export const fileName = (key) => `${key}.json`;

export function emptyFile(subject, grade) {
  return { schema: 1, subject, grade, chapters: [], competencies: [], groups: [], questions: [] };
}

/** Serialisasi stabil: sama dengan format berkas di repo (indentasi 2 spasi + baris baru akhir). */
export function serialize(data) {
  return JSON.stringify(data, null, 2) + '\n';
}

export function slugify(text) {
  return String(text)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';
}

const OPTION_LETTERS = 'abcdef';
export function nextOptionId(type, used) {
  if (type === 'category') {
    for (let i = 1; i <= 12; i++) if (!used.includes(`s${i}`)) return `s${i}`;
  } else {
    for (const l of OPTION_LETTERS) if (!used.includes(l)) return l;
  }
  return null;
}

/** Id soal berikutnya, mis. MAT12-024, unik di seluruh bank. */
export function nextQuestionId(files, subject, grade) {
  const prefix = `${subject}${grade}-`;
  let max = 0;
  const all = new Set();
  for (const f of Object.values(files)) {
    for (const q of f.questions) {
      all.add(q.id);
      if (q.id.startsWith(prefix)) {
        const n = parseInt(q.id.slice(prefix.length), 10);
        if (Number.isFinite(n) && n > max) max = n;
      }
    }
  }
  let n = max + 1;
  while (all.has(`${prefix}${String(n).padStart(3, '0')}`)) n++;
  return `${prefix}${String(n).padStart(3, '0')}`;
}

const err = (list, id, msg) => list.push({ id, msg });

/** Memeriksa satu soal terhadap berkas induknya. Mengembalikan { errors, warnings } (daftar {id,msg}). */
export function validateQuestion(q, f) {
  const errors = [];
  const warnings = [];
  const id = q && q.id ? q.id : '?';
  if (!q || typeof q !== 'object') return { errors: [{ id, msg: 'soal bukan objek' }], warnings };
  if (!q.id || typeof q.id !== 'string' || !q.id.trim()) err(errors, id, 'id kosong');
  if (!f.chapters.some((c) => c.id === q.chapter)) err(errors, id, `bab tidak ada: ${q.chapter}`);
  if (!f.competencies.some((c) => c.id === q.competency)) err(errors, id, `kompetensi tidak ada: ${q.competency}`);
  if (!(q.difficulty in DIFFS)) err(errors, id, `tingkat kesulitan tidak valid: ${q.difficulty}`);
  if (!(q.type in TYPES)) err(errors, id, `tipe tidak valid: ${q.type}`);
  if (!(q.status in STATUSES)) err(errors, id, `status tidak valid: ${q.status}`);
  if (!q.stem || !String(q.stem).trim()) err(errors, id, 'soal (stem) kosong');
  if (!q.explanation || !String(q.explanation).trim()) err(errors, id, 'pembahasan kosong');
  if (q.group) {
    if (!f.groups.some((g) => g.id === q.group)) err(errors, id, `grup tidak ada: ${q.group}`);
  }

  const opts = Array.isArray(q.options) ? q.options : [];
  const ids = opts.map((o) => o.id);
  if (new Set(ids).size !== ids.length) err(errors, id, 'id opsi ganda');
  if (new Set(opts.map((o) => o.text)).size !== opts.length) err(errors, id, 'teks opsi ganda');
  if (opts.some((o) => !o.text || !String(o.text).trim())) err(errors, id, 'ada opsi kosong');

  if (q.type === 'single') {
    if (opts.length < 3 || opts.length > 5) err(errors, id, 'pilihan ganda harus punya 3-5 opsi');
    if (!Array.isArray(q.answer) || q.answer.length !== 1) err(errors, id, 'pilihan ganda harus punya tepat 1 kunci');
    else if (!ids.includes(q.answer[0])) err(errors, id, 'kunci tidak ada di opsi');
  } else if (q.type === 'multi') {
    if (opts.length < 3 || opts.length > 5) err(errors, id, 'multi-jawaban harus punya 3-5 opsi');
    if (!Array.isArray(q.answer) || q.answer.length < 2) err(errors, id, 'multi-jawaban harus punya minimal 2 kunci');
    else {
      if (q.answer.some((a) => !ids.includes(a))) err(errors, id, 'kunci tidak ada di opsi');
      if (new Set(q.answer).size !== q.answer.length) err(errors, id, 'kunci ganda');
      if (q.answer.length === opts.length) err(errors, id, 'semua opsi benar (tidak ada pengecoh)');
    }
  } else if (q.type === 'category') {
    if (opts.length < 2 || opts.length > 6) err(errors, id, 'kategori harus punya 2-6 pernyataan');
    const a = q.answer;
    if (!a || Array.isArray(a) || typeof a !== 'object') err(errors, id, 'kunci kategori harus objek id -> true/false');
    else {
      const keys = Object.keys(a);
      if (keys.length !== ids.length || keys.some((k) => !ids.includes(k))) err(errors, id, 'kunci kategori tidak cocok dengan pernyataan');
      if (Object.values(a).some((v) => typeof v !== 'boolean')) err(errors, id, 'nilai kunci kategori harus true/false');
      const vals = Object.values(a);
      if (vals.length > 1 && (vals.every(Boolean) || vals.every((v) => !v))) warn(warnings, id, 'semua pernyataan berkunci sama');
    }
  }
  return { errors, warnings };
}
const warn = err;

/** Memeriksa satu berkas. Mengembalikan { errors, warnings } dengan field file. */
export function validateFile(data, name = '?') {
  const errors = [];
  const warnings = [];
  const E = (id, msg) => errors.push({ file: name, id, msg });
  const W = (id, msg) => warnings.push({ file: name, id, msg });
  if (!data || typeof data !== 'object') { E(null, 'berkas bukan objek JSON'); return { errors, warnings }; }
  if (data.schema !== 1) E(null, 'schema harus 1');
  if (!(data.subject in SUBJECTS)) E(null, `mapel tidak dikenal: ${data.subject}`);
  if (!GRADES.includes(data.grade)) E(null, `kelas tidak dikenal: ${data.grade}`);
  for (const k of ['chapters', 'competencies', 'groups', 'questions']) {
    if (!Array.isArray(data[k])) { E(null, `${k} harus berupa larik`); return { errors, warnings }; }
  }
  for (const [k, list] of [['bab', data.chapters], ['kompetensi', data.competencies], ['grup', data.groups]]) {
    const seen = new Set();
    for (const x of list) {
      if (!x.id) E(null, `${k} tanpa id`);
      else if (seen.has(x.id)) E(x.id, `id ${k} ganda`);
      seen.add(x.id);
      if (k !== 'grup' && (!x.title || !String(x.title).trim())) E(x.id, `judul ${k} kosong`);
      if (k === 'grup' && (!x.stimulus || !String(x.stimulus).trim())) E(x.id, 'bacaan/data grup kosong');
    }
  }
  const usedGroups = new Set();
  const perChapter = Object.fromEntries(data.chapters.map((c) => [c.id, 0]));
  const stems = new Map();
  for (const q of data.questions) {
    const r = validateQuestion(q, data);
    for (const e of r.errors) E(q?.id ?? '?', e.msg);
    for (const w of r.warnings) W(q?.id ?? '?', w.msg);
    if (!q || !q.id) continue;
    if (q.group) usedGroups.add(q.group);
    if (q.chapter in perChapter) perChapter[q.chapter]++;
    if (stems.has(q.stem) && !q.group && q.type !== 'category') W(q.id, `stem sama dengan ${stems.get(q.stem)}`);
    stems.set(q.stem, q.id);
    if (q.id && data.subject in SUBJECTS && !q.id.startsWith(`${data.subject}${data.grade}-`)) {
      W(q.id, `id tidak berawalan ${data.subject}${data.grade}-`);
    }
  }
  const ids = data.questions.map((q) => q?.id);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  for (const d of new Set(dup)) E(d, 'id ganda dalam berkas');
  for (const g of data.groups) if (!usedGroups.has(g.id)) W(g.id, 'grup tidak dipakai soal mana pun');
  for (const [c, n] of Object.entries(perChapter)) if (n < 3) W(c, `bab hanya ${n} soal`);
  return { errors, warnings };
}

/** Memeriksa seluruh bank: tiap berkas + keunikan id lintas berkas. files = { key: data }. */
export function validateAll(files) {
  const errors = [];
  const warnings = [];
  const where = new Map();
  for (const [key, data] of Object.entries(files)) {
    const r = validateFile(data, fileName(key));
    errors.push(...r.errors);
    warnings.push(...r.warnings);
    if (data && Array.isArray(data.questions)) {
      if (data.subject in SUBJECTS && GRADES.includes(data.grade) && key !== fileKey(data.subject, data.grade)) {
        errors.push({ file: fileName(key), id: null, msg: `nama berkas harus ${fileName(fileKey(data.subject, data.grade))}` });
      }
      for (const q of data.questions) {
        if (!q?.id) continue;
        if (where.has(q.id) && where.get(q.id) !== key) errors.push({ file: fileName(key), id: q.id, msg: `id sama dengan soal di ${fileName(where.get(q.id))}` });
        where.set(q.id, key);
      }
    }
  }
  const total = Object.values(files).reduce((s, f) => s + (f?.questions?.length ?? 0), 0);
  return { errors, warnings, total };
}

/** Cakupan minimal (dipakai CLI; di dashboard hanya info). */
export function coverageGaps(files) {
  const have = new Set(Object.values(files).filter((f) => f?.questions?.length).map((f) => `${f.grade}:${f.subject}`));
  const gaps = [];
  for (const [g, subs] of Object.entries(REQUIRED_PER_GRADE)) for (const s of subs) if (!have.has(`${g}:${s}`)) gaps.push(`kelas ${g} ${s}`);
  return gaps;
}

/** Ringkasan jumlah soal per berkas dan status. */
export function summarize(files) {
  const rows = [];
  for (const [key, f] of Object.entries(files)) {
    const by = { draft: 0, reviewed: 0, published: 0 };
    for (const q of f.questions) if (q.status in by) by[q.status]++;
    rows.push({ key, subject: f.subject, grade: f.grade, total: f.questions.length, ...by });
  }
  rows.sort((a, b) => a.grade - b.grade || a.subject.localeCompare(b.subject));
  return rows;
}

/** Perbedaan soal antara dua kumpulan berkas (id-based). base/cur = { key: data } (objek atau null). */
export function diffFiles(base, cur) {
  const out = [];
  const keys = new Set([...Object.keys(base), ...Object.keys(cur)]);
  for (const key of [...keys].sort()) {
    const a = base[key];
    const b = cur[key];
    if (a && b && serialize(a) === serialize(b)) continue;
    const am = new Map((a?.questions ?? []).map((q) => [q.id, JSON.stringify(q)]));
    const bm = new Map((b?.questions ?? []).map((q) => [q.id, JSON.stringify(q)]));
    let added = 0, removed = 0, changed = 0;
    for (const [id, s] of bm) { if (!am.has(id)) added++; else if (am.get(id) !== s) changed++; }
    for (const id of am.keys()) if (!bm.has(id)) removed++;
    out.push({ key, kind: !a ? 'baru' : !b ? 'dihapus' : 'diubah', added, removed, changed });
  }
  return out;
}

/** Hanya soal yang boleh tampil publik (tanpa draft) + grup yang dipakai. Dipakai build situs. */
export function publicView(data, allowed = ['reviewed', 'published']) {
  const questions = data.questions.filter((q) => allowed.includes(q.status));
  const usedGroups = new Set(questions.map((q) => q.group).filter(Boolean));
  return { ...data, groups: data.groups.filter((g) => usedGroups.has(g.id)), questions };
}
