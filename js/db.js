/* Lapisan data: penyimpanan lokal (localStorage), transaksi, nomor dokumen, riwayat aktivitas */
'use strict';
const DB = (() => {
  const KEY = 'metha_penagihan_db_v1';
  const AUTO_KEY = 'metha_penagihan_autobackup_v1';
  const COLLECTIONS = ['users', 'bankAccounts', 'customers', 'categories', 'products', 'contracts', 'quotations', 'invoices', 'payments', 'allocations',
    'receipts', 'openingBalances', 'creditNotes', 'refunds', 'expenses', 'recurring', 'dunning', 'auditLogs', 'notifLog', 'approvals', 'bankStatements', 'emailLog',
    'suppliers', 'purchases', 'supplierPayments', 'stockMoves', 'stockAdjustments', 'journals', 'accounts', 'companies', 'branches'];
  const OPTIONAL = ['approvals', 'bankStatements', 'emailLog', 'suppliers', 'purchases', 'supplierPayments', 'stockMoves', 'stockAdjustments', 'journals', 'accounts', 'companies', 'branches']; // koleksi baru: cadangan lama tanpa tabel ini tetap valid

  // Hak akses (permission) — dapat dikonfigurasi di Manajemen Pengguna
  const PERMS = [
    ['dashboard.view', 'Melihat dasbor'],
    ['customer.add', 'Menambah / mengubah pelanggan'],
    ['invoice.draft', 'Membuat draf faktur & penawaran'],
    ['invoice.issue', 'Menerbitkan faktur'],
    ['payment.record', 'Mencatat pembayaran'],
    ['trx.cancel', 'Membatalkan / mengoreksi transaksi'],
    ['approve', 'Menyetujui transaksi (persetujuan direktur)'],
    ['cost.view', 'Melihat harga modal'],
    ['report.view', 'Melihat laporan keuangan'],
    ['master.edit', 'Mengelola barang/jasa, kontrak & penagihan berkala'],
    ['expense.record', 'Mencatat pengeluaran'],
    ['audit.view', 'Melihat riwayat aktivitas'],
    ['user.manage', 'Mengatur pengguna'],
    ['backup.manage', 'Cadangan database'],
    ['settings.manage', 'Mengubah pengaturan'],
    ['purchase.manage', 'Mengelola pemasok & pembelian barang'],
    ['purchase.pay', 'Membayar utang ke pemasok'],
    ['stock.manage', 'Mengelola persediaan (stok opname)'],
    ['accounting.view', 'Melihat akuntansi (jurnal, buku besar, neraca)'],
    ['journal.manage', 'Membuat jurnal umum manual'],
  ];
  // Hak baru yang diberikan otomatis ke peran bawaan saat database lama diperbarui
  const NEW_PERM_DEFAULTS = { approve: ['admin', 'direktur'], 'purchase.manage': ['admin', 'direktur', 'keuangan'], 'purchase.pay': ['admin', 'direktur', 'keuangan'],
    'stock.manage': ['admin', 'direktur', 'keuangan'], 'accounting.view': ['admin', 'direktur', 'keuangan'], 'journal.manage': ['admin', 'direktur', 'keuangan'] };
  const defaultRoles = () => {
    const all = Object.fromEntries(PERMS.map(p => [p[0], true]));
    const pick = (keys) => Object.fromEntries(PERMS.map(p => [p[0], keys.includes(p[0])]));
    return {
      admin: { name: 'Administrator', perms: all },
      direktur: { name: 'Direktur', perms: pick(['dashboard.view', 'customer.add', 'invoice.draft', 'invoice.issue', 'payment.record', 'trx.cancel', 'approve', 'cost.view', 'report.view', 'master.edit', 'expense.record', 'audit.view', 'purchase.manage', 'purchase.pay', 'stock.manage', 'accounting.view', 'journal.manage']) },
      keuangan: { name: 'Keuangan', perms: pick(['dashboard.view', 'customer.add', 'invoice.draft', 'invoice.issue', 'payment.record', 'cost.view', 'report.view', 'master.edit', 'expense.record', 'purchase.manage', 'purchase.pay', 'stock.manage', 'accounting.view', 'journal.manage']) },
      operator: { name: 'Operator', perms: pick(['dashboard.view', 'customer.add', 'invoice.draft']) },
    };
  };

  const DOC_TYPES = {
    INV: 'Faktur', KWT: 'Kwitansi', SPH: 'Surat penawaran', SP: 'Surat penagihan', BYR: 'Pembayaran', KTR: 'Kontrak',
    SA: 'Saldo awal piutang', KN: 'Nota koreksi', RFD: 'Pengembalian dana', PGL: 'Pengeluaran',
    BLI: 'Pembelian', BYS: 'Pembayaran pemasok', OPN: 'Penyesuaian stok', JRN: 'Jurnal umum',
  };
  const defaultNumbering = () => Object.fromEntries(Object.keys(DOC_TYPES).map(k => [k, { fmt: `${k}/{KODE}/{YYYY}/{MM}/{N5}`, reset: 'bulanan' }]));

  const defaultSettings = () => ({
    company: {
      name: 'CV. METHA', code: 'METHA', tagline: 'Pemborong Umum',
      address: 'Jl. Panembahan RT. 02, Malinau Kota', city: 'Malinau',
      npwp: '01.234.567.8-721.000', nib: '9120001234567', phone: '0553-21206', whatsapp: '0812 5500 8899',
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
    // Persetujuan direktur: faktur besar/diskon besar dan pembatalan transaksi perlu disetujui pemegang hak "approve"
    inventory: { blockNegative: false },
    approval: { enabled: false, invoiceLimit: 50000000, discountPct: 10, cancel: true },
    // Email otomatis (mode online, melalui Brevo). Kunci API disimpan di Vault server, tidak di sini.
    email: { enabled: false, senderName: 'CV. METHA', senderEmail: '', replyTo: '', auto: false, stages: ['H-3', 'H', 'H+7'], bcc: false, appUrl: '' },
    verifySecret: Crypto.randomSecret(),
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
    state.settings.approval = Object.assign(base.settings.approval, state.settings.approval || {});
    state.settings.email = Object.assign(base.settings.email, state.settings.email || {});
    state.roles = state.roles || defaultRoles();
    Object.entries(state.roles).forEach(([id, r]) => PERMS.forEach(([k]) => { if (r.perms[k] === undefined) r.perms[k] = NEW_PERM_DEFAULTS[k] ? NEW_PERM_DEFAULTS[k].includes(id) : false; }));
    if (!state.settings.verifySecret) state.settings.verifySecret = Crypto.randomSecret();
    state.sequences = state.sequences || {}; state.counters = state.counters || {}; state.notifReads = state.notifReads || {};
  }
  // Mode penyimpanan: 'folder' (database di folder komputer) atau 'demo' (data contoh di browser)
  const MODE_KEY = 'metha_mode';
  let mode = localStorage.getItem(MODE_KEY) || '';
  function save() {
    if (mode === 'cloud') return; // mode online: perubahan dikirim per transaksi (lihat tx)
    if (mode === 'folder') { Store.schedule(); return; }
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) {
      U.toast('Penyimpanan browser penuh. Kurangi lampiran atau lakukan pencadangan & pembersihan.', 'err');
      throw e;
    }
  }

  // Hasil: 'ready' | 'setup' (belum memilih) | 'permission' (perlu izin ulang) | 'new' (folder kosong) | 'unsupported'
  async function init() {
    // Server online yang dipasang di config.js selalu diutamakan (kecuali pengguna sengaja memilih mode lokal)
    if (mode !== 'cloud' && localStorage.getItem('metha_force_local') !== '1' && typeof Cloud !== 'undefined' && Cloud.config() && Cloud.config().fixed) { mode = 'cloud'; localStorage.setItem(MODE_KEY, 'cloud'); }
    if (mode === 'cloud') return Cloud.configured() ? 'cloud' : 'setup';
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
  function startCloud() { mode = 'cloud'; localStorage.setItem(MODE_KEY, 'cloud'); }
  function setCloudState(st) { state = st || empty(); migrate(); }
  function newEmpty() { state = empty(); return state; }
  function startDemo() { mode = 'demo'; localStorage.setItem(MODE_KEY, 'demo'); }
  async function leave() { if (mode === 'cloud') { await Cloud.signOut(); Cloud.clearConfig(); } mode = ''; localStorage.removeItem(MODE_KEY); await Store.forget(); }
  function onConflict(cur) {
    U.modal({ title: 'Database diubah di komputer lain', size: 'sm', sticky: true,
      body: `<p style="margin-top:0">File database di folder telah diubah dari komputer/jendela lain${cur.savedAt ? ' pada ' + U.fmtDT(cur.savedAt) : ''}. Perubahan terakhir Anda <b>belum tersimpan</b> agar tidak menimpa data tersebut.</p><p>Muat data terbaru, lalu ulangi perubahan Anda bila perlu.</p>`,
      buttons: [{ label: 'Muat data terbaru', cls: 'primary', onClick: async () => { state = await Store.read(); migrate(); App.render(); U.toast('Data terbaru dimuat'); } }] });
  }
  async function pollExternal() {
    if (mode === 'cloud') return Cloud.poll();
    if (mode !== 'folder') return;
    const cur = await Store.checkExternal();
    if (cur && !document.querySelector('.modal-bg')) { state = cur; migrate(); App.render(); U.toast('Data diperbarui dari komputer lain'); }
  }

  // Transaksi: jika terjadi error di tengah proses, semua perubahan dibatalkan (rollback)
  function tx(fn) {
    const snapshot = JSON.stringify(state);
    try {
      const r = fn(state);
      if (mode === 'cloud') Cloud.enqueue(Cloud.diff(JSON.parse(snapshot), state));
      else save();
      return r;
    }
    catch (e) { state = JSON.parse(snapshot); throw e; }
  }

  const get = (c, id) => state[c].find(x => x.id === id);
  const all = (c) => state[c];

  // ---------- Nomor dokumen otomatis (tidak pernah dipakai ulang) ----------
  // Kode perusahaan & cabang untuk penomoran (multi perusahaan / multi cabang)
  function codesOf(doc) {
    const co = doc && doc.companyId && doc.companyId !== 'utama' ? (state.companies || []).find(c => c.id === doc.companyId) : null;
    const br = doc && doc.branchId ? (state.branches || []).find(b => b.id === doc.branchId) : null;
    return { kode: (co && co.code) || state.settings.company.code || 'METHA', cab: (br && br.code) || 'PST', sep: co ? co.code + '|' : '' };
  }
  function formatNo(type, n, dateISO, doc) {
    const cfg = state.settings.numbering[type] || { fmt: `${type}/{KODE}/{YYYY}/{MM}/{N5}` };
    const [y, m] = (dateISO || U.today()).split('-');
    const cd = codesOf(doc);
    return cfg.fmt.replace(/\{KODE\}/g, cd.kode).replace(/\{CAB\}/g, cd.cab).replace(/\{YYYY\}/g, y).replace(/\{YY\}/g, y.slice(2))
      .replace(/\{MM\}/g, m).replace(/\{N(\d)\}/g, (_, w) => String(n).padStart(+w, '0')).replace(/\{N\}/g, String(n));
  }
  function seqScope(type, dateISO, doc) {
    const cfg = state.settings.numbering[type] || { reset: 'bulanan' };
    const [y, m] = (dateISO || U.today()).split('-');
    const cd = codesOf(doc);
    const t = cd.sep + type + (/\{CAB\}/.test(cfg.fmt || '') ? '@' + cd.cab : '');
    return cfg.reset === 'tahunan' ? `${t}|${y}` : cfg.reset === 'tidak' ? `${t}|*` : `${t}|${y}-${m}`;
  }
  const NUMBERED = ['invoices', 'payments', 'receipts', 'quotations', 'contracts', 'dunning', 'openingBalances', 'creditNotes', 'refunds', 'expenses', 'purchases', 'supplierPayments', 'stockAdjustments', 'journals'];
  function existingNumbers() {
    const set = new Set();
    NUMBERED.forEach(c => (state[c] || []).forEach(x => x.no && set.add(x.no)));
    (state.usedNumbers || []).forEach(n => set.add(n));
    return set;
  }
  function nextNo(type, dateISO, doc) {
    const scope = seqScope(type, dateISO, doc);
    const used = existingNumbers();
    let n = (state.sequences[scope] || 0) + 1, no = formatNo(type, n, dateISO, doc);
    while (used.has(no)) { n++; no = formatNo(type, n, dateISO, doc); }
    state.sequences[scope] = n;
    state.usedNumbers = state.usedNumbers || [];
    state.usedNumbers.push(no); // nomor yang pernah terbit dicatat permanen
    return no;
  }
  function previewNo(type, dateISO, doc) { return formatNo(type, (state.sequences[seqScope(type, dateISO, doc)] || 0) + 1, dateISO, doc); }

  function nextCode(prefix, counterKey, width = 5) {
    state.counters[counterKey] = (state.counters[counterKey] || 0) + 1;
    return `${prefix}-${String(state.counters[counterKey]).padStart(width, '0')}`;
  }

  // ---------- Riwayat aktivitas ----------
  function log(action, entity, ref, detail = '', changes = null) {
    const u = (typeof Auth !== 'undefined' && Auth.user()) || { username: 'sistem', name: 'Sistem' };
    const entry = { id: U.uid(), at: U.nowISO(), user: u.username, userName: u.name, action, entity, ref: ref || '', detail, changes };
    // Rantai hash: setiap catatan mengunci catatan sebelumnya → pengeditan/penghapusan di file akan terdeteksi
    entry.prev = (state.auditLogs[0] && state.auditLogs[0].h) || '';
    entry.h = Crypto.sha256(entry.prev + '|' + logContent(entry));
    state.auditLogs.unshift(entry);
    if (mode !== 'cloud' && state.auditLogs.length > 5000) state.auditLogs.length = 5000;
  }
  const logContent = (l) => JSON.stringify([l.id, l.at, l.user, l.userName, l.action, l.entity, l.ref, l.detail, l.changes ?? null]);
  function verifyAudit() {
    const L = state.auditLogs, bad = []; let checked = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      const l = L[i]; if (!l.h) continue; checked++;
      if (Crypto.sha256(l.prev + '|' + logContent(l)) !== l.h) bad.push({ l, why: 'Isi catatan telah diubah' });
      const older = L[i + 1];
      if (mode !== 'cloud' && older && older.h && l.prev !== older.h) bad.push({ l, why: 'Ada catatan sebelumnya yang dihapus/diubah urutannya' });
    }
    return { checked, legacy: L.filter(l => !l.h).length, bad };
  }
  // Pemeriksaan keutuhan data transaksi
  function integrityCheck() {
    const out = [], st = state;
    const nos = {}; ['invoices', 'payments', 'receipts'].forEach(c => st[c].forEach(x => { if (!x.no) return; if (nos[x.no]) out.push(`Nomor dokumen ganda: ${x.no}`); nos[x.no] = 1; }));
    st.invoices.filter(i => i.status !== 'draf').forEach(i => {
      const t = Calc.totals(i).total;
      if (t !== i.total) out.push(`Faktur ${i.no}: total tersimpan ${U.rp(i.total)} tidak sama dengan hasil hitung ulang ${U.rp(t)}`);
      if (!st.customers.some(c => c.id === i.customerId)) out.push(`Faktur ${i.no}: pelanggan tidak ditemukan`);
      if (i.status === 'terbit') { const r = Calc.recInv(i); if (r.paid + r.cn > r.total) out.push(`Faktur ${i.no}: pembayaran (${U.rp(r.paid + r.cn)}) melebihi nilai faktur`); }
    });
    st.payments.forEach(p => { if (p.status !== 'batal' && Calc.unallocated(p) < 0) out.push(`Pembayaran ${p.no}: alokasi melebihi nominal`); if (!st.receipts.some(k => k.paymentId === p.id)) out.push(`Pembayaran ${p.no}: kwitansi tidak ditemukan`); });
    st.allocations.forEach(a => { if (!st.payments.some(p => p.id === a.paymentId)) out.push(`Alokasi ${a.id}: pembayaran tidak ditemukan`); if (a.amount <= 0) out.push(`Alokasi ${a.id}: nominal tidak valid`); });
    st.customers.forEach(c => { if (Calc.customerCredit(c.id) < 0) out.push(`Pelanggan ${c.name}: saldo kredit negatif`); });
    return out;
  }
  function diff(before, after, fields) {
    const out = [];
    (fields || Object.keys(after)).forEach(k => {
      if (['items', 'attachment', 'logo', 'signature', 'stamp', 'passHash', 'updatedAt', 'portalToken'].includes(k)) return;
      const a = before ? before[k] : undefined, b = after[k];
      if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ field: k, from: a ?? '', to: b ?? '' });
    });
    return out;
  }

  // ---------- Cadangan ----------
  // Kumpulkan semua referensi lampiran berkas
  function attachmentRefs(data) {
    const refs = [];
    ['invoices', 'payments', 'openingBalances', 'expenses', 'contracts'].forEach(c => (data[c] || []).forEach(x => ['attachment', 'proof'].forEach(k => { if (x[k] && x[k].file) refs.push(x[k].file); })));
    return refs;
  }
  async function exportData(withFiles = true) {
    const payload = JSON.parse(JSON.stringify(state));
    const body = JSON.stringify(payload);
    const checksum = await U.sha256(body);
    const out = { app: 'METHA-PENAGIHAN', format: 1, exportedAt: U.nowISO(), checksum, data: payload };
    if (withFiles && mode === 'folder') {
      out.files = {};
      for (const p of attachmentRefs(payload)) { try { out.files[p] = await U.readDataURL(await Store.readAttachment(p)); } catch { /* berkas hilang */ } }
    }
    return JSON.stringify(out);
  }
  async function verifyBackup(text) {
    const res = { ok: false, errors: [], counts: {} };
    let obj;
    try { obj = JSON.parse(text); } catch { res.errors.push('Berkas bukan JSON yang valid'); return res; }
    if (obj.app !== 'METHA-PENAGIHAN' || !obj.data) { res.errors.push('Berkas bukan cadangan aplikasi ini'); return res; }
    const sum = await U.sha256(JSON.stringify(obj.data));
    if (sum !== obj.checksum) res.errors.push('Checksum tidak cocok — berkas mungkin rusak atau telah diubah');
    COLLECTIONS.forEach(c => { if (!Array.isArray(obj.data[c]) && OPTIONAL.includes(c)) obj.data[c] = []; if (!Array.isArray(obj.data[c])) res.errors.push(`Tabel "${c}" tidak ditemukan`); else res.counts[c] = obj.data[c].length; });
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
  async function restore(obj) {
    if (mode === 'cloud') { const d = JSON.parse(JSON.stringify(obj.data)); delete d.users; await Cloud.replaceState(d, 'Pemulihan dari berkas cadangan'); await Cloud.reload(); return; }
    state = obj.data; migrate();
    if (obj.files && mode === 'folder') {
      for (const [p, dataURL] of Object.entries(obj.files)) {
        try { const blob = await (await fetch(dataURL)).blob(); const np = await Store.saveAttachment(blob, p); ['invoices', 'payments', 'openingBalances', 'expenses', 'contracts'].forEach(c => state[c].forEach(x => ['attachment', 'proof'].forEach(k => { if (x[k] && x[k].file === p) x[k].file = np; }))); } catch (e) { console.warn('Lampiran gagal dipulihkan', p, e); }
      }
    } else if (obj.files) {
      ['invoices', 'payments', 'openingBalances', 'expenses', 'contracts'].forEach(c => state[c].forEach(x => ['attachment', 'proof'].forEach(k => { if (x[k] && x[k].file && obj.files[x[k].file]) { x[k].data = obj.files[x[k].file]; delete x[k].file; } })));
    }
    save();
  }
  function autoBackup(force) {
    if (mode === 'cloud') return; // cadangan online dibuat otomatis oleh server (GitHub Actions)
    if (!state.settings.autoBackup && !force) return;
    if (mode === 'folder') { exportData(false).then(t => Store.backup(t, force ? U.today() + '-manual-' + Date.now().toString(36) : U.today())).catch(e => console.warn('Cadangan gagal', e)); return; }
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
  async function wipe() {
    const keep = state; state = empty(); Seed.minimal(keep);
    if (mode === 'cloud') { const d = JSON.parse(JSON.stringify(state)); delete d.users; await Cloud.replaceState(d, 'Kosongkan data transaksi'); await Cloud.reload(); return; }
    save();
  }
  const storageUsage = () => { if (mode === 'folder') return JSON.stringify(state).length; const s = (localStorage.getItem(KEY) || '').length + (localStorage.getItem(AUTO_KEY) || '').length; return s * 2; };

  return {
    verifyAudit, integrityCheck, startCloud, setCloudState, newEmpty, init, connect, createInFolder, startDemo, leave, pollExternal, get mode() { return mode; },
    save, tx, get, all, log, diff, nextNo, previewNo, nextCode, PERMS, DOC_TYPES, defaultRoles, exportData, verifyBackup, restore, autoBackup, autoBackups, reset, wipe, storageUsage,
    get s() { return state; }, COLLECTIONS,
  };
})();
