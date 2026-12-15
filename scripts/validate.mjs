// Validator CLI: node scripts/validate.mjs [direktori] (default content/questions)
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAll, coverageGaps, summarize } from '../src/schema.js';
import { validateTryouts } from '../src/tryouts.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = process.argv[2] ?? join(root, 'content', 'questions');
const files = {};
const parseErrors = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  try { files[basename(f, '.json')] = JSON.parse(readFileSync(join(dir, f), 'utf8')); }
  catch (e) { parseErrors.push(`${f}: JSON tidak valid (${e.message})`); }
}
const r = validateAll(files);
let tryouts = { schema: 1, packages: [] };
try { tryouts = JSON.parse(readFileSync(join(root, 'content', 'tryouts.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') parseErrors.push(`tryouts.json: ${e.message}`); }
const tv = validateTryouts(tryouts, files);
r.errors.push(...tv.errors.map((e) => ({ file: 'tryouts.json', id: e.id, msg: e.msg })));
r.warnings.push(...tv.warnings.map((e) => ({ file: 'tryouts.json', id: e.id, msg: e.msg })));
console.log('Berkas        Soal  Draft  Ditelaah  Terbit');
for (const s of summarize(files)) console.log(`${(s.key + '.json').padEnd(13)} ${String(s.total).padStart(4)}  ${String(s.draft).padStart(5)}  ${String(s.reviewed).padStart(8)}  ${String(s.published).padStart(6)}`);
console.log(`Total ${r.total} soal dalam ${Object.keys(files).length} berkas.`);
if (r.warnings.length) console.log(`\nPeringatan (${r.warnings.length}):\n- ${r.warnings.map((w) => `${w.file} [${w.id ?? '-'}] ${w.msg}`).join('\n- ')}`);
const gaps = coverageGaps(files).map((g) => `Cakupan kurang: ${g}`);
const errors = [...parseErrors, ...gaps, ...r.errors.map((e) => `${e.file} [${e.id ?? '-'}] ${e.msg}`)];
if (errors.length) { console.error(`\nGALAT (${errors.length}):\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log('\nValidasi konten: OK');
