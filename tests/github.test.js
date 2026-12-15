import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GitHub, GitHubError, ConflictError } from '../src/github.js';

// Server GitHub tiruan di memori: satu cabang, satu pohon, git data API yang dipakai klien.
function fakeServer({ files = {}, failPatch = false } = {}) {
  const st = { head: 'c1', commits: { c1: { tree: 't1', files: { ...files } } }, calls: [], n: 1, trees: {}, failPatch };
  const json = (status, body) => ({ ok: status < 400, status, json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
  const fetchImpl = async (url, init = {}) => {
    const path = url.replace('https://api.github.com', '');
    const m = init.method ?? 'GET';
    st.calls.push(`${m} ${path}`);
    st.lastHeaders = init.headers;
    let x;
    if (m === 'GET' && path === '/repos/o/r') return json(200, { full_name: 'o/r', private: false, permissions: { push: true }, default_branch: 'main' });
    if (m === 'GET' && path === '/repos/o/r/git/ref/heads/main') return json(200, { object: { sha: st.head } });
    if (m === 'GET' && (x = path.match(/^\/repos\/o\/r\/git\/commits\/(\w+)$/))) return json(200, { tree: { sha: st.commits[x[1]].tree } });
    if (m === 'GET' && (x = path.match(/^\/repos\/o\/r\/contents\/content\/questions\?ref=(\w+)$/))) {
      const fs = st.commits[x[1]].files;
      return json(200, Object.keys(fs).map((n) => ({ type: 'file', name: n })));
    }
    if (m === 'GET' && (x = path.match(/^\/repos\/o\/r\/contents\/content\/questions\/([\w.-]+)\?ref=(\w+)$/))) return json(200, st.commits[x[2]].files[x[1]]);
    if (m === 'POST' && path === '/repos/o/r/git/trees') {
      const b = JSON.parse(init.body);
      st.n++; const id = `t${st.n}`; st.trees[id] = b; return json(201, { sha: id });
    }
    if (m === 'POST' && path === '/repos/o/r/git/commits') {
      const b = JSON.parse(init.body);
      const parent = st.commits[b.parents[0]];
      const tree = st.trees[b.tree];
      const files = { ...parent.files };
      for (const e of tree.tree) {
        const name = e.path.replace('content/questions/', '');
        if (e.sha === null) delete files[name]; else files[name] = e.content;
      }
      st.n++; const id = `c${st.n}`; st.commits[id] = { tree: b.tree, files, parent: b.parents[0], message: b.message }; return json(201, { sha: id });
    }
    if (m === 'PATCH' && path === '/repos/o/r/git/refs/heads/main') {
      if (st.failPatch) return json(422, { message: 'Update is not a fast forward' });
      st.head = JSON.parse(init.body).sha; return json(200, {});
    }
    return json(404, { message: 'Not Found' });
  };
  return { st, fetchImpl };
}
const mk = (srv) => new GitHub({ token: 'tok', owner: 'o', repo: 'r', fetchImpl: srv.fetchImpl });

test('info repo membaca hak tulis', async () => {
  const s = fakeServer();
  assert.deepEqual(await mk(s).info(), { fullName: 'o/r', private: false, canPush: true, defaultBranch: 'main' });
  assert.equal(s.st.lastHeaders.Authorization, 'Bearer tok');
});

test('loadDir mengambil snapshot pada satu komit', async () => {
  const s = fakeServer({ files: { 'mat-6.json': '{"a":1}', 'x.txt': 'skip' } });
  const r = await mk(s).loadDir('content/questions');
  assert.equal(r.head, 'c1');
  assert.deepEqual(Object.keys(r.files).sort(), ['mat-6.json', 'x.txt'].filter((n) => n.endsWith('.json')));
  assert.ok(s.st.calls.some((c) => c.includes('?ref=c1')));
});

test('commit: satu komit atomik (ubah + tambah + hapus), cabang maju', async () => {
  const s = fakeServer({ files: { 'a.json': 'A', 'b.json': 'B' } });
  const sha = await mk(s).commit({
    message: 'Ubah soal',
    expectedHead: 'c1',
    changes: [{ path: 'content/questions/a.json', content: 'A2' }, { path: 'content/questions/c.json', content: 'C' }, { path: 'content/questions/b.json', content: null }],
  });
  assert.notEqual(sha, 'c1');
  assert.equal(s.st.head, sha);
  assert.deepEqual(s.st.commits[sha].files, { 'a.json': 'A2', 'c.json': 'C' });
  assert.equal(s.st.commits[sha].message, 'Ubah soal');
  assert.equal(s.st.calls.filter((c) => c.startsWith('POST') && c.endsWith('/git/commits')).length, 1);
});

test('commit menolak bila cabang sudah maju (tidak menimpa pekerjaan lain)', async () => {
  const s = fakeServer();
  s.st.head = 'c1'; s.st.commits.c9 = { tree: 't9', files: {} }; s.st.head = 'c9';
  await assert.rejects(mk(s).commit({ message: 'x', expectedHead: 'c1', changes: [{ path: 'p', content: 'x' }] }), ConflictError);
  assert.ok(!s.st.calls.some((c) => c.startsWith('PATCH')));
});

test('PATCH ref ditolak 422 (balapan) diterjemahkan menjadi ConflictError', async () => {
  const s = fakeServer({ failPatch: true });
  await assert.rejects(mk(s).commit({ message: 'x', expectedHead: 'c1', changes: [{ path: 'content/questions/a.json', content: 'x' }] }), ConflictError);
});

test('pesan galat ramah: 401, 403, 404', async () => {
  const f = (status, message) => async () => ({ ok: false, status, json: async () => ({ message }) });
  for (const [st, re] of [[401, /Token ditolak/], [403, /izin/], [404, /tidak ditemukan/]]) {
    const g = new GitHub({ token: 't', owner: 'o', repo: 'r', fetchImpl: f(st, 'x') });
    await assert.rejects(g.info(), (e) => e instanceof GitHubError && e.status === st && re.test(e.message));
  }
  const g = new GitHub({ token: 't', owner: 'o', repo: 'r', fetchImpl: f(403, 'API rate limit exceeded') });
  await assert.rejects(g.info(), /Batas laju/);
});

test('commit tanpa perubahan ditolak', async () => {
  await assert.rejects(mk(fakeServer()).commit({ message: 'x', changes: [] }), GitHubError);
});
