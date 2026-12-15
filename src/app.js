// Dashboard administrator bank soal. Situs statis tanpa server: membaca dan menulis berkas JSON
// di repo GitHub memakai token pengguna (disimpan hanya di browser ini).
import {
  GRADES, SUBJECTS, TYPES, DIFFS, STATUSES, REQUIRED_PER_GRADE, fileKey, emptyFile, serialize,
  validateAll, validateQuestion, publicView, summarize, diffFiles, coverageGaps, nextQuestionId,
} from './schema.js';
import { exportCsv, templateCsv, planImport } from './csv.js';
import { GitHub, ConflictError, GitHubError } from './github.js';
import * as S from './store.js';
import { validateTryouts, publicTryouts, emptyTryouts, LIMITS, PKG_STATUSES } from './tryouts.js';
import { slugify } from './schema.js';

const CONTENT_DIR = 'content/questions';
const TRYOUT_PATH = 'content/tryouts.json';
const PAGE = 25;
const SETTINGS_KEY = 'mb-admin-settings';
const $ = (sel, root = document) => root.querySelector(sel);
const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (x) => JSON.parse(JSON.stringify(x));
const KEYS = Object.keys(SUBJECTS).map((s) => s.toLowerCase());

const st = {
  conf: loadConf(),
  gh: null,
  info: null,
  remote: null, // { head, files }
  files: null,  // salinan kerja
  tab: 'bank',
  filter: { subject: '', grade: '', chapter: '', status: '', type: '', q: '' },
  page: 0,
  selected: new Set(),
  csv: null,
  tryouts: null, // paket kerja
  pkg: null,     // status editor paket
  overwrite: false,
  msgs: [],
  busy: false,
  toast: '',
};

function loadConf() {
  let c = { owner: '', repo: '', branch: 'main', remember: false };
  try { c = { ...c, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { /* abaikan */ }
  c.token = '';
  try { c.token = sessionStorage.getItem('mb-admin-token') || localStorage.getItem('mb-admin-token') || ''; } catch { /* privat */ }
  return c;
}
function saveConf() {
  const { token, ...rest } = st.conf;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(rest));
    if (token && st.conf.remember) localStorage.setItem('mb-admin-token', token); else localStorage.removeItem('mb-admin-token');
    if (token) sessionStorage.setItem('mb-admin-token', token); else sessionStorage.removeItem('mb-admin-token');
  } catch { /* penyimpanan tidak tersedia */ }
}

const msg = (kind, text, list = []) => { st.msgs = [{ kind, text, list }]; };
const notify = (t) => { st.toast = t; render(); clearTimeout(notify.t); notify.t = setTimeout(() => { st.toast = ''; render(); }, 2600); };

function dirtyKeys() {
  if (!st.remote || !st.files) return [];
  const keys = new Set([...Object.keys(st.remote.files), ...Object.keys(st.files)]);
  const out = [...keys].filter((k) => {
    const a = st.remote.files[k], b = st.files[k];
    if (!a || !b) return true;
    return serialize(a) !== serialize(b);
  });
  if (st.tryouts && serialize(st.remote.tryouts) !== serialize(st.tryouts)) out.push('tryouts');
  return out.sort();
}
const dirtyCount = () => dirtyKeys().length;

async function connect() {
  const { owner, repo, branch, token } = st.conf;
  if (!owner || !repo || !token) { msg('err', 'Isi pemilik, nama repo, dan token terlebih dahulu.'); render(); return; }
  st.busy = true; msg('ok', 'Menghubungkan…'); render();
  try {
    st.gh = new GitHub({ token, owner: owner.trim(), repo: repo.trim(), branch: branch.trim() || 'main' });
    st.info = await st.gh.info();
    const { head, files: raw } = await st.gh.loadDir(CONTENT_DIR);
    const tText = await st.gh.getText(TRYOUT_PATH, head);
    let tdata = emptyTryouts();
    if (tText) {
      try { tdata = JSON.parse(tText); } catch (e) { throw new Error(`${TRYOUT_PATH} tidak valid: ${e.message}`); }
    }
    const files = {};
    const bad = [];
    for (const [name, text] of Object.entries(raw)) {
      try { files[name.replace(/\.json$/, '')] = JSON.parse(text); } catch (e) { bad.push(`${name}: ${e.message}`); }
    }
    if (bad.length) throw new Error(`JSON tidak valid di repo: ${bad.join('; ')}`);
    st.remote = { head, files, tryouts: tdata };
    st.files = clone(files);
    st.tryouts = clone(tdata);
    saveConf();
    const w = [];
    if (!st.info.canPush) w.push('Token tidak punya izin tulis. Anda hanya bisa melihat.');
    if (!Object.keys(files).length) w.push(`Folder ${CONTENT_DIR} kosong atau belum ada. Buat soal pertama dari tab Bank soal.`);
    msg(w.length ? 'warn' : 'ok', `Terhubung ke ${st.info.fullName} (${st.info.private ? 'privat' : 'publik'}). ${Object.keys(files).length} berkas dimuat.`, w);
    st.tab = 'bank';
  } catch (e) {
    st.gh = null; st.remote = null; st.files = null;
    msg('err', e instanceof Error ? e.message : String(e));
  } finally { st.busy = false; render(); }
}

function disconnect() {
  st.gh = null; st.remote = null; st.files = null; st.tryouts = null; st.selected.clear();
  st.conf.token = ''; saveConf(); msg('ok', 'Token dihapus dari browser ini.'); render();
}

async function publish(message) {
  if (!st.gh || !st.files) return;
  const keys = dirtyKeys();
  if (!keys.length) { notify('Tidak ada perubahan untuk dikirim.'); return; }
  const v = validateAll(st.files);
  const tv = validateTryouts(st.tryouts, st.files);
  const errs = [...v.errors.map((e) => ({ id: e.id, msg: `${e.file} ${e.id ? `[${e.id}] ` : ''}${e.msg}` })), ...tv.errors.map((e) => ({ id: e.id, msg: `${TRYOUT_PATH} ${e.id ? `[${e.id}] ` : ''}${e.msg}` }))];
  if (errs.length) { msg('err', `Perbaiki ${errs.length} galat sebelum mengirim:`, errs.slice(0, 30).map((e) => e.msg)); render(); return; }
  st.busy = true; render();
  try {
    const changes = keys.map((k) => (k === 'tryouts'
      ? { path: TRYOUT_PATH, content: serialize(st.tryouts) }
      : { path: `${CONTENT_DIR}/${k}.json`, content: serialize(st.files[k]) }));
    const sha = await st.gh.commit({ message: message || `Perbarui bank soal (${keys.join(', ')})`, changes, expectedHead: st.remote.head });
    st.remote = { head: sha, files: clone(st.files), tryouts: clone(st.tryouts) };
    msg('ok', `Terkirim. Komit ${sha.slice(0, 7)} berisi ${keys.length} berkas. Situs publik diperbarui setelah workflow Pages selesai (±1–2 menit).`);
    notify('Perubahan terkirim');
  } catch (e) {
    if (e instanceof ConflictError) msg('err', 'Repo sudah berubah sejak dimuat (mungkin ada admin lain). Perubahan Anda belum dikirim. Klik "Muat ulang" di tab Pengaturan, lalu terapkan ulang perubahan.');
    else msg('err', e instanceof Error ? e.message : String(e));
  } finally { st.busy = false; render(); }
}

function download(name, text, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- tampilan ---------- */

function render() {
  const app = $('#app');
  const connected = Boolean(st.files);
  const tabs = [['bank', 'Bank soal'], ['impor', 'Impor CSV'], ['bab', 'Mapel & bab'], ['paket', 'Paket tryout'], ['publish', `Kirim${connected && dirtyCount() ? ` (${dirtyCount()})` : ''}`], ['settings', 'Pengaturan']];
  if (!connected && st.tab !== 'settings') st.tab = 'settings';
  const body = !connected && st.tab === 'settings' ? settingsView() : ({
    bank: bankView, impor: imporView, bab: babView, paket: paketView, publish: publishView, settings: settingsView,
  })[st.tab]();
  app.innerHTML = `
    <header class="top">
      <span class="brand">Admin Bank Soal · Latihan TKA</span>
      <span class="conn">${connected ? `${h(st.info.fullName)} · cabang ${h(st.conf.branch || 'main')} · ${dirtyCount() ? `<b>${dirtyCount()} berkas belum dikirim</b>` : 'tersinkron'}` : 'Belum terhubung'}</span>
    </header>
    <nav class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" aria-current="${st.tab === k}" ${!connected && k !== 'settings' ? 'disabled' : ''}>${h(l)}</button>`).join('')}</nav>
    <main>
      ${st.msgs.map(msgView).join('')}
      ${body}
    </main>
    ${st.toast ? `<div class="toast" role="status">${h(st.toast)}</div>` : ''}`;
}

function msgView(m) {
  const list = m.list ?? [];
  return `<div class="msg ${m.kind}" role="${m.kind === 'err' ? 'alert' : 'status'}">${h(m.text)}${list.length ? `<ul>${list.map((x) => `<li>${h(x)}</li>`).join('')}</ul>` : ''}</div>`;
}

function allEntries() { return S.allQuestions(st.files); }

function bankView() {
  const f = st.filter;
  const chapters = [];
  for (const [k, file] of Object.entries(st.files)) {
    if (f.subject && file.subject !== f.subject) continue;
    if (f.grade && String(file.grade) !== f.grade) continue;
    for (const c of file.chapters) chapters.push({ id: c.id, title: c.title, subject: file.subject, grade: file.grade });
  }
  const rows = S.filterQuestions(st.files, f);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  if (st.page >= pages) st.page = pages - 1;
  const slice = rows.slice(st.page * PAGE, st.page * PAGE + PAGE);
  const sel = st.selected;
  const allOnPage = slice.length && slice.every(({ q }) => sel.has(q.id));
  const sum = summarize(st.files);
  const totalQ = sum.reduce((s, r) => s + r.total, 0);
  return `
    <div class="card">
      <div class="grid tiles">
        <div class="tile"><b>${totalQ}</b><span>soal total</span></div>
        <div class="tile"><b>${sum.reduce((s, r) => s + r.draft, 0)}</b><span>draf</span></div>
        <div class="tile"><b>${sum.reduce((s, r) => s + r.reviewed, 0)}</b><span>ditelaah</span></div>
        <div class="tile"><b>${sum.reduce((s, r) => s + r.published, 0)}</b><span>terbit</span></div>
      </div>
    </div>
    <div class="card">
      <div class="filters">
        <select data-f="subject"><option value="">Semua mapel</option>${Object.entries(SUBJECTS).map(([k, v]) => `<option value="${k}" ${f.subject === k ? 'selected' : ''}>${h(v)}</option>`).join('')}</select>
        <select data-f="grade"><option value="">Semua kelas</option>${GRADES.map((g) => `<option value="${g}" ${f.grade === String(g) ? 'selected' : ''}>Kelas ${g}</option>`).join('')}</select>
        <select data-f="chapter"><option value="">Semua bab</option>${chapters.map((c) => `<option value="${h(c.id)}" ${f.chapter === c.id ? 'selected' : ''}>${h(c.title)}</option>`).join('')}</select>
        <select data-f="status"><option value="">Semua status</option>${Object.entries(STATUSES).map(([k, v]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${h(v)}</option>`).join('')}</select>
        <select data-f="type"><option value="">Semua tipe</option>${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${h(v)}</option>`).join('')}</select>
        <input type="search" data-f="q" placeholder="Cari id atau teks soal" value="${h(f.q)}">
      </div>
      <div class="row">
        <button class="primary" data-act="new">+ Soal baru</button>
        <span class="mute small">${rows.length} soal cocok · ${sel.size} dipilih</span>
        <span class="spacer"></span>
        <select id="bulk-status" ${sel.size ? '' : 'disabled'}>${Object.entries(STATUSES).map(([k, v]) => `<option value="${k}">Ubah ke ${h(v)}</option>`).join('')}</select>
        <button data-act="bulk-status" ${sel.size ? '' : 'disabled'}>Terapkan status</button>
        <button class="danger" data-act="bulk-del" ${sel.size ? '' : 'disabled'}>Hapus terpilih</button>
        <button data-act="export">Ekspor CSV</button>
      </div>
      <div class="tablewrap" style="margin-top:10px"><table>
        <thead><tr><th><input type="checkbox" data-act="toggle-page" ${allOnPage ? 'checked' : ''} aria-label="Pilih semua di halaman"></th><th>Id</th><th>Mapel/kelas</th><th>Soal</th><th>Tipe</th><th>Kesulitan</th><th>Status</th></tr></thead>
        <tbody>${slice.map(({ f: file, q }) => `
          <tr class="click" data-edit="${h(q.id)}">
            <td><input type="checkbox" data-sel="${h(q.id)}" ${sel.has(q.id) ? 'checked' : ''} aria-label="Pilih ${h(q.id)}"></td>
            <td><code>${h(q.id)}</code></td>
            <td class="small">${h(file.subject)} ${file.grade}</td>
            <td class="stem">${h(q.stem)}</td>
            <td class="small">${h(TYPES[q.type])}</td>
            <td class="small">${h(DIFFS[q.difficulty])}</td>
            <td><span class="badge ${h(q.status)}">${h(STATUSES[q.status])}</span></td>
          </tr>`).join('') || '<tr><td colspan="7" class="mute">Tidak ada soal yang cocok.</td></tr>'}</tbody>
      </table></div>
      <div class="pager"><button data-act="prev" ${st.page <= 0 ? 'disabled' : ''}>‹ Sebelumnya</button><span class="small">Halaman ${st.page + 1} / ${pages}</span><button data-act="next" ${st.page >= pages - 1 ? 'disabled' : ''}>Berikutnya ›</button></div>
    </div>`;
}

function imporView() {
  const plan = st.csv;
  return `
    <div class="card">
      <h2>Impor massal (CSV)</h2>
      <p class="small mute">Unduh templat, isi di Excel atau Google Sheets, lalu simpan sebagai CSV (UTF-8). Kolom: ${h(['id', 'mapel', 'kelas', 'bab', 'kompetensi', 'kesulitan', 'tipe', 'grup', 'bacaan', 'soal', 'opsi_a…opsi_f', 'kunci', 'pembahasan', 'status'].join(', '))}. Kunci: huruf (A|C) untuk pilihan ganda dan multi; B|S|B untuk kategori. Kosongkan <b>id</b> untuk membuat id otomatis. Pemisah kolom koma atau titik koma dikenali otomatis.</p>
      <div class="row">
        <button data-act="template">Unduh templat CSV</button>
        <label class="btn">Pilih berkas CSV<input type="file" accept=".csv,text/csv" id="csv-file" hidden></label>
        <label class="small"><input type="checkbox" id="overwrite" ${st.overwrite ? 'checked' : ''}> Timpa soal dengan id yang sama</label>
      </div>
    </div>
    ${plan ? csvPlanView(plan) : ''}`;
}

function csvPlanView(p) {
  const ok = p.errors.length === 0;
  const applicable = p.added.length + p.updated.length;
  return `
    <div class="card">
      <h2>Pratinjau impor</h2>
      <div class="grid tiles">
        <div class="tile"><b>${p.rows}</b><span>baris data</span></div>
        <div class="tile"><b>${p.added.length}</b><span>soal baru</span></div>
        <div class="tile"><b>${p.updated.length}</b><span>diperbarui</span></div>
        <div class="tile"><b>${p.skipped.length}</b><span>dilewati (id ada)</span></div>
        <div class="tile"><b>${p.errors.length}</b><span>baris galat</span></div>
      </div>
      ${p.newChapters.length || p.newCompetencies.length || p.newGroups.length || p.newFiles.length ? `<p class="small mute">Dibuat otomatis: ${[...p.newFiles.map((k) => `berkas ${k}.json`), ...p.newChapters.map((x) => `bab ${x}`), ...p.newCompetencies.map((x) => `kompetensi ${x}`), ...p.newGroups.map((x) => `grup ${x}`)].map(h).join(' · ')}</p>` : ''}
      ${p.errors.length ? msgView({ kind: 'err', text: `${p.errors.length} galat. Baris bermasalah TIDAK dimasukkan; baris lain tetap bisa diterapkan.`, list: p.errors.slice(0, 80).map((e) => `${e.line ? `Baris ${e.line}: ` : ''}${e.msg}`) }) : ''}
      ${p.warnings.length ? msgView({ kind: 'warn', text: `${p.warnings.length} peringatan`, list: p.warnings.slice(0, 80).map((e) => `${e.line ? `Baris ${e.line}: ` : ''}${e.msg}`) }) : ''}
      <div class="row end" style="margin-top:10px">
        <button data-act="csv-cancel">Batalkan</button>
        <button class="primary" data-act="csv-apply" ${applicable ? '' : 'disabled'}>Terapkan ${applicable} soal ke bank kerja</button>
      </div>
      <p class="small mute">Ini hanya mengubah bank kerja di browser. Kirim perubahan dari tab "Kirim" agar tersimpan di repo.</p>
    </div>`;
}

function babView() {
  return Object.entries(st.files).sort(([a], [b]) => a.localeCompare(b)).map(([key, f]) => {
    const block = (list, label) => `
      <h3 style="margin-top:12px">${label}</h3>
      <div class="tablewrap"><table><thead><tr><th>Id</th><th>Judul</th><th>Dipakai</th><th></th></tr></thead><tbody>
      ${f[list].map((x) => {
        const n = S.usageCount(f, list, x.id);
        return `<tr><td><code class="small">${h(x.id)}</code></td><td>${h(x.title)}</td><td>${n}</td><td class="row end">
          <button data-act="rename" data-key="${h(key)}" data-list="${list}" data-id="${h(x.id)}">Ubah nama</button>
          <button class="danger" data-act="remove" data-key="${h(key)}" data-list="${list}" data-id="${h(x.id)}" ${n ? 'disabled title="Masih dipakai soal"' : ''}>Hapus</button></td></tr>`;
      }).join('') || '<tr><td colspan="4" class="mute">Belum ada.</td></tr>'}
      </tbody></table></div>
      <div class="row" style="margin-top:6px"><button data-act="add-entity" data-key="${h(key)}" data-list="${list}">+ Tambah</button></div>`;
    return `<div class="card"><h2>${h(SUBJECTS[f.subject])} · Kelas ${f.grade} <span class="mute small">(${h(key)}.json)</span></h2>
      ${block('chapters', 'Bab')}${block('competencies', 'Kompetensi')}
      <h3 style="margin-top:12px">Grup (bacaan bersama)</h3>
      ${f.groups.map((g) => `<div class="small" style="margin-bottom:6px"><code>${h(g.id)}</code> · ${S.usageCount({ questions: f.questions.map((q) => ({ ...q, competency: q.group })) }, 'competencies', g.id) || f.questions.filter((q) => q.group === g.id).length} soal<br><span class="mute">${h(g.stimulus.slice(0, 200))}${g.stimulus.length > 200 ? '…' : ''}</span></div>`).join('') || '<p class="mute small">Belum ada.</p>'}
    </div>`;
  }).join('') || '<div class="card mute">Belum ada berkas soal.</div>';
}

function publishView() {
  const keys = dirtyKeys();
  const v = validateAll(st.files);
  const gaps = coverageGaps(st.files);
  const pubCount = Object.values(st.files).reduce((n, f) => n + publicView(f).questions.length, 0);
  const diffs = st.remote ? diffFiles(st.remote.files, st.files) : [];
  const counts = summarize(st.files);
  return `
    <div class="card">
      <h2>Kirim ke repo</h2>
      <p class="small mute">Perubahan dikirim sebagai satu komit atomik. Hanya berkas yang berubah yang ditulis. Cabang yang sudah berubah di tempat lain akan menolak komit (tidak ada yang tertimpa).</p>
      ${diffs.length ? `<div class="tablewrap"><table><thead><tr><th>Berkas</th><th>Perubahan</th><th>Baru</th><th>Dihapus</th><th>Diubah</th></tr></thead><tbody>${diffs.map((d) => `<tr><td><code>${h(d.key)}.json</code></td><td>${h(d.kind)}</td><td>${d.added}</td><td>${d.removed}</td><td>${d.changed}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mute">Tidak ada perubahan.</p>'}
      ${v.errors.length ? msgView({ kind: 'err', text: `${v.errors.length} galat validasi, perbaiki sebelum mengirim.`, list: v.errors.slice(0, 40).map((e) => `${e.file} ${e.id ? `[${e.id}] ` : ''}${e.msg}`) }) : msgView({ kind: 'ok', text: `Validasi lolos (${v.total} soal).` })}
      ${v.warnings.length ? msgView({ kind: 'warn', text: `${v.warnings.length} peringatan (tidak menghalangi)`, list: v.warnings.slice(0, 30).map((e) => `${e.file} [${e.id ?? '-'}] ${e.msg}`) }) : ''}
      ${gaps.length ? msgView({ kind: 'warn', text: 'Cakupan minimal belum terpenuhi (tidak menghalangi):', list: gaps }) : ''}
      <p class="small">Situs publik hanya memuat soal berstatus <b>ditelaah</b> atau <b>terbit</b>: ${pubCount} dari ${counts.reduce((s, r) => s + r.total, 0)} soal.</p>
      <form id="publish-form" class="row">
        <input type="text" name="message" placeholder="Pesan komit, mis. Tambah 5 soal Matematika kelas 6" style="flex:1;min-width:220px" maxlength="120">
        <button class="primary" type="submit" ${keys.length && !v.errors.length && !st.busy ? '' : 'disabled'}>${st.busy ? 'Mengirim…' : `Kirim ${keys.length} berkas`}</button>
      </form>
      <div class="row" style="margin-top:10px"><button data-act="reload" ${st.busy ? 'disabled' : ''}>Muat ulang dari repo</button><button data-act="export-all">Ekspor semua sebagai CSV</button></div>
    </div>`;
}

function settingsView() {
  const c = st.conf;
  return `
    <div class="card">
      <h2>Koneksi GitHub</h2>
      <p class="small mute">Gunakan <b>fine-grained personal access token</b> yang hanya mencakup repo konten, dengan izin <b>Contents: Read and write</b>. Token disimpan di browser ini saja; kosongkan "ingat" di komputer bersama.</p>
      <form id="conn-form">
        <label class="f"><span>Pemilik (user/organisasi)</span><input type="text" name="owner" value="${h(c.owner)}" required></label>
        <label class="f"><span>Nama repo konten</span><input type="text" name="repo" value="${h(c.repo)}" required></label>
        <label class="f"><span>Cabang</span><input type="text" name="branch" value="${h(c.branch || 'main')}"></label>
        <label class="f"><span>Token</span><input type="password" name="token" value="${h(c.token)}" autocomplete="off" required></label>
        <label class="small"><input type="checkbox" name="remember" ${c.remember ? 'checked' : ''}> Ingat token di browser ini (jangan di komputer bersama)</label>
        <div class="row end" style="margin-top:12px">
          ${st.files ? '<button type="button" data-act="disconnect">Lupakan token</button>' : ''}
          <button class="primary" type="submit" ${st.busy ? 'disabled' : ''}>${st.busy ? 'Menghubungkan…' : 'Hubungkan'}</button>
        </div>
      </form>
    </div>`;
}

/* ---------- editor soal ---------- */

const optId = (type, i) => (type === 'category' ? `s${i + 1}` : 'abcdef'[i]);
const limits = (type) => (type === 'category' ? [2, 6] : [3, 5]);

function openEditor(id, prefill) {
  let data;
  let key = null;
  if (id) {
    const found = S.findQuestion(st.files, id);
    if (!found) return;
    key = found.key;
    const q = found.q;
    const ans = q.type === 'category' ? q.options.map((o) => (q.answer[o.id] === true ? 'B' : q.answer[o.id] === false ? 'S' : ''))
      : q.options.map((o) => (q.answer.includes(o.id) ? 'x' : ''));
    data = {
      isNew: false, id: q.id, subject: found.f.subject, grade: found.f.grade, chapter: q.chapter, competency: q.competency,
      difficulty: q.difficulty, type: q.type, group: q.group || '', stem: q.stem, explanation: q.explanation, status: q.status,
      options: q.options.map((o) => o.text), ans,
    };
  } else {
    const subj = prefill?.subject ?? 'MAT';
    const grade = prefill?.grade ?? 6;
    key = fileKey(subj, grade);
    const f = st.files[key];
    data = {
      isNew: true, id: '', subject: subj, grade, chapter: f?.chapters[0]?.id ?? '__new', competency: f?.competencies[0]?.id ?? '__new',
      difficulty: 'easy', type: 'single', group: '', stem: '', explanation: '', status: 'draft', options: ['', '', ''], ans: ['', '', ''],
    };
  }
  data.key = key;
  data.newChapter = ''; data.newComp = ''; data.newGroup = ''; data.newChapterTitle = ''; data.newCompTitle = '';
  renderEditor(data);
}

// Membaca nilai formulir ke objek data (posisi jawaban, bukan id).
function readForm(root) {
  const v = (n) => root.querySelector(`[name="${n}"]`)?.value ?? '';
  const type = v('type');
  const texts = [...root.querySelectorAll('[data-opt]')].map((el) => el.value);
  const ans = [...root.querySelectorAll('[data-ans]')].map((el) => (el.type === 'checkbox' || el.type === 'radio' ? (el.checked ? 'x' : '') : el.value));
  const d = {
    isNew: root.dataset.new === '1', id: root.dataset.id || '', key: root.dataset.key,
    subject: v('subject') || root.dataset.subject, grade: parseInt(v('grade') || root.dataset.grade, 10),
    chapter: v('chapter'), competency: v('competency'), difficulty: v('difficulty'), type, group: v('group'),
    stem: v('stem'), explanation: v('explanation'), status: v('status'),
    options: texts, ans: type === 'category' ? ans : texts.map((_, i) => ans[i] ?? ''),
    newChapter: v('newChapter'), newComp: v('newComp'), newGroup: v('newGroup'),
  };
  return d;
}

function renderEditor(d) {
  const f = st.files[d.key] ?? emptyFile(d.subject, d.grade);
  const [min, max] = limits(d.type);
  const group = d.group ? f.groups.find((g) => g.id === d.group) : null;
  const opts = d.options;
  const modal = `
    <div class="modal-bg" id="ed-bg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="ed-title"
      data-new="${d.isNew ? 1 : 0}" data-id="${h(d.id)}" data-key="${h(d.key)}" data-subject="${h(d.subject)}" data-grade="${d.grade}">
      <div class="row"><h2 id="ed-title" style="flex:1">${d.isNew ? 'Soal baru' : `Ubah ${h(d.id)}`}</h2><button data-act="ed-close" aria-label="Tutup">✕</button></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
        <label class="f"><span>Mapel</span><select name="subject" ${d.isNew ? '' : 'disabled'} data-redraw>${Object.entries(SUBJECTS).map(([k, x]) => `<option value="${k}" ${d.subject === k ? 'selected' : ''}>${h(x)}</option>`).join('')}</select></label>
        <label class="f"><span>Kelas</span><select name="grade" ${d.isNew ? '' : 'disabled'} data-redraw>${GRADES.map((g) => `<option value="${g}" ${d.grade === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        <label class="f"><span>Bab</span><select name="chapter" data-redraw>${f.chapters.map((c) => `<option value="${h(c.id)}" ${d.chapter === c.id ? 'selected' : ''}>${h(c.title)}</option>`).join('')}<option value="__new" ${d.chapter === '__new' ? 'selected' : ''}>+ Bab baru…</option></select></label>
        <label class="f"><span>Kompetensi</span><select name="competency" data-redraw>${f.competencies.map((c) => `<option value="${h(c.id)}" ${d.competency === c.id ? 'selected' : ''}>${h(c.title)}</option>`).join('')}<option value="__new" ${d.competency === '__new' ? 'selected' : ''}>+ Kompetensi baru…</option></select></label>
      </div>
      ${d.chapter === '__new' ? `<label class="f"><span>Judul bab baru</span><input type="text" name="newChapter" value="${h(d.newChapter)}"></label>` : ''}
      ${d.competency === '__new' ? `<label class="f"><span>Judul kompetensi baru</span><input type="text" name="newComp" value="${h(d.newComp)}"></label>` : ''}
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
        <label class="f"><span>Kesulitan</span><select name="difficulty">${Object.entries(DIFFS).map(([k, x]) => `<option value="${k}" ${d.difficulty === k ? 'selected' : ''}>${h(x)}</option>`).join('')}</select></label>
        <label class="f"><span>Tipe</span><select name="type" data-redraw>${Object.entries(TYPES).map(([k, x]) => `<option value="${k}" ${d.type === k ? 'selected' : ''}>${h(x)}</option>`).join('')}</select></label>
        <label class="f"><span>Status</span><select name="status">${Object.entries(STATUSES).map(([k, x]) => `<option value="${k}" ${d.status === k ? 'selected' : ''}>${h(x)}</option>`).join('')}</select></label>
      </div>
      <label class="f"><span>Grup bacaan / data (opsional)</span><select name="group" data-redraw><option value="">— tanpa grup —</option>${f.groups.map((g) => `<option value="${h(g.id)}" ${d.group === g.id ? 'selected' : ''}>${h(g.id)} · ${h(g.stimulus.slice(0, 60))}…</option>`).join('')}<option value="__new" ${d.group === '__new' ? 'selected' : ''}>+ Grup baru…</option></select></label>
      ${d.group === '__new' ? `<label class="f"><span>Bacaan/data grup baru</span><textarea name="newGroup">${h(d.newGroup)}</textarea></label>` : group ? `<p class="small mute">Bacaan grup: ${h(group.stimulus)}</p>` : ''}
      <label class="f"><span>Pertanyaan (stem)</span><textarea name="stem">${h(d.stem)}</textarea></label>
      <div class="f"><span class="small mute">Opsi (${opts.length}/${max}, minimal ${min}). ${d.type === 'category' ? 'Tandai B (benar) atau S (salah) untuk tiap pernyataan.' : d.type === 'multi' ? 'Centang semua kunci (minimal 2).' : 'Pilih satu kunci.'}</span>
        ${opts.map((t, i) => `<div class="opt">
          <span class="k">${d.type === 'category' ? `s${i + 1}` : 'abcdef'[i].toUpperCase()}</span>
          <input type="text" data-opt="${i}" value="${h(t)}" aria-label="Opsi ${i + 1}">
          <span class="row" style="flex-wrap:nowrap">${d.type === 'category'
            ? `<select data-ans="${i}" aria-label="Kunci ${i + 1}"><option value="" ${!d.ans[i] ? 'selected' : ''}>—</option><option value="B" ${d.ans[i] === 'B' ? 'selected' : ''}>B</option><option value="S" ${d.ans[i] === 'S' ? 'selected' : ''}>S</option></select>`
            : d.type === 'multi' ? `<input type="checkbox" data-ans="${i}" ${d.ans[i] === 'x' ? 'checked' : ''} aria-label="Kunci ${'abcdef'[i]}">`
            : `<input type="radio" name="ans1" data-ans="${i}" ${d.ans[i] === 'x' ? 'checked' : ''} aria-label="Kunci ${'abcdef'[i]}">`}
            <button data-act="ed-del-opt" data-i="${i}" ${opts.length <= min ? 'disabled' : ''} aria-label="Hapus opsi">✕</button></span>
        </div>`).join('')}
        <button data-act="ed-add-opt" ${opts.length >= max ? 'disabled' : ''}>+ Opsi</button>
      </div>
      <label class="f"><span>Pembahasan</span><textarea name="explanation">${h(d.explanation)}</textarea></label>
      <div id="ed-msg"></div>
      <div class="row end"><button data-act="ed-close">Batal</button><button class="primary" data-act="ed-save">Simpan</button></div>
    </div></div>`;
  $('#modal-root').innerHTML = modal;
  const root = $('#ed-bg .modal');
  root._data = d;
  // Simpan nilai yang sudah diketik (agar tidak hilang saat render ulang).
  // data-redraw: perubahan select memicu render ulang dengan nilai terbaru.
  root.querySelectorAll('[data-redraw]').forEach((el) => el.addEventListener('change', () => {
    const cur = readForm(root);
    if (el.name === 'type') {
      const t = el.value;
      // Konversi jawaban: kategori B/S <-> centang; pilihan tunggal hanya menyimpan satu kunci.
      let ans = cur.ans.map((a) => {
        if (t === 'category') return a === 'x' ? 'B' : (a === 'B' || a === 'S' ? a : '');
        return a === 'B' ? 'x' : a === 'x' ? 'x' : '';
      });
      if (t === 'single') { const first = ans.indexOf('x'); ans = ans.map((_, i) => (i === first ? 'x' : '')); }
      const [min, max] = limits(t);
      let opts = cur.options.slice(0, max);
      while (opts.length < min) opts.push('');
      ans = ans.slice(0, opts.length); while (ans.length < opts.length) ans.push('');
      renderEditor({ ...cur, type: t, options: opts, ans, key: d.key });
      return;
    }
    renderEditor({ ...cur, key: d.key });
  }));
  $('#ed-title')?.setAttribute('tabindex', '-1');
}

function saveEditor(root) {
  const d = readForm(root);
  const edMsg = $('#ed-msg');
  const tmp = clone(st.files);
  const errs = [];
  const f = S.getOrCreateFile(tmp, d.subject, d.grade);
  const key = fileKey(d.subject, d.grade);
  let chapter = d.chapter;
  let competency = d.competency;
  if (chapter === '__new') {
    if (!d.newChapter.trim()) errs.push('Judul bab baru kosong.');
    else chapter = S.ensureEntity(f, 'chapters', d.newChapter);
  }
  if (competency === '__new') {
    if (!d.newComp.trim()) errs.push('Judul kompetensi baru kosong.');
    else competency = S.ensureEntity(f, 'competencies', d.newComp);
  }
  let group = d.group || null;
  if (group === '__new') {
    if (!d.newGroup.trim()) errs.push('Bacaan grup baru kosong (atau pilih "tanpa grup").');
    else group = S.ensureGroup(f, d.newGroup.trim());
  }
  const ids = d.options.map((_, i) => optId(d.type, i));
  let answer;
  if (d.type === 'category') {
    answer = {};
    ids.forEach((id, i) => { if (d.ans[i] === 'B') answer[id] = true; else if (d.ans[i] === 'S') answer[id] = false; });
  } else {
    answer = ids.filter((_, i) => d.ans[i] === 'x');
    if (d.type === 'single') answer = answer.slice(0, 1);
  }
  const q = {
    id: d.isNew ? '' : d.id, chapter, competency, difficulty: d.difficulty, type: d.type, group,
    stem: d.stem.trim(), options: d.options.map((t, i) => ({ id: ids[i], text: t.trim() })), answer,
    explanation: d.explanation.trim(), status: d.status,
  };
  if (d.isNew) q.id = nextQuestionId(tmp, d.subject, d.grade);
  if (!d.isNew && !S.findQuestion(tmp, q.id)) errs.push('Soal asal sudah tidak ada.');
  if (!f.chapters.some((c) => c.id === chapter)) errs.push('Pilih bab.');
  if (!f.competencies.some((c) => c.id === competency)) errs.push('Pilih kompetensi.');
  if (errs.length === 0) {
    const v = validateQuestion(q, f);
    errs.push(...v.errors.map((e) => e.msg));
    if (!q.stem) errs.push('Pertanyaan kosong.');
  }
  if (errs.length) { edMsg.innerHTML = msgView({ kind: 'err', text: 'Belum bisa disimpan:', list: errs }); return; }
  // Tulis ke salinan kerja.
  S.saveQuestion(tmp, key, q);
  const used = new Set(tmp[key].questions.map((x) => x.group).filter(Boolean));
  tmp[key].groups = tmp[key].groups.filter((g) => used.has(g.id));
  st.files = tmp;
  $('#modal-root').innerHTML = '';
  notify(d.isNew ? `Soal ${q.id} ditambahkan` : `Soal ${q.id} disimpan`);
}

/* ---------- paket tryout ---------- */

function paketView() {
  const data = st.tryouts ?? emptyTryouts();
  const verr = validateTryouts(data, st.files);
  const byId = new Map();
  for (const e of verr.errors) { if (e.id) byId.set(e.id, [...(byId.get(e.id) ?? []), e.msg]); }
  const pub = publicTryouts(data, st.files);
  const name = (s2) => SUBJECTS[s2] ?? s2;
  return `
    <div class="card">
      <div class="row">
        <h2 style="flex:1">Paket tryout</h2>
        <button class="primary" data-act="pk-new">+ Paket baru</button>
      </div>
      <p class="small mute">Paket berisi soal tetap dengan urutan dan batas waktu, dikerjakan sama oleh semua siswa di kelasnya. Paket <b>terbit</b> tampil di situs hanya jika semua soalnya sudah ditelaah atau terbit. Saat ini ${pub.packages.length} paket lolos ke situs publik.</p>
      <div class="tablewrap"><table>
        <thead><tr><th>Judul</th><th>Mapel/kelas</th><th>Soal</th><th>Durasi</th><th>Status</th><th>Catatan</th><th></th></tr></thead>
        <tbody>${data.packages.map((p) => `<tr>
          <td><b>${h(p.title)}</b><div class="small mute"><code>${h(p.id)}</code></div></td>
          <td class="small">${h(name(p.subject))} ${p.grade}</td>
          <td>${p.questionIds.length}</td>
          <td>${p.durationMin} mnt</td>
          <td><span class="badge ${p.status === 'published' ? 'published' : 'draft'}">${h(PKG_STATUSES[p.status] ?? p.status)}</span></td>
          <td class="small">${(byId.get(p.id) ?? []).slice(0, 2).map((m) => `<div style="color:var(--danger)">${h(m)}</div>`).join('')}</td>
          <td class="row end"><button data-act="pk-edit" data-id="${h(p.id)}">Ubah</button><button class="danger" data-act="pk-del" data-id="${h(p.id)}">Hapus</button></td>
        </tr>`).join('') || '<tr><td colspan="7" class="mute">Belum ada paket. Buat paket pertama.</td></tr>'}</tbody>
      </table></div>
    </div>`;
}

function openPkg(id) {
  if (id) {
    const p = st.tryouts.packages.find((x) => x.id === id);
    if (!p) return;
    st.pkg = { isNew: false, origId: id, ...clone(p), search: '', msg: '' };
  } else {
    st.pkg = { isNew: true, origId: null, id: '', title: '', subject: 'MAT', grade: 6, durationMin: 40, description: '', status: 'draft', questionIds: [], search: '', msg: '' };
  }
  renderPkg();
}

function renderPkg() {
  const p = st.pkg;
  if (!p) return;
  const pool = S.allQuestions(st.files).filter(({ f }) => f.subject === p.subject && f.grade === p.grade);
  const inPkg = new Map(pool.map((x) => [x.q.id, x]));
  const needle = (p.search ?? '').trim().toLowerCase();
  const avail = pool.filter(({ q }) => !p.questionIds.includes(q.id) && (!needle || `${q.id} ${q.stem}`.toLowerCase().includes(needle))).slice(0, 60);
  const [min, max] = [LIMITS.minQuestions, LIMITS.maxQuestions];
  const draftsIn = p.questionIds.filter((id) => inPkg.get(id)?.q.status === 'draft').length;
  $('#modal-root').innerHTML = `
    <div class="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="pk-title" style="max-width:900px">
      <div class="row"><h2 id="pk-title" style="flex:1">${p.isNew ? 'Paket tryout baru' : `Ubah paket`}</h2><button data-act="pk-close" aria-label="Tutup">✕</button></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
        <label class="f"><span>Judul</span><input type="text" data-pk="title" value="${h(p.title)}"></label>
        <label class="f"><span>Mapel</span><select data-pk="subject">${Object.entries(SUBJECTS).map(([k, v]) => `<option value="${k}" ${p.subject === k ? 'selected' : ''}>${h(v)}</option>`).join('')}</select></label>
        <label class="f"><span>Kelas</span><select data-pk="grade">${GRADES.map((g) => `<option value="${g}" ${p.grade === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        <label class="f"><span>Durasi (menit)</span><input type="number" data-pk="durationMin" min="${LIMITS.minMinutes}" max="${LIMITS.maxMinutes}" value="${h(p.durationMin)}"></label>
        <label class="f"><span>Status</span><select data-pk="status">${Object.entries(PKG_STATUSES).map(([k, v]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${h(v)}</option>`).join('')}</select></label>
      </div>
      <label class="f"><span>Deskripsi (ditampilkan ke siswa)</span><textarea data-pk="description">${h(p.description)}</textarea></label>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:16px;align-items:start">
        <div>
          <h3>Soal dalam paket (${p.questionIds.length}/${max}, minimal ${min})</h3>
          <div class="row small mute" style="margin-bottom:6px"><button data-act="pk-auto">Durasi = jumlah soal × 2 menit</button></div>
          ${p.questionIds.map((id, i) => {
            const hit = inPkg.get(id);
            return `<div class="row" style="align-items:flex-start;margin-bottom:6px;flex-wrap:nowrap">
              <span class="small mute" style="min-width:1.8rem">${i + 1}.</span>
              <div style="flex:1;min-width:0"><code class="small">${h(id)}</code> ${hit ? `<span class="badge ${h(hit.q.status)}">${h(STATUSES[hit.q.status])}</span>` : '<span class="badge" style="color:var(--danger)">tidak ada</span>'}<div class="small stem" style="max-width:none;white-space:normal">${h((hit?.q.stem ?? '').slice(0, 90))}</div></div>
              <button data-act="pk-up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Naikkan">↑</button>
              <button data-act="pk-down" data-i="${i}" ${i === p.questionIds.length - 1 ? 'disabled' : ''} aria-label="Turunkan">↓</button>
              <button class="danger" data-act="pk-rm" data-id="${h(id)}" aria-label="Keluarkan">✕</button></div>`;
          }).join('') || '<p class="mute small">Belum ada soal. Pilih dari daftar di kanan.</p>'}
        </div>
        <div>
          <h3>Tambahkan soal (${SUBJECTS[p.subject]} kelas ${p.grade})</h3>
          <input type="search" data-pk="search" placeholder="Cari id atau teks soal" value="${h(p.search)}" style="margin-bottom:6px">
          <div style="max-height:320px;overflow:auto;border:1px solid var(--line);border-radius:8px">
            ${avail.map(({ f, q }) => `<div class="row" style="justify-content:space-between;padding:6px 8px;border-bottom:1px solid var(--line);flex-wrap:nowrap">
              <div style="min-width:0"><code class="small">${h(q.id)}</code> <span class="badge ${h(q.status)}">${h(STATUSES[q.status])}</span><div class="small" style="white-space:normal">${h(q.stem.slice(0, 80))}</div></div>
              <button data-act="pk-add" data-id="${h(q.id)}" ${p.questionIds.length >= max ? 'disabled' : ''}>+</button></div>`).join('') || '<div class="small mute" style="padding:8px">Tidak ada soal yang cocok.</div>'}
          </div>
        </div>
      </div>
      ${draftsIn && p.status === 'published' ? `<div class="msg warn">${draftsIn} soal masih berstatus draf. Paket terbit baru tampil di situs setelah semua soalnya ditelaah.</div>` : ''}
      <div id="pk-msg">${p.msg ? msgView({ kind: 'err', text: p.msg, list: [] }) : ''}</div>
      <div class="row end"><button data-act="pk-close">Batal</button><button class="primary" data-act="pk-save">Simpan ke salinan kerja</button></div>
    </div></div>`;
}

function pkgAction(act, t) {
  const p = st.pkg;
  if (act === 'pk-close') { st.pkg = null; $('#modal-root').innerHTML = ''; return; }
  if (act === 'pk-add') { if (p.questionIds.length < LIMITS.maxQuestions && !p.questionIds.includes(t.dataset.id)) p.questionIds.push(t.dataset.id); }
  if (act === 'pk-rm') p.questionIds = p.questionIds.filter((id) => id !== t.dataset.id);
  if (act === 'pk-up' || act === 'pk-down') {
    const i = Number(t.dataset.i); const j = act === 'pk-up' ? i - 1 : i + 1;
    if (j >= 0 && j < p.questionIds.length) [p.questionIds[i], p.questionIds[j]] = [p.questionIds[j], p.questionIds[i]];
  }
  if (act === 'pk-auto') p.durationMin = Math.min(LIMITS.maxMinutes, Math.max(LIMITS.minMinutes, p.questionIds.length * 2));
  if (act === 'pk-save') { savePkg(); return; }
  renderPkg();
}

function savePkg() {
  const p = st.pkg;
  const title = String(p.title ?? '').trim();
  const id = p.isNew ? uniquePkgId(p, title) : p.origId;
  const pkg = {
    id, title, subject: p.subject, grade: p.grade, description: String(p.description ?? '').trim(),
    durationMin: Number(p.durationMin), status: p.status, questionIds: [...p.questionIds],
  };
  const tmp = clone(st.tryouts);
  if (p.isNew) tmp.packages.push(pkg);
  else tmp.packages = tmp.packages.map((x) => (x.id === id ? pkg : x));
  const v = validateTryouts(tmp, st.files).errors.filter((e) => e.id === id || e.id == null);
  if (v.length) { st.pkg.msg = v.map((e) => e.msg).join(' · '); renderPkg(); return; }
  st.tryouts = tmp;
  st.pkg = null;
  $('#modal-root').innerHTML = '';
  notify(`Paket "${title}" disimpan di salinan kerja`);
}

function uniquePkgId(p, title) {
  const base = `to-${p.subject.toLowerCase()}-${p.grade}-${slugify(title || 'paket')}`;
  let id = base; let n = 2;
  while (st.tryouts.packages.some((x) => x.id === id)) id = `${base}-${n++}`;
  return id;
}

/* ---------- event ---------- */

function bind() {
  const app = $('#app');
  app.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-tab],[data-act],[data-edit]');
    if (!t) return;
    if (t.dataset.tab) { st.tab = t.dataset.tab; st.msgs = []; render(); return; }
    if (t.dataset.edit) { if (e.target.closest('input')) return; openEditor(t.dataset.edit); return; }
    const act = t.dataset.act;
    if (!act) return;
    if (act === 'toggle-page') {
      const rows = S.filterQuestions(st.files, st.filter).slice(st.page * PAGE, st.page * PAGE + PAGE);
      const all = rows.every(({ q }) => st.selected.has(q.id));
      rows.forEach(({ q }) => (all ? st.selected.delete(q.id) : st.selected.add(q.id)));
      render(); return;
    }
    if (act === 'new') return openEditor(null);
    if (act === 'prev') { st.page--; render(); return; }
    if (act === 'next') { st.page++; render(); return; }
    if (act === 'bulk-status') {
      const s = $('#bulk-status').value;
      const n = S.setStatus(st.files, [...st.selected], s);
      notify(`${n} soal diubah ke ${STATUSES[s]}`); return;
    }
    if (act === 'bulk-del') {
      if (!confirm(`Hapus ${st.selected.size} soal? Perubahan baru terlihat setelah dikirim.`)) return;
      const n = S.deleteQuestions(st.files, [...st.selected]);
      st.selected.clear(); notify(`${n} soal dihapus dari bank kerja`); return;
    }
    if (act === 'export') { download(`bank-soal-${new Date().toISOString().slice(0, 10)}.csv`, exportCsv(st.files)); return; }
    if (act === 'export-all') { download(`bank-soal-${new Date().toISOString().slice(0, 10)}.csv`, exportCsv(st.files)); return; }
    if (act === 'template') { download('templat-soal.csv', templateCsv()); return; }
    if (act === 'csv-cancel') { st.csv = null; render(); return; }
    if (act === 'csv-apply') {
      const p = st.csv;
      st.files = p.files; st.csv = null;
      msg('ok', `${p.added.length + p.updated.length} soal diterapkan ke bank kerja. Kirim dari tab "Kirim".`);
      st.tab = 'publish'; render(); return;
    }
    if (act === 'disconnect') { disconnect(); return; }
    if (act === 'pk-new') { openPkg(null); return; }
    if (act === 'pk-edit') { openPkg(t.dataset.id); return; }
    if (act === 'pk-del') {
      const p = st.tryouts.packages.find((x) => x.id === t.dataset.id);
      if (p && confirm(`Hapus paket "${p.title}"?`)) { st.tryouts.packages = st.tryouts.packages.filter((x) => x.id !== p.id); notify('Paket dihapus dari salinan kerja'); }
      return;
    }
    if (act === 'reload') {
      if (dirtyCount() && !confirm('Muat ulang akan membuang perubahan yang belum dikirim. Lanjut?')) return;
      await connect(); return;
    }
    if (act === 'rename' || act === 'remove' || act === 'add-entity') {
      const { key, list, id } = t.dataset;
      const f = st.files[key];
      if (act === 'rename') {
        const cur = f[list].find((x) => x.id === id);
        const title = prompt('Judul baru', cur?.title ?? '');
        if (title && title.trim()) { S.renameEntity(f, list, id, title); render(); }
      } else if (act === 'remove') {
        if (!S.removeEntity(f, list, id)) notify('Masih dipakai soal, tidak bisa dihapus'); else render();
      } else {
        const title = prompt(list === 'chapters' ? 'Judul bab baru' : 'Judul kompetensi baru');
        if (title && title.trim()) { S.ensureEntity(f, list, title); render(); }
      }
      return;
    }
  });

  app.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.dataset.f) { st.filter[el.dataset.f] = el.value; st.page = 0; render(); return; }
    if (el.dataset.sel) { el.checked ? st.selected.add(el.dataset.sel) : st.selected.delete(el.dataset.sel); render(); return; }
    if (el.id === 'csv-file' && el.files[0]) {
      const text = await el.files[0].text();
      st.csv = planImport(text, st.files, { overwrite: st.overwrite });
      render(); return;
    }
    if (el.id === 'overwrite') { st.overwrite = el.checked; if (st.csv) { st.csv = null; msg('warn', 'Pilihan timpa berubah; unggah ulang berkas CSV.'); } render(); return; }
  });

  app.addEventListener('input', (e) => {
    if (e.target.dataset.f === 'q') { st.filter.q = e.target.value; st.page = 0; const pos = e.target.selectionStart; render(); const el = $('[data-f="q"]'); el?.focus(); el?.setSelectionRange(pos, pos); }
  });

  app.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'conn-form') {
      const fd = new FormData(e.target);
      st.conf = { owner: fd.get('owner').trim(), repo: fd.get('repo').trim(), branch: (fd.get('branch') || 'main').trim(), token: fd.get('token').trim(), remember: fd.get('remember') === 'on' };
      saveConf(); connect();
    }
    if (e.target.id === 'publish-form') {
      const fd = new FormData(e.target);
      publish(String(fd.get('message') || '').trim());
    }
  });

  document.body.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#modal-root').firstElementChild) $('#modal-root').innerHTML = '';
  });
  // Modal berada di #modal-root (di luar #app), jadi aksinya ditangani di sini.
  $('#modal-root').addEventListener('input', (e) => {
    const k = e.target.dataset.pk;
    if (!k || !st.pkg) return;
    if (k === 'search') {
      st.pkg.search = e.target.value;
      const pos = e.target.selectionStart;
      renderPkg();
      const el = $('#modal-root [data-pk="search"]');
      el?.focus(); el?.setSelectionRange(pos, pos);
      return;
    }
    if (k === 'durationMin') st.pkg.durationMin = Number(e.target.value);
    else st.pkg[k] = e.target.value;
  });
  $('#modal-root').addEventListener('change', (e) => {
    const k = e.target.dataset.pk;
    if (!k || !st.pkg) return;
    if (k === 'subject' || k === 'grade') {
      st.pkg[k] = k === 'grade' ? Number(e.target.value) : e.target.value;
      // Soal dari mapel/kelas lain dikeluarkan dari paket.
      const idx = S.allQuestions(st.files);
      st.pkg.questionIds = st.pkg.questionIds.filter((id) => idx.some(({ f, q }) => q.id === id && f.subject === st.pkg.subject && f.grade === st.pkg.grade));
      renderPkg(); return;
    }
    if (k === 'status') { st.pkg.status = e.target.value; renderPkg(); }
  });
  $('#modal-root').addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-bg')) { $('#modal-root').innerHTML = ''; return; }
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    const r = $('#ed-bg .modal');
    if (act.startsWith('pk-')) { pkgAction(act, t); return; }
    if (act === 'ed-close') $('#modal-root').innerHTML = '';
    else if (act === 'ed-save') saveEditor(r);
    else if (act === 'ed-add-opt' || act === 'ed-del-opt') {
      const d = readForm(r);
      if (act === 'ed-add-opt') { d.options.push(''); d.ans.push(''); }
      else { const i = Number(t.dataset.i); d.options.splice(i, 1); d.ans.splice(i, 1); }
      renderEditor({ ...d, key: r._data.key });
    }
  });
}

function start() {
  render();
  bind();
  if (st.conf.owner && st.conf.repo && st.conf.token) connect();
}
start();
