/* Hanya aktif di aplikasi Windows (Electron): menggantikan File System Access API browser
   dengan akses folder langsung lewat aplikasi, sehingga folder database tidak perlu diizinkan ulang. */
'use strict';
const Desktop = (() => {
  const D = window.methaDesktop;
  if (!D) return { on: false };
  const join = (a, b) => a.replace(/[\\/]+$/, '') + D.sep + b;
  const base = (p) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop();
  const notFound = (n) => { const e = new Error(`Berkas ${n} tidak ditemukan`); e.name = 'NotFoundError'; return e; };
  class FileH {
    constructor(p) { this.kind = 'file'; this.name = base(p); this.path = p; }
    async getFile() {
      const r = await D.fs.read(this.path);
      if (!r) throw notFound(this.name);
      return new File([r.data], this.name, { lastModified: r.mtime, type: '' });
    }
    async createWritable() {
      const parts = [], p = this.path;
      return {
        write: async (d) => { parts.push(d && d.type === 'write' ? d.data : d); },
        close: async () => { const b = new Blob(parts); await D.fs.write(p, new Uint8Array(await b.arrayBuffer())); },
        abort: async () => { parts.length = 0; },
      };
    }
  }
  class DirH {
    constructor(p) { this.kind = 'directory'; this.name = base(p); this.path = p; this.desktop = true; }
    async queryPermission() { return (await D.allowFolder(this.path)) ? 'granted' : 'prompt'; }
    async requestPermission() { return this.queryPermission(); }
    async getFileHandle(n, o = {}) {
      const p = join(this.path, n), s = await D.fs.stat(p);
      if (s && s.dir) throw new TypeError(`${n} adalah folder`);
      if (!s) { if (!o.create) throw notFound(n); await D.fs.touch(p); }
      return new FileH(p);
    }
    async getDirectoryHandle(n, o = {}) {
      const p = join(this.path, n), s = await D.fs.stat(p);
      if (s && !s.dir) throw new TypeError(`${n} adalah berkas`);
      if (!s) { if (!o.create) throw notFound(n); await D.fs.mkdir(p); }
      return new DirH(p);
    }
    async removeEntry(n) { await D.fs.remove(join(this.path, n)); }
    async *entries() {
      for (const it of (await D.fs.list(this.path)) || []) yield [it.name, it.dir ? new DirH(join(this.path, it.name)) : new FileH(join(this.path, it.name))];
    }
    async *values() { for await (const [, h] of this.entries()) yield h; }
  }
  window.showDirectoryPicker = async () => {
    const p = await D.pickFolder();
    if (!p) { const e = new Error('Dibatalkan'); e.name = 'AbortError'; throw e; }
    return new DirH(p);
  };
  document.documentElement.classList.add('desktop-app');
  // handle yang tersimpan di IndexedDB hanya berisi data (path) → dibangun ulang di sini
  const revive = (h) => (h && h.desktop && h.path && typeof h.getFileHandle !== 'function') ? new DirH(h.path) : h;
  return { on: true, revive, version: D.version, checkUpdate: D.checkUpdate };
})();
