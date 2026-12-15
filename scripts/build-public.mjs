// Membangun folder dist/ untuk GitHub Pages:
//   dist/                 dashboard admin (statis)
//   dist/data/manifest.json   daftar berkas + versi (hash isi) untuk aplikasi
//   dist/data/<mapel>-<kelas>.json   HANYA soal berstatus reviewed/published (tanpa draf)
// Aplikasi siswa mengambil data/manifest.json dulu, lalu hanya berkas yang berubah.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { publicView, validateAll, serialize } from '../src/schema.js';
import { validateTryouts, publicTryouts, emptyTryouts } from '../src/tryouts.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'content', 'questions');
const out = join(root, 'dist');
const exclusive = (f) => f.endsWith('.json');

const files = {};
for (const f of readdirSync(src).filter(exclusive).sort()) files[f.replace(/\.json$/, '')] = JSON.parse(readFileSync(join(src, f), 'utf8'));
const v = validateAll(files);
let tryouts = emptyTryouts();
try { tryouts = JSON.parse(readFileSync(join(root, 'content', 'tryouts.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const tv = validateTryouts(tryouts, files);
const errs = [...v.errors.map((e) => `${e.file} [${e.id ?? '-'}] ${e.msg}`), ...tv.errors.map((e) => `tryouts.json [${e.id ?? '-'}] ${e.msg}`)];
if (errs.length) {
  console.error(`Validasi gagal, situs tidak dibangun:\n- ${errs.join('\n- ')}`);
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'data'), { recursive: true });
cpSync(join(root, 'index.html'), join(out, 'index.html'));
cpSync(join(root, 'css'), join(out, 'css'), { recursive: true });
cpSync(join(root, 'src'), join(out, 'src'), { recursive: true });

const manifest = { schema: 1, generatedAt: new Date().toISOString(), files: [] };
for (const [key, data] of Object.entries(files)) {
  const pub = publicView(data);
  const text = serialize({ schema: 1, subject: pub.subject, grade: pub.grade, chapters: pub.chapters, competencies: pub.competencies, groups: pub.groups, questions: pub.questions });
  const name = `${key}.json`;
  writeFileSync(join(out, 'data', name), text);
  manifest.files.push({
    name, subject: data.subject, grade: data.grade, questions: pub.questions.length,
    hash: createHash('sha256').update(text).digest('hex').slice(0, 16),
  });
}
const pub = publicTryouts(tryouts, files);
const tText = serialize({ schema: 1, packages: pub.packages });
writeFileSync(join(out, 'data', 'tryouts.json'), tText);
manifest.tryouts = { name: 'tryouts.json', packages: pub.packages.length, hash: createHash('sha256').update(tText).digest('hex').slice(0, 16) };
writeFileSync(join(out, 'data', 'manifest.json'), serialize(manifest));
if (pub.excluded.length) console.log(`Paket tidak terbit (belum siap): ${pub.excluded.join('; ')}`);
writeFileSync(join(out, '.nojekyll'), '');
console.log(`dist/ dibangun: ${manifest.files.length} berkas publik, ${manifest.files.reduce((s, f) => s + f.questions, 0)} soal tampil, ${pub.packages.length} paket tryout.`);
