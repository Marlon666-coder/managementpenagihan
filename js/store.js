/* Penyimpanan database ke FOLDER di komputer (File System Access API — Chrome/Edge desktop).
   Struktur folder:
     metha-database.json   ← database utama
     sesi-aktif.json       ← penanda komputer yang sedang membuka database
     cadangan/             ← cadangan otomatis harian (14 terakhir) */
'use strict';
const Store = (() => {
  const FILE = 'metha-database.json';
  const SESSION_FILE = 'sesi-aktif.json';
  const BACKUP_DIR = 'cadangan';
  const SESSION = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
  const supported = () => typeof window.showDirectoryPicker === 'function';

  // ---- simpan handle folder di IndexedDB agar tidak perlu memilih ulang ----
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('metha-store', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function kv(op, key, val) {
    const db = await idb();
    return new Promise((res, rej) => {
      const t = db.transaction('kv', op === 'get' ? 'readonly' : 'readwrite').objectStore('kv');
      const r = op === 'get' ? t.get(key) : op === 'del' ? t.delete(key) : t.put(val, key);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }

  let dir = null;
  let baseRev = 0, lastModified = 0, writing = false, pending = false, status = 'idle', listeners = [];
  const setStatus = (s, msg) => { status = s; listeners.forEach(f => f(s, msg)); };

  async function savedHandle() { try { const h = await kv('get', 'dir'); return typeof Desktop !== 'undefined' && Desktop.on ? Desktop.revive(h) : h; } catch { return null; } }
  async function permission(h, ask) {
    const opts = { mode: 'readwrite' };
    if ((await h.queryPermission(opts)) === 'granted') return true;
    return ask ? (await h.requestPermission(opts)) === 'granted' : false;
  }
  async function pick() {
    const h = await window.showDirectoryPicker({ id: 'metha-database', mode: 'readwrite' });
    if (!(await permission(h, true))) throw new Error('Izin akses folder ditolak');
    await kv('put', 'dir', h);
    dir = h;
    return h;
  }
  async function useSaved(ask) {
    const h = await savedHandle();
    if (!h) return null;
    if (!(await permission(h, ask))) return false;
    dir = h; return h;
  }
  async function forget() { dir = null; try { await kv('del', 'dir'); } catch { /* */ } }

  async function fileHandle(create) { return dir.getFileHandle(FILE, { create }); }
  async function exists() { try { await fileHandle(false); return true; } catch { return false; } }
  async function read() {
    const f = await (await fileHandle(false)).getFile();
    const data = JSON.parse(await f.text());
    baseRev = data.rev || 0; lastModified = f.lastModified;
    return data;
  }

  // Tulis database. Jika file diubah komputer lain sejak terakhir dibaca → konflik (tidak menimpa).
  let getState = null, onConflict = null;
  function bind(stateGetter, conflictHandler) { getState = stateGetter; onConflict = conflictHandler; }
  async function flush() {
    if (!dir || !getState) return;
    if (writing) { pending = true; return; }
    writing = true; setStatus('saving');
    try {
      const fh = await fileHandle(true);
      const f = await fh.getFile();
      if (f.size && f.lastModified !== lastModified) {
        const cur = JSON.parse(await f.text());
        if ((cur.rev || 0) !== baseRev && cur.session !== SESSION) { setStatus('conflict'); writing = false; pending = false; onConflict && onConflict(cur); return; }
      }
      const st = getState();
      st.rev = baseRev + 1; st.session = SESSION; st.savedAt = new Date().toISOString();
      const w = await fh.createWritable();
      await w.write(JSON.stringify(st));
      await w.close();
      baseRev = st.rev;
      lastModified = (await fh.getFile()).lastModified;
      setStatus('saved');
    } catch (e) {
      console.error(e); setStatus('error', e.message);
    } finally {
      writing = false;
      if (pending) { pending = false; flush(); }
    }
  }
  let timer = null;
  function schedule() { setStatus('saving'); clearTimeout(timer); timer = setTimeout(flush, 250); }
  const busy = () => writing || pending || !!(timer && status === 'saving');

  // Cek perubahan dari komputer lain (dipanggil berkala saat tidak ada penulisan)
  async function checkExternal() {
    if (!dir || busy()) return null;
    try {
      const f = await (await fileHandle(false)).getFile();
      if (f.lastModified === lastModified) return null;
      const cur = JSON.parse(await f.text());
      if ((cur.rev || 0) === baseRev) { lastModified = f.lastModified; return null; }
      baseRev = cur.rev || 0; lastModified = f.lastModified;
      return cur;
    } catch { return null; }
  }

  // Penanda sesi aktif (untuk peringatan pemakaian bersamaan)
  async function heartbeat(user) {
    if (!dir) return;
    try { const fh = await dir.getFileHandle(SESSION_FILE, { create: true }); const w = await fh.createWritable(); await w.write(JSON.stringify({ session: SESSION, user, at: Date.now() })); await w.close(); } catch { /* */ }
  }
  async function otherSession() {
    if (!dir) return null;
    try {
      const f = await (await dir.getFileHandle(SESSION_FILE)).getFile();
      const s = JSON.parse(await f.text());
      if (s.session !== SESSION && Date.now() - s.at < 3 * 60000) return s;
    } catch { /* */ }
    return null;
  }

  // Cadangan harian ke subfolder cadangan/
  async function backup(text, dateISO, keep = 14) {
    if (!dir) return;
    const bdir = await dir.getDirectoryHandle(BACKUP_DIR, { create: true });
    const name = `metha-${dateISO}.json`;
    try { await bdir.getFileHandle(name); return false; } catch { /* belum ada */ }
    const fh = await bdir.getFileHandle(name, { create: true });
    const w = await fh.createWritable(); await w.write(text); await w.close();
    const names = [];
    for await (const [n, h] of bdir.entries()) if (h.kind === 'file' && /^metha-\d{4}-\d{2}-\d{2}\.json$/.test(n)) names.push(n);
    names.sort().reverse().slice(keep).forEach(n => bdir.removeEntry(n).catch(() => {}));
    return true;
  }
  async function listBackups() {
    if (!dir) return [];
    try {
      const bdir = await dir.getDirectoryHandle(BACKUP_DIR);
      const out = [];
      for await (const [n, h] of bdir.entries()) if (h.kind === 'file' && n.endsWith('.json')) { const f = await h.getFile(); out.push({ name: n, size: f.size, modified: f.lastModified, handle: h }); }
      return out.sort((a, b) => (a.name < b.name ? 1 : -1));
    } catch { return []; }
  }

  // ---- Lampiran sebagai berkas terpisah di subfolder lampiran/ ----
  const ATT_DIR = 'lampiran';
  async function saveAttachment(blob, origName) {
    const adir = await dir.getDirectoryHandle(ATT_DIR, { create: true });
    const ext = (String(origName).match(/\.[a-z0-9]{1,6}$/i) || [''])[0].toLowerCase();
    const name = `${new Date().toISOString().slice(0, 10)}-${(crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)).slice(0, 8)}${ext}`;
    const fh = await adir.getFileHandle(name, { create: true });
    const w = await fh.createWritable(); await w.write(blob); await w.close();
    return `${ATT_DIR}/${name}`;
  }
  async function readAttachment(path) {
    const name = String(path).replace(/^lampiran\//, '');
    if (!/^[\w.-]+$/.test(name)) throw new Error('Nama lampiran tidak valid');
    const adir = await dir.getDirectoryHandle(ATT_DIR);
    return (await adir.getFileHandle(name)).getFile();
  }

  return { saveAttachment, readAttachment, ATT_DIR, supported, pick, useSaved, savedHandle, forget, exists, read, bind, schedule, flush, busy, checkExternal, heartbeat, otherSession, backup, listBackups,
    onStatus: (f) => listeners.push(f), get status() { return status; }, get folderName() { return dir ? dir.name : ''; }, get connected() { return !!dir; }, FILE, BACKUP_DIR };
})();
