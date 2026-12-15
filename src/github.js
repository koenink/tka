// Klien GitHub minimal (tanpa dependensi) untuk membaca dan mengomit berkas konten.
// Satu komit atomik untuk semua berkas yang berubah (Git Data API). Berjalan di browser dan Node.

export class GitHubError extends Error {
  constructor(status, message, detail) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
    this.detail = detail;
  }
}
export class ConflictError extends GitHubError {
  constructor(message = 'Repo berubah sejak dimuat.') { super(409, message); this.name = 'ConflictError'; }
}

const friendly = (status, body) => {
  const m = body && body.message ? String(body.message) : '';
  if (status === 401) return 'Token ditolak (salah, kedaluwarsa, atau dicabut).';
  if (status === 403) return /rate limit/i.test(m) ? 'Batas laju GitHub tercapai; coba lagi beberapa menit lagi.' : 'Akses ditolak: token tidak punya izin "Contents: Read and write" pada repo ini.';
  if (status === 404) return 'Repo atau cabang tidak ditemukan (periksa nama, atau token tidak mencakup repo ini).';
  if (status === 422) return `GitHub menolak permintaan: ${m}`;
  return `GitHub ${status}: ${m || 'galat tak dikenal'}`;
};

export class GitHub {
  constructor({ token, owner, repo, branch = 'main', fetchImpl, api = 'https://api.github.com' }) {
    Object.assign(this, { token, owner, repo, branch, api });
    this.fetch = fetchImpl ?? ((...a) => globalThis.fetch(...a));
  }

  async req(method, path, body, accept = 'application/vnd.github+json') {
    const res = await this.fetch(`${this.api}${path}`, {
      method,
      headers: {
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let b = null;
      try { b = await res.json(); } catch { /* bukan JSON */ }
      throw new GitHubError(res.status, friendly(res.status, b), b);
    }
    if (accept.includes('raw')) return res.text();
    return res.status === 204 ? null : res.json();
  }

  get base() { return `/repos/${this.owner}/${this.repo}`; }

  /** Info repo + hak tulis token. */
  async info() {
    const r = await this.req('GET', this.base);
    return { fullName: r.full_name, private: r.private, canPush: Boolean(r.permissions?.push), defaultBranch: r.default_branch };
  }

  async headSha() {
    const r = await this.req('GET', `${this.base}/git/ref/heads/${encodeURIComponent(this.branch)}`);
    return r.object.sha;
  }

  /** Teks satu berkas pada komit tertentu; null bila tidak ada. */
  async getText(path, ref) {
    try {
      return await this.req('GET', `${this.base}/contents/${path}?ref=${ref}`, null, 'application/vnd.github.raw+json');
    } catch (e) {
      if (e instanceof GitHubError && e.status === 404) return null;
      throw e;
    }
  }

  /** Memuat semua *.json di folder pada satu komit (snapshot konsisten). Hasil: { head, files: { 'mat-6.json': teks } } */
  async loadDir(dir) {
    const head = await this.headSha();
    let list;
    try {
      list = await this.req('GET', `${this.base}/contents/${dir}?ref=${head}`);
    } catch (e) {
      if (e instanceof GitHubError && e.status === 404) return { head, files: {} };
      throw e;
    }
    const names = list.filter((x) => x.type === 'file' && x.name.endsWith('.json')).map((x) => x.name);
    const files = {};
    await Promise.all(names.map(async (n) => {
      files[n] = await this.req('GET', `${this.base}/contents/${dir}/${n}?ref=${head}`, null, 'application/vnd.github.raw+json');
    }));
    return { head, files };
  }

  /**
   * Satu komit untuk semua perubahan. changes = [{ path, content }] atau [{ path, content: null }] untuk hapus.
   * expectedHead: bila cabang sudah maju, lempar ConflictError (tidak menimpa pekerjaan orang lain).
   */
  async commit({ message, changes, expectedHead }) {
    if (!changes.length) throw new GitHubError(0, 'Tidak ada perubahan untuk dikomit.');
    const head = await this.headSha();
    if (expectedHead && head !== expectedHead) throw new ConflictError();
    const parent = await this.req('GET', `${this.base}/git/commits/${head}`);
    const tree = await this.req('POST', `${this.base}/git/trees`, {
      base_tree: parent.tree.sha,
      tree: changes.map((c) => (c.content === null
        ? { path: c.path, mode: '100644', type: 'blob', sha: null }
        : { path: c.path, mode: '100644', type: 'blob', content: c.content })),
    });
    const commit = await this.req('POST', `${this.base}/git/commits`, { message, tree: tree.sha, parents: [head] });
    try {
      await this.req('PATCH', `${this.base}/git/refs/heads/${encodeURIComponent(this.branch)}`, { sha: commit.sha, force: false });
    } catch (e) {
      if (e instanceof GitHubError && e.status === 422) throw new ConflictError();
      throw e;
    }
    return commit.sha;
  }
}
