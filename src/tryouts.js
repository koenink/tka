// Paket tryout resmi: validasi dan penyaringan untuk publikasi. Aturan sama dengan src/logic/tryout.ts di aplikasi.
import { SUBJECTS, GRADES, STATUSES } from './schema.js';

export const LIMITS = { minQuestions: 5, maxQuestions: 60, minMinutes: 5, maxMinutes: 180 };
export const PKG_STATUSES = { draft: 'Draf', published: 'Terbit' };
const ID_RE = /^[a-z0-9][a-z0-9-]{1,60}$/;

export const emptyTryouts = () => ({ schema: 1, packages: [] });

/** Indeks soal lintas berkas: id -> { q, f }. */
export function questionIndex(files) {
  const idx = new Map();
  for (const f of Object.values(files)) for (const q of f.questions) idx.set(q.id, { q, f });
  return idx;
}

/**
 * Memeriksa berkas paket terhadap bank. Mengembalikan { errors, warnings } dengan { id, msg }.
 * Galat menghalangi kirim; peringatan tidak (mis. soal masih draf di paket berstatus terbit).
 */
export function validateTryouts(data, files) {
  const errors = [];
  const warnings = [];
  const E = (id, msg) => errors.push({ id, msg });
  if (!data || data.schema !== 1 || !Array.isArray(data.packages)) { E(null, 'berkas paket tidak valid (schema 1 dan packages harus larik)'); return { errors, warnings }; }
  const idx = questionIndex(files);
  const seen = new Set();
  for (const p of data.packages) {
    const id = p?.id ?? '?';
    if (!p || typeof p !== 'object') { E('?', 'paket bukan objek'); continue; }
    if (!ID_RE.test(String(p.id))) E(id, 'id harus huruf kecil, angka, dan tanda hubung');
    if (seen.has(p.id)) E(id, 'id paket ganda');
    seen.add(p.id);
    if (!String(p.title ?? '').trim()) E(id, 'judul kosong');
    if (!(p.subject in SUBJECTS)) E(id, `mapel tidak dikenal: ${p.subject}`);
    if (!GRADES.includes(p.grade)) E(id, `kelas tidak dikenal: ${p.grade}`);
    if (!Number.isInteger(p.durationMin) || p.durationMin < LIMITS.minMinutes || p.durationMin > LIMITS.maxMinutes) E(id, `durasi harus ${LIMITS.minMinutes}-${LIMITS.maxMinutes} menit`);
    if (!(p.status in PKG_STATUSES)) E(id, `status tidak valid: ${p.status}`);
    const ids = Array.isArray(p.questionIds) ? p.questionIds : [];
    if (ids.length < LIMITS.minQuestions || ids.length > LIMITS.maxQuestions) E(id, `jumlah soal harus ${LIMITS.minQuestions}-${LIMITS.maxQuestions}`);
    if (new Set(ids).size !== ids.length) E(id, 'ada soal yang muncul dua kali');
    for (const qid of ids) {
      const hit = idx.get(qid);
      if (!hit) { E(id, `soal tidak ada di bank: ${qid}`); continue; }
      if (hit.f.subject !== p.subject || hit.f.grade !== p.grade) E(id, `soal ${qid} bukan ${p.subject} kelas ${p.grade}`);
      if (hit.q.status === 'draft' && p.status === 'published') warnings.push({ id, msg: `soal ${qid} masih draf` });
    }
  }
  return { errors, warnings };
}

/**
 * Paket yang dikirim ke situs publik: berstatus terbit DAN semua soalnya sudah ditelaah/terbit.
 * Paket lain disertakan dalam daftar `excluded` agar tampak di log build.
 */
export function publicTryouts(data, files) {
  const idx = questionIndex(files);
  const packages = [];
  const excluded = [];
  for (const p of data.packages) {
    if (p.status !== 'published') continue;
    const drafts = p.questionIds.filter((id) => idx.get(id)?.q.status === 'draft');
    if (drafts.length) { excluded.push(`${p.id} (${drafts.length} soal masih draf)`); continue; }
    packages.push({ id: p.id, title: p.title, subject: p.subject, grade: p.grade, description: p.description ?? '', durationMin: p.durationMin, status: 'published', questionIds: p.questionIds });
  }
  return { packages, excluded };
}
