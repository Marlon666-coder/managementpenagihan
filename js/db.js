/* Lapisan data: penyimpanan lokal (localStorage), transaksi, nomor dokumen, riwayat aktivitas */
'use strict';
const DB = (() => {
  const KEY = 'metha_penagihan_db_v1';
  const AUTO_KEY = 'metha_penagihan_autobackup_v1';
  const COLLECTIONS = ['users', 'bankAccounts', 'customers', 'categories', 'products', 'contracts', 'quotations', 'invoices', 'payments', 'allocations',
    'receipts', 'openingBalances', 'creditNotes', 'refunds', 'expenses', 'recurring', 'dunning', 'auditLogs', 'notifLog'];

  // Hak akses (permission) — dapat dikonfigurasi di Manajemen Pengguna
  const PERMS = [
    ['dashboard.view', 'Melihat dasbor'],
    ['customer.add', 'Menambah / mengubah pelanggan'],
    ['invoice.draft', 'Membuat draf faktur & penawaran'],
    ['invoice.issue', 'Menerbitkan faktur'],
    ['payment.record', 'Mencatat pembayaran'],
    ['trx.cancel', 'Membatalkan / mengoreksi transaksi'],
    ['cost.view', 'Melihat harga modal'],
    ['report.view', 'Melihat laporan keuangan'],
    ['master.edit', 'Mengelola barang/jasa, kontrak & penagihan berkala'],
    ['expense.record', 'Mencatat pengeluaran'],
    ['audit.view', 'Melihat riwayat aktivitas'],
    ['user.manage', 'Mengatur pengguna'],
    ['backup.manage', 'Cadangan database'],
    ['settings.manage', 'Mengubah pengaturan'],
  ];
  const defaultRoles = () => {
    const all = Object.fromEntries(PERMS.map(p => [p[0], true]));
    const pick = (keys) => Object.fromEntries(PERMS.map(p => [p[0], keys.includes(p[0])]));
    return {
      admin: { name: 'Administrator', perms: all },
      direktur: { name: 'Direktur', perms: pick(['dashboard.view', 'customer.add', 'invoice.draft', 'invoice.issue', 'payment.record', 'trx.cancel', 'cost.view', 'report.view', 'master.edit', 'expense.record', 'audit.view']) },
      keuangan: { name: 'Keuangan', perms: pick(['dashboard.view', 'customer.add', 'invoice.draft', 'invoice.issue', 'payment.record', 'cost.view', 'report.view', 'master.edit', 'expense.record']) },
      operator: { name: 'Operator', perms: pick(['dashboard.view', 'customer.add', 'invoice.draft']) },
    };
  };

  const DOC_TYPES = {
    INV: 'Faktur', KWT: 'Kwitansi', SPH: 'Surat penawaran', SP: 'Surat penagihan', BYR: 'Pembayaran', KTR: 'Kontrak',
    SA: 'Saldo awal piutang', KN: 'Nota koreksi', RFD: 'Pengembalian dana', PGL: 'Pengeluaran',
  };
  const defaultNumbering = () => Object.fromEntries(Object.keys(DOC_TYPES).map(k => [k, { fmt: `${k}/{KODE}/{YYYY}/{MM}/{N5}`, reset: 'bulanan' }]));

  const defaultSettings = () => ({
    company: {
      name: 'CV. METHA', code: 'METHA', tagline: 'Solusi Teknologi, Jaringan & Pengadaan',
      address: 'Jl. Jenderal Sudirman No. 88, Kel. Klandasan Ilir, Kec. Balikpapan Kota, Balikpapan, Kalimantan Timur 76113',
      npwp: '01.234.567.8-721.000', nib: '9120001234567', phone: '(0542) 731 888', whatsapp: '0812 5500 8899',
      email: 'penagihan@metha.co.id', website: 'www.metha.co.id', director: 'Ir. Methaniel Sambo', directorTitle: 'Direktur',
      logo: null, signature: null, stamp: null,
    },
    taxes: [
      { id: 'tx0', name: 'Tanpa Pajak', rate: 0 },
      { id: 'tx11', name: 'PPN 11%', rate: 11 },
      { id: 'tx12', name: 'PPN 12%', rate: 12 },
    ],
    defaultTaxId: 'tx11',
    numbering: defaultNumbering(),
    docColor: { primary: '#0f2a4a', accent: '#c9a227' },
    theme: 'light', dateFormat: 'DD/MM/YYYY', currency: 'Rupiah', language: 'Indonesia', timezone: 'WITA (Asia/Makassar)',
    idleMinutes: 15, maxLoginAttempts: 5,
    invoiceNote: 'Pembayaran dianggap sah apabila dana telah diterima pada rekening perusahaan. Mohon cantumkan nomor faktur pada berita transfer.',
    autoBackup: true,
  });

  let state = null;

  function empty() {
    const s = { version: 1, createdAt: U.nowISO(), settings: defaultSettings(), roles: defaultRoles(), sequences: {}, counters: {}, notifReads: {} };
    COLLECTIONS.forEach(c => s[c] = []);
    return s;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { state = JSON.parse(raw); migrate(); return true; }
    } catch (e) { console.error('Gagal memuat database', e); }
    return false;
  }
  function migrate() {
    const base = empty();
    COLLECTIONS.forEach(c => { if (!Array.isArray(state[c])) state[c] = []; });
    state.settings = Object.assign(base.settings, state.settings || {});
    state.settings.company = Object.assign(base.settings.company, state.settings.company || {});
    state.settings.numbering = Object.assign(defaultNumbering(), state.settings.numbering || {});
    state.roles = state.roles || defaultRoles();
    Object.values(state.roles).forEach(r => PERMS.forEach(([k]) => { if (r.perms[k] === undefined) r.perms[k] = false; }));
    state.sequences = state.sequences || {}; state.counters = state.counters || {}; state.notifReads = state.notifReads || {};
  }
  // Mode penyimpanan: 'folder' (database di folder komputer) atau 'demo' (data contoh di browser)
  const MODE_KEY = 'metha_mode';
  let mode = localStorage.getItem(MODE_KEY) || '';
  function save() {
    if (mode === 'folder') { Store.schedule(); return; }
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) {
      U.toast('Penyimpanan browser penuh. Kurangi lampiran atau lakukan pencadangan & pembersihan.', 'err');
      throw e;
    }
  }

  // Hasil: 'ready' | 'setup' (belum memilih) | 'permission' (perlu izin ulang) | 'new' (folder kosong) | 'unsupported'
  async function init() {
    if (mode === 'demo') { if (!load()) { state = empty(); Seed.build(); save(); } autoBackup(); return 'ready'; }
    if (mode === 'folder') {
      if (!Store.supported()) return 'unsupported';
      const h = await Store.useSaved(false);
      if (h === null) return 'setup';
      if (h === false) return 'permission';
      return openFolder();
    }
    return Store.supported() ? 'setup' : 'unsupported';
  }
  async function openFolder() {
    Store.bind(() => state, onConflict);
    if (!(await Store.exists())) return 'new';
    state = await Store.read(); migrate();
    mode = 'folder'; localStorage.setItem(MODE_KEY, 'folder');
    autoBackup();
    return 'ready';
  }
  async function connect(how) { // dipanggil dari klik tombol (butuh gestur pengguna)
    const h = how === 'pick' ? await Store.pick() : await Store.useSaved(true);
    if (!h) throw new Error('Izin akses folder belum diberikan');
    return openFolder();
  }
  async function createInFolder(info) {
    state = empty();
    Seed.fresh(info);
    mode = 'folder'; localStorage.setItem(MODE_KEY, 'folder');
    Store.bind(() => state, onConflict);
    await Store.flush();
    if (Store.status === 'error') throw new Error('Gagal menulis database ke folder');
    autoBackup();
  }
  function startDemo() { mode = 'demo'; localStorage.setItem(MODE_KEY, 'demo'); }
  async function leave() { mode = ''; localStorage.removeItem(MODE_KEY); await Store.forget(); }
  function onConflict(cur) {
    U.modal({ title: 'Database diubah di komputer lain', size: 'sm', sticky: true,
      body: `<p style="margin-top:0">File database di folder telah diubah dari komputer/jendela lain${cur.savedAt ? ' pada ' + U.fmtDT(cur.savedAt) : ''}. Perubahan terakhir Anda <b>belum tersimpan</b> agar tidak menimpa data tersebut.</p><p>Muat data terbaru, lalu ulangi perubahan Anda bila perlu.</p>`,
      buttons: [{ label: 'Muat data terbaru', cls: 'primary', onClick: async () => { state = await Store.read(); migrate(); App.render(); U.toast('Data terbaru dimuat'); } }] });
  }
  async function pollExternal() {
    if (mode !== 'folder') return;
    const cur = await Store.checkExternal();
    if (cur && !document.querySelector('.modal-bg')) { state = cur; migrate(); App.render(); U.toast('Data diperbarui dari komputer lain'); }
  }

  // Transaksi: jika terjadi error di tengah proses, semua perubahan dibatalkan (rollback)
  function tx(fn) {
    const snapshot = JSON.stringify(state);
    try { const r = fn(state); save(); return r; }
    catch (e) { state = JSON.parse(snapshot); throw e; }
  }

  const get = (c, id) => state[c].find(x => x.id === id);
  const all = (c) => state[c];

  // ---------- Nomor dokumen otomatis (tidak pernah dipakai ulang) ----------
  function formatNo(type, n, dateISO) {
    const cfg = state.settings.numbering[type] || { fmt: `${type}/{KODE}/{YYYY}/{MM}/{N5}` };
    const [y, m] = (dateISO || U.today()).split('-');
    return cfg.fmt.replace(/\{KODE\}/g, state.settings.company.code || 'METHA').replace(/\{YYYY\}/g, y).replace(/\{YY\}/g, y.slice(2))
      .replace(/\{MM\}/g, m).replace(/\{N(\d)\}/g, (_, w) => String(n).padStart(+w, '0')).replace(/\{N\}/g, String(n));
  }
  function seqScope(type, dateISO) {
    const cfg = state.settings.numbering[type] || { reset: 'bulanan' };
    const [y, m] = (dateISO || U.today()).split('-');
    return cfg.reset === 'tahunan' ? `${type}|${y}` : cfg.reset === 'tidak' ? `${type}|*` : `${type}|${y}-${m}`;
  }
  function existingNumbers() {
    const set = new Set();
    ['invoices', 'payments', 'receipts', 'quotations', 'contracts', 'dunning', 'openingBalances', 'creditNotes', 'refunds', 'expenses'].forEach(c => state[c].forEach(x => x.no && set.add(x.no)));
    (state.usedNumbers || []).forEach(n => set.add(n));
    return set;
  }
  function nextNo(type, dateISO) {
    const scope = seqScope(type, dateISO);
    const used = existingNumbers();
    let n = (state.sequences[scope] || 0) + 1, no = formatNo(type, n, dateISO);
    while (used.has(no)) { n++; no = formatNo(type, n, dateISO); }
    state.sequences[scope] = n;
    state.usedNumbers = state.usedNumbers || [];
    state.usedNumbers.push(no); // nomor yang pernah terbit dicatat permanen
    return no;
  }
  function previewNo(type, dateISO) { return formatNo(type, (state.sequences[seqScope(type, dateISO)] || 0) + 1, dateISO); }

  function nextCode(prefix, counterKey, width = 5) {
    state.counters[counterKey] = (state.counters[counterKey] || 0) + 1;
    return `${prefix}-${String(state.counters[counterKey]).padStart(width, '0')}`;
  }

  // ---------- Riwayat aktivitas ----------
  function log(action, entity, ref, detail = '', changes = null) {
    const u = (typeof Auth !== 'undefined' && Auth.user()) || { username: 'sistem', name: 'Sistem' };
    state.auditLogs.unshift({ id: U.uid(), at: U.nowISO(), user: u.username, userName: u.name, action, entity, ref: ref || '', detail, changes });
    if (state.auditLogs.length > 5000) state.auditLogs.length = 5000;
  }
  function diff(before, after, fields) {
    const out = [];
    (fields || Object.keys(after)).forEach(k => {
      if (['items', 'attachment', 'logo', 'signature', 'stamp', 'passHash', 'updatedAt'].includes(k)) return;
      const a = before ? before[k] : undefined, b = after[k];
      if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ field: k, from: a ?? '', to: b ?? '' });
    });
    return out;
  }

  // ---------- Cadangan ----------
  async function exportData() {
    const payload = JSON.parse(JSON.stringify(state));
    const body = JSON.stringify(payload);
    const checksum = await U.sha256(body);
    return JSON.stringify({ app: 'METHA-PENAGIHAN', format: 1, exportedAt: U.nowISO(), checksum, data: payload });
  }
  async function verifyBackup(text) {
    const res = { ok: false, errors: [], counts: {} };
    let obj;
    try { obj = JSON.parse(text); } catch { res.errors.push('Berkas bukan JSON yang valid'); return res; }
    if (obj.app !== 'METHA-PENAGIHAN' || !obj.data) { res.errors.push('Berkas bukan cadangan aplikasi ini'); return res; }
    const sum = await U.sha256(JSON.stringify(obj.data));
    if (sum !== obj.checksum) res.errors.push('Checksum tidak cocok — berkas mungkin rusak atau telah diubah');
    COLLECTIONS.forEach(c => { if (!Array.isArray(obj.data[c])) res.errors.push(`Tabel "${c}" tidak ditemukan`); else res.counts[c] = obj.data[c].length; });
    // Uji konsistensi referensi
    const ids = (c) => new Set((obj.data[c] || []).map(x => x.id));
    const cust = ids('customers'), inv = ids('invoices'), pay = ids('payments'), ob = ids('openingBalances');
    (obj.data.invoices || []).forEach(i => { if (!cust.has(i.customerId)) res.errors.push(`Faktur ${i.no || i.id} merujuk pelanggan yang tidak ada`); });
    (obj.data.allocations || []).forEach(a => {
      if (!pay.has(a.paymentId)) res.errors.push(`Alokasi ${a.id} merujuk pembayaran yang tidak ada`);
      if (a.targetType === 'INV' && !inv.has(a.targetId)) res.errors.push(`Alokasi ${a.id} merujuk faktur yang tidak ada`);
      if (a.targetType === 'OB' && !ob.has(a.targetId)) res.errors.push(`Alokasi ${a.id} merujuk saldo awal yang tidak ada`);
    });
    const nos = (obj.data.invoices || []).filter(i => i.no).map(i => i.no);
    if (new Set(nos).size !== nos.length) res.errors.push('Ditemukan nomor faktur ganda');
    res.ok = res.errors.length === 0; res.exportedAt = obj.exportedAt; res.obj = obj;
    return res;
  }
  function restore(obj) { state = obj.data; migrate(); save(); }
  function autoBackup(force) {
    if (!state.settings.autoBackup && !force) return;
    if (mode === 'folder') { exportData().then(t => Store.backup(t, force ? U.today() + '-manual-' + Date.now().toString(36) : U.today())).catch(e => console.warn('Cadangan gagal', e)); return; }
    let list = [];
    try { list = JSON.parse(localStorage.getItem(AUTO_KEY) || '[]'); } catch { list = []; }
    const t = U.today();
    if (!force && list[0] && list[0].date === t) return;
    const copy = JSON.parse(JSON.stringify(state));
    // lampiran tidak disertakan pada cadangan otomatis agar hemat ruang
    ['invoices', 'payments', 'openingBalances', 'expenses', 'contracts'].forEach(c => copy[c].forEach(x => { if (x.attachment) x.attachment = { name: x.attachment.name, omitted: true }; if (x.proof) x.proof = { name: x.proof.name, omitted: true }; }));
    copy.settings.company.logo = copy.settings.company.signature = copy.settings.company.stamp = null;
    list.unshift({ date: t, at: U.nowISO(), data: copy });
    list = list.slice(0, 5);
    try { localStorage.setItem(AUTO_KEY, JSON.stringify(list)); } catch { try { localStorage.setItem(AUTO_KEY, JSON.stringify(list.slice(0, 2))); } catch { /* abaikan */ } }
  }
  const autoBackups = () => { try { return JSON.parse(localStorage.getItem(AUTO_KEY) || '[]'); } catch { return []; } };
  function reset() { state = empty(); Seed.build(); save(); }
  function wipe() { const keep = state; state = empty(); Seed.minimal(keep); save(); }
  const storageUsage = () => { if (mode === 'folder') return JSON.stringify(state).length; const s = (localStorage.getItem(KEY) || '').length + (localStorage.getItem(AUTO_KEY) || '').length; return s * 2; };

  return {
    init, connect, createInFolder, startDemo, leave, pollExternal, get mode() { return mode; },
    save, tx, get, all, log, diff, nextNo, previewNo, nextCode, PERMS, DOC_TYPES, defaultRoles, exportData, verifyBackup, restore, autoBackup, autoBackups, reset, wipe, storageUsage,
    get s() { return state; }, COLLECTIONS,
  };
})();
