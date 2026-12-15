// Uji ujung-ke-ujung di Chromium headless. GitHub API ditiru lewat page.route.
// Jalankan: node tests/e2e.mjs   (menyalakan server statis sendiri)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8091;
const server = spawn(process.execPath, [join(root, 'scripts/serve.mjs'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 400));

// Keadaan repo tiruan
const repo = { head: 'h1', commits: { h1: { tree: 'T1', files: {}, tryouts: readFileSync(join(root, 'content/tryouts.json'), 'utf8') } }, pending: {}, n: 1, commitsMade: [] };
for (const f of readdirSync(join(root, 'content/questions'))) repo.commits.h1.files[f] = readFileSync(join(root, 'content/questions', f), 'utf8');

const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
async function gh(route, req) {
  const u = new URL(req.url());
  const p = u.pathname;
  const m = req.method();
  if (m === 'GET' && p === '/repos/toolthok/malasbelajar-content') return json(route, 200, { full_name: 'toolthok/malasbelajar-content', private: true, permissions: { push: true }, default_branch: 'main' });
  if (m === 'GET' && p === '/repos/toolthok/malasbelajar-content/git/ref/heads/main') return json(route, 200, { object: { sha: repo.head } });
  let x;
  if (m === 'GET' && (x = p.match(/\/git\/commits\/(\w+)$/))) return json(route, 200, { tree: { sha: repo.commits[x[1]].tree } });
  if (m === 'GET' && p.endsWith('/contents/content/questions')) {
    return json(route, 200, Object.keys(repo.commits[repo.head].files).map((n) => ({ type: 'file', name: n })));
  }
  if (m === 'GET' && p.endsWith('/contents/content/tryouts.json')) {
    const t = repo.commits[repo.head].tryouts;
    return t == null ? json(route, 404, { message: 'Not Found' }) : route.fulfill({ status: 200, contentType: 'text/plain', body: t });
  }
  if (m === 'GET' && (x = p.match(/\/contents\/content\/questions\/([\w.-]+)$/))) {
    return route.fulfill({ status: 200, contentType: 'text/plain', body: repo.commits[repo.head].files[x[1]] });
  }
  if (m === 'POST' && p.endsWith('/git/trees')) {
    const b = req.postDataJSON(); repo.n++; const id = `T${repo.n}`; repo.pending[id] = b; return json(route, 201, { sha: id });
  }
  if (m === 'POST' && p.endsWith('/git/commits')) {
    const b = req.postDataJSON(); const parent = repo.commits[b.parents[0]]; const files = { ...parent.files }; let tryouts = parent.tryouts;
    for (const e of repo.pending[b.tree].tree) {
      if (e.path === 'content/tryouts.json') { tryouts = e.content; continue; }
      const n = e.path.replace('content/questions/', ''); if (e.sha === null) delete files[n]; else files[n] = e.content;
    }
    repo.n++; const id = `c${repo.n}`; repo.commits[id] = { tree: b.tree, files, tryouts }; repo.commitsMade.push({ id, message: b.message, paths: repo.pending[b.tree].tree.map((t) => t.path) });
    return json(route, 201, { sha: id });
  }
  if (m === 'PATCH' && p.endsWith('/git/refs/heads/main')) { repo.head = req.postDataJSON().sha; return json(route, 200, {}); }
  return json(route, 404, { message: 'Not Found' });
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
page.setDefaultTimeout(6000);
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERR', e.stack?.split('\n').slice(0,4).join(' | ')); });
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.route('https://api.github.com/**', (route) => gh(route, route.request()));
await page.goto(`http://localhost:${PORT}/index.html`);

const failures = [];
const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, '\n', e.message); failures.push(name); } };

await step('muat halaman tanpa galat', async () => {
  await page.waitForSelector('nav.tabs');
  await page.fill('input[name=owner]', 'toolthok');
  await page.fill('input[name=repo]', 'malasbelajar-content');
  await page.fill('input[name=token]', 'github_pat_TEST');
});
await step('hubungkan dan muat 7 berkas', async () => {
  await page.click('button[type=submit]:has-text("Hubungkan")');
  await page.waitForSelector('text=131 soal total', { timeout: 5000 }).catch(() => {});
  await page.waitForSelector('.tile b');
  const txt = await page.textContent('.msg.ok, .msg.warn');
  assert.match(txt, /7 berkas dimuat/);
  assert.equal(await page.locator('.tile b').first().textContent(), '131');
});
await step('tabel bank menampilkan soal dan filter berjalan', async () => {
  await page.click('nav.tabs button[data-tab=bank]');
  assert.ok((await page.locator('tbody tr').count()) === 25);
  await page.selectOption('select[data-f=subject]', 'BING');
  assert.equal(await page.locator('tbody tr').count(), 14);
  await page.selectOption('select[data-f=subject]', '');
});
await step('ubah soal lewat editor, simpan, muncul di kirim', async () => {
  await page.fill('input[type=search][data-f=q]', 'MAT6-001');
  await page.click('tbody tr:first-child');
  await page.waitForSelector('#ed-bg .modal');
  await page.fill('#ed-bg textarea[name=stem]', 'Soal MAT6-001 yang sudah direvisi?');
  await page.click('[data-act=ed-save]');
  await page.waitForSelector('#ed-bg', { state: 'detached' }).catch(() => {});
  await page.waitForSelector('nav.tabs button[data-tab=publish]:not([disabled])');
  const tabText = await page.textContent('nav.tabs');
  assert.match(tabText, /Kirim \(1\)/);
});
await step('soal baru manual dengan validasi (galat ditampilkan, lalu simpan)', async () => {
  await page.click('nav.tabs button[data-tab=bank]');
  await page.fill('input[type=search][data-f=q]', '');
  await page.dispatchEvent('input[type=search][data-f=q]', 'input');
  await page.click('[data-act=new]');
  await page.waitForSelector('#ed-bg .modal');
  // Tanpa stem dan kunci: harus gagal
  await page.click('[data-act=ed-save]');
  const errTxt = await page.textContent('#ed-msg');
  assert.match(errTxt, /Belum bisa disimpan/);
  // Isi lengkap
  await page.selectOption('#ed-bg select[name=subject]', 'MAT').catch(() => {});
  await page.fill('#ed-bg textarea[name=stem]', 'Berapakah 7 + 5?');
  const inputs = await page.locator('#ed-bg [data-opt]').all();
  for (const [i, v] of ['11', '12', '13'].entries()) await inputs[i].fill(v);
  await page.locator('#ed-bg input[type=radio][data-ans="1"]').check();
  await page.fill('#ed-bg textarea[name=explanation]', '7 + 5 = 12.');
  await page.click('[data-act=ed-save]');
  await page.waitForSelector('#ed-bg', { state: 'detached' });
  // Penghitung Kirim menghitung berkas yang berubah (mat-6 tetap satu berkas).
  await page.waitForSelector('nav.tabs button[data-tab=publish]:has-text("Kirim (1)")');
  await page.fill('input[type=search][data-f=q]', 'Berapakah 7 + 5');
  assert.equal(await page.locator('tbody tr').count(), 1);
});
await step('impor CSV: pratinjau galat per baris, lalu terapkan baris valid', async () => {
  await page.click('nav.tabs button[data-tab=impor]');
  const csv = [
    'id;mapel;kelas;bab;kompetensi;kesulitan;tipe;grup;bacaan;soal;opsi_a;opsi_b;opsi_c;opsi_d;opsi_e;opsi_f;kunci;pembahasan;status',
    ';MAT;6;Pecahan;Penjumlahan pecahan;mudah;tunggal;;;1/2 + 1/2 = ?;1;2;3;;;;B;Hasilnya 1.;draft',
    ';MAT;6;Pecahan;Penjumlahan pecahan;mudah;tunggal;;;Salah kunci?;1;2;3;;;;Z;Pembahasan.;draft',
  ].join('\n');
  await page.setInputFiles('#csv-file', { name: 'soal.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
  await page.waitForSelector('text=Pratinjau impor');
  assert.match(await page.textContent('.card:has-text("Pratinjau")'), /Baris 3: kunci "Z" tidak valid/);
  await page.click('[data-act=csv-apply]');
  await page.waitForSelector('nav.tabs button[data-tab=publish]');
  assert.match(await page.textContent('nav.tabs'), /Kirim \(\d+\)/);
});
await step('kirim: komit atomik ke repo tiruan, konflik ditolak', async () => {
  await page.click('nav.tabs button[data-tab=publish]');
  await page.fill('input[name=message]', 'Tambah soal dan revisi MAT6-001');
  await page.click('button[type=submit]:has-text("Kirim")');
  await page.waitForSelector('text=Terkirim.', { timeout: 5000 });
  assert.equal(repo.commitsMade.length, 1);
  assert.deepEqual(repo.commitsMade[0].paths, ['content/questions/mat-6.json']);
  assert.equal(repo.commitsMade[0].message, 'Tambah soal dan revisi MAT6-001');
  const saved = JSON.parse(repo.commits[repo.head].files['mat-6.json']);
  assert.ok(saved.questions.some((q) => q.stem === 'Soal MAT6-001 yang sudah direvisi?'));
  assert.ok(saved.questions.some((q) => q.stem === '1/2 + 1/2 = ?'));
});
await step('kirim tanpa perubahan dicegah (tombol nonaktif)', async () => {
  // Muat ulang: sesi (sessionStorage) masih ada, jadi aplikasi terhubung otomatis.
  await page.reload(); await page.waitForSelector('nav.tabs');
  await page.waitForSelector('nav.tabs button[data-tab=publish]:not([disabled])');
  await page.click('nav.tabs button[data-tab=publish]');
  assert.ok(await page.isDisabled('button[type=submit]:has-text("Kirim")'));
});
await step('paket tryout: buat dari picker, terbit, simpan, dan ikut dikirim', async () => {
  await page.click('nav.tabs button[data-tab=paket]');
  await page.click('[data-act=pk-new]');
  await page.waitForSelector('[data-pk=title]');
  await page.fill('[data-pk=title]', 'Tryout uji MAT 6');
  for (let i = 0; i < 5; i++) await page.locator('[data-act=pk-add]:not([disabled])').first().click();
  await page.selectOption('[data-pk=status]', 'published');
  await page.click('[data-act=pk-auto]');
  assert.equal(await page.inputValue('[data-pk=durationMin]'), '10');
  await page.click('[data-act=pk-save]');
  await page.waitForSelector('[data-pk=title]', { state: 'detached' });
  assert.match(await page.textContent('table'), /Tryout uji MAT 6/);
  await page.click('nav.tabs button[data-tab=publish]');
  await page.fill('input[name=message]', 'Tambah paket uji');
  await page.click('button[type=submit]:has-text("Kirim")');
  await page.waitForSelector('text=Terkirim.', { timeout: 5000 });
  const last = repo.commitsMade.at(-1);
  assert.ok(last.paths.includes('content/tryouts.json'), `paths: ${last.paths}`);
  const t = JSON.parse(repo.commits[repo.head].tryouts);
  assert.equal(t.packages.at(-1).questionIds.length, 5);
});
await step('konflik: cabang maju di tempat lain, komit ditolak dengan pesan', async () => {
  await page.click('nav.tabs button[data-tab=bank]');
  await page.click('tbody tr:first-child');
  await page.waitForSelector('#ed-bg .modal');
  await page.fill('#ed-bg textarea[name=stem]', 'Perubahan dari sesi ini');
  await page.click('[data-act=ed-save]');
  repo.head = 'hLAIN'; repo.commits.hLAIN = { tree: repo.commits.c2?.tree ?? 'T1', files: { ...repo.commits[repo.commitsMade[0].id].files } };
  await page.click('nav.tabs button[data-tab=publish]');
  await page.click('button[type=submit]:has-text("Kirim")');
  await page.waitForSelector('text=sudah berubah sejak dimuat');
});
await step('tidak ada galat JavaScript di konsol', async () => {
  assert.deepEqual(errors.filter((e) => !/favicon/.test(e)), []);
});
await page.screenshot({ path: join(root, 'scratchpad-admin-e2e.png'), fullPage: false }).catch(() => {});
await browser.close();
server.kill();
const failed = failures.length + errors.filter((e) => !/favicon/.test(e)).length;
console.log(failed ? `\n${failed} langkah gagal` : '\nSemua langkah E2E lulus');
process.exit(failed ? 1 : 0);
