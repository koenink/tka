// Operasi pada bank soal di memori (files = { key: data }). Fungsi mengubah `files` langsung; UI memanggil lalu menyimpan.
import { emptyFile, fileKey, slugify, nextQuestionId } from './schema.js';

export function getOrCreateFile(files, subject, grade) {
  const key = fileKey(subject, grade);
  if (!files[key]) files[key] = emptyFile(subject, grade);
  return files[key];
}

export function allQuestions(files) {
  const out = [];
  for (const [key, f] of Object.entries(files)) for (const q of f.questions) out.push({ key, f, q });
  return out;
}

export function findQuestion(files, id) {
  for (const [key, f] of Object.entries(files)) {
    const i = f.questions.findIndex((q) => q.id === id);
    if (i >= 0) return { key, f, q: f.questions[i], index: i };
  }
  return null;
}

/** Bab/kompetensi baru dari judul; mengembalikan id (memakai yang sudah ada bila judul sama). */
export function ensureEntity(f, list, title) {
  const arr = f[list];
  const t = title.trim();
  const hit = arr.find((x) => x.title.trim().toLowerCase() === t.toLowerCase());
  if (hit) return hit.id;
  const base = `${f.subject.toLowerCase()}${f.grade}-${slugify(t)}`;
  let id = base;
  let n = 2;
  while (arr.some((x) => x.id === id)) id = `${base}-${n++}`;
  arr.push({ id, title: t });
  return id;
}

export function ensureGroup(f, stimulus) {
  let n = 1;
  while (f.groups.some((g) => g.id === `${f.subject}${f.grade}-G${n}`)) n++;
  const id = `${f.subject}${f.grade}-G${n}`;
  f.groups.push({ id, stimulus });
  return id;
}

/** Menyimpan soal (baru atau ganti berdasarkan id). Mengembalikan id. */
export function saveQuestion(files, key, q) {
  const f = files[key];
  const out = { ...q };
  if (!out.id) out.id = nextQuestionId(files, f.subject, f.grade);
  const i = f.questions.findIndex((x) => x.id === out.id);
  const ordered = {
    id: out.id, chapter: out.chapter, competency: out.competency, difficulty: out.difficulty, type: out.type,
    group: out.group || null, stem: out.stem, options: out.options, answer: out.answer, explanation: out.explanation, status: out.status,
  };
  if (i >= 0) f.questions[i] = ordered; else f.questions.push(ordered);
  return out.id;
}

export function deleteQuestions(files, ids) {
  const set = new Set(ids);
  let n = 0;
  for (const f of Object.values(files)) {
    const before = f.questions.length;
    f.questions = f.questions.filter((q) => !set.has(q.id));
    n += before - f.questions.length;
    // grup yang tidak dipakai lagi dibuang agar bank tetap bersih
    const used = new Set(f.questions.map((q) => q.group).filter(Boolean));
    f.groups = f.groups.filter((g) => used.has(g.id));
  }
  return n;
}

export function setStatus(files, ids, status) {
  const set = new Set(ids);
  let n = 0;
  for (const f of Object.values(files)) for (const q of f.questions) if (set.has(q.id) && q.status !== status) { q.status = status; n++; }
  return n;
}

export function usageCount(f, list, id) {
  const field = list === 'chapters' ? 'chapter' : 'competency';
  return f.questions.filter((q) => q[field] === id).length;
}

export function renameEntity(f, list, id, title) {
  const it = f[list].find((x) => x.id === id);
  if (it && title.trim()) it.title = title.trim();
}

/** Hapus bab/kompetensi hanya bila tidak dipakai. Mengembalikan true bila terhapus. */
export function removeEntity(f, list, id) {
  if (usageCount(f, list, id) > 0) return false;
  f[list] = f[list].filter((x) => x.id !== id);
  return true;
}

export function filterQuestions(files, { grade, subject, chapter, status, type, q }) {
  const needle = (q ?? '').trim().toLowerCase();
  return allQuestions(files).filter(({ f, q: x }) => {
    if (grade && String(f.grade) !== String(grade)) return false;
    if (subject && f.subject !== subject) return false;
    if (chapter && x.chapter !== chapter) return false;
    if (status && x.status !== status) return false;
    if (type && x.type !== type) return false;
    if (needle && !(`${x.id} ${x.stem} ${x.options.map((o) => o.text).join(' ')}`.toLowerCase().includes(needle))) return false;
    return true;
  });
}
