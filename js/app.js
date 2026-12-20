/* Kerangka aplikasi: router, tata letak, menu, komponen UI bersama */
'use strict';
const Pages = {};

const ICONS = {
  dash: 'M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  box: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.3 7 12 12l8.7-5M12 22V12',
  tool: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
  doc: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
  inv: 'M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1zM16 8H8M16 12H8M13 16H8',
  repeat: 'm17 1 4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3',
  pay: 'M2 5h20v14H2zM2 10h20M6 15h4',
  rcpt: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  debt: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  open: 'M3 3v18h18M7 14l4-4 4 4 5-5',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  mail: 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6',
  out: 'M12 2v20M5 15l7 7 7-7',
  chart: 'M18 20V10M12 20V4M6 20v-6',
  bell: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  hist: 'M3 3v5h5M3.05 13A9 9 0 1 0 6 5.3L3 8M12 7v5l4 2',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  db: 'M12 8c4.97 0 9-1.34 9-3s-4.03-3-9-3-9 1.34-9 3 4.03 3 9 3zM21 12c0 1.66-4 3-9 3s-9-1.34-9-3M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5', plus: 'M12 5v14M5 12h14', chev: 'M15 18l-6-6 6-6', user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  menu: 'M3 12h18M3 6h18M3 18h18', moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42',
  approve: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  bank: 'M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3',
  truck: 'M1 4h14v12H1zM15 9h4l3 3v4h-7M5.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM18.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  store: 'M3 9l1.5-5h15L21 9M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 13v8h14v-8M10 21v-5h4v5',
  stack: 'M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5',
  book: 'M4 4a2 2 0 0 1 2-2h14v18H6a2 2 0 0 0-2 2zM4 20V4M8 6h8M8 10h8',
  building: 'M4 21V3h11v18M15 9h5v12M8 7h3M8 11h3M8 15h3M2 21h20',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  wa: 'M3 21l1.7-5A9 9 0 1 1 8 19.3zM9 9.5c0 3 2.5 5.5 5.5 5.5l1.5-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
  play: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM10 8l6 4-6 4z',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
};
const icon = (n, size = 18) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[n] || ''}"/></svg>`;

// Mode sederhana: menu samping hanya berisi pekerjaan inti (bisa dimatikan dengan satu klik)
const SIMPLE_MENU = ['dasbor', 'notifikasi', 'persetujuan', 'bantuan', 'pelanggan', 'barang', 'jasa', 'faktur', 'pembayaran', 'kwitansi', 'piutang', 'laporan', 'pengaturan'];
const isSimple = () => { try { return localStorage.getItem('metha_simple') !== '0'; } catch { return true; } };
const setSimple = (v) => { try { localStorage.setItem('metha_simple', v ? '1' : '0'); } catch { /* */ } };
// Gambar JPG (tidak bisa transparan) di identitas perusahaan diubah otomatis menjadi PNG tanpa latar putih
let whiteFixed = false;
async function fixWhiteImages() {
  if (whiteFixed || !DB.s || !Auth.can('settings.manage')) return;
  whiteFixed = true;
  // Logo baru CV. METHA (versi 2): logo lama yang pernah diunggah diganti logo bawaan baru, sekali saja
  if (DB.s.settings.logoV !== 2) {
    DB.tx(st => { st.settings.logoV = 2; if (st.settings.company.logo) { st.settings.company.logo = null; DB.log('Ubah', 'Pengaturan', 'logo', 'Diganti logo baru CV. METHA'); } });
    whiteFixed = false; App.render(); return;
  }
  const targets = [...[DB.s.settings.company], ...(DB.s.companies || [])];
  let changed = false;
  for (const co of targets) for (const k of ['logo', 'signature', 'stamp']) {
    const v = co[k];
    if (typeof v !== 'string' || !/^data:image\/(jpe?g|webp|bmp)/i.test(v)) continue;
    const png = await U.clearWhite(v, k === 'logo' ? 'flood' : 'all');
    if (png && png !== v) { changed = true; DB.tx(() => { co[k] = png; DB.log('Ubah', 'Pengaturan', k, 'Latar putih gambar dihapus otomatis'); }); }
  }
  App.render();
}
const MENU = [
  ['Utama', [['dasbor', 'Dasbor', 'dash', 'dashboard.view'], ['notifikasi', 'Notifikasi', 'bell'], ['persetujuan', 'Persetujuan', 'approve', '_approval'], ['bantuan', 'Bantuan & Tutorial', 'help']]],
  ['Data Master', [['pelanggan', 'Data Pelanggan', 'users'], ['barang', 'Data Barang', 'box'], ['jasa', 'Data Jasa', 'tool'], ['kontrak', 'Data Kontrak', 'file'], ['impor', 'Impor Excel', 'out', 'customer.add']]],
  ['Penagihan', [['penawaran', 'Penawaran Harga', 'doc'], ['faktur', 'Faktur Penagihan', 'inv'], ['berkala', 'Penagihan Berkala', 'repeat'], ['pembayaran', 'Pembayaran', 'pay'], ['kwitansi', 'Kwitansi', 'rcpt'], ['rekonsiliasi', 'Rekonsiliasi Bank', 'bank', 'payment.record']]],
  ['Piutang', [['piutang', 'Piutang Pelanggan', 'debt'], ['saldo-awal', 'Saldo Awal Piutang', 'open'], ['umur-piutang', 'Umur Piutang', 'clock'], ['surat-penagihan', 'Surat Penagihan', 'mail']]],
  ['Pembelian & Stok', [['pemasok', 'Data Pemasok', 'store', 'purchase.manage'], ['pembelian', 'Pembelian', 'truck', 'purchase.manage'], ['utang', 'Utang Usaha', 'debt', 'purchase.manage'], ['persediaan', 'Persediaan', 'stack']]],
  ['Keuangan', [['pengeluaran', 'Pengeluaran', 'out', 'expense.record'], ['akuntansi', 'Akuntansi', 'book', 'accounting.view'], ['laporan', 'Laporan', 'chart', 'report.view']]],
  ['Sistem', [['pengguna', 'Manajemen Pengguna', 'shield', 'user.manage'], ['riwayat', 'Riwayat Aktivitas', 'hist', 'audit.view'], ['pengaturan', 'Pengaturan', 'gear', 'settings.manage'], ['cadangan', 'Cadangan Database', 'db', 'backup.manage']]],
];

/* ---------- Komponen UI bersama ---------- */
const UI = (() => {
  const e = U.esc;
  const head = (title, sub = '', actions = '') => `<div class="page-head"><div><h1>${e(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="actions">${actions}</div></div>`;
  const deny = () => `<div class="card"><div class="empty">🔒 Anda tidak memiliki hak akses ke halaman ini.</div></div>`;

  // Tabel data dengan pencarian, urutan & halaman
  function dataTable(el, cfg) {
    const st = { q: '', page: 0, size: cfg.pageSize || 15, sort: cfg.sort || null, dir: cfg.dir || -1 };
    function rows() {
      let r = cfg.rows();
      if (st.q && cfg.search) { const q = st.q.toLowerCase(); r = r.filter(x => cfg.search(x).toLowerCase().includes(q)); }
      if (st.sort !== null) { const col = cfg.columns[st.sort]; const f = col.sortVal || (x => col.render(x)); r = r.slice().sort((a, b) => { const A = f(a), B = f(b); return (A > B ? 1 : A < B ? -1 : 0) * st.dir; }); }
      return r;
    }
    function draw() {
      const all = rows(), pages = Math.max(1, Math.ceil(all.length / st.size));
      if (st.page >= pages) st.page = pages - 1;
      const slice = all.slice(st.page * st.size, st.page * st.size + st.size);
      const th = cfg.columns.map((c, i) => `<th class="${c.num ? 'num' : ''}" ${c.sortVal || c.sortable ? `data-s="${i}" style="cursor:pointer"` : ''}>${e(c.label)}${st.sort === i ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('');
      const body = slice.map(x => `<tr ${cfg.rowAttr ? cfg.rowAttr(x) : ''} ${cfg.rowHref ? `data-href="${cfg.rowHref(x)}" class="clickable"` : ''}>${cfg.columns.map(c => `<td class="${c.num ? 'num' : ''} ${c.cls || ''}">${c.render(x)}</td>`).join('')}</tr>`).join('');
      const foot = cfg.footer ? `<tfoot>${cfg.footer(all)}</tfoot>` : '';
      U.$('.dt-body', el).innerHTML = all.length ? `<div class="table-wrap"><table class="tbl"><thead><tr>${th}</tr></thead><tbody>${body}</tbody>${foot}</table></div>` : `<div class="empty"><div class="ill">${icon(cfg.emptyIcon || 'doc', 28)}</div><b>${st.q ? 'Tidak ada yang cocok' : (cfg.empty || 'Belum ada data')}</b>${st.q ? 'Coba kata pencarian lain.' : (cfg.emptyHint || '')}${!st.q && cfg.emptyAction ? `<div><button class="btn primary" type="button" data-empty-act>${U.esc(cfg.emptyAction)}</button></div>` : ''}</div>`;
      U.$('.dt-pg', el).innerHTML = all.length > st.size ? `<span class="muted small">${st.page * st.size + 1}–${Math.min(all.length, (st.page + 1) * st.size)} dari ${all.length}</span>
        <button class="btn sm" data-p="-1" ${st.page === 0 ? 'disabled' : ''}>‹ Sebelumnya</button><button class="btn sm" data-p="1" ${st.page >= pages - 1 ? 'disabled' : ''}>Berikutnya ›</button>` : (all.length ? `<span class="muted small">${all.length} data</span>` : '');
      U.$$('th[data-s]', el).forEach(t => t.onclick = () => { const i = +t.dataset.s; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; draw(); });
      U.$$('[data-p]', el).forEach(b => b.onclick = () => { st.page += +b.dataset.p; draw(); });
      U.$$('tr[data-href]', el).forEach(tr => tr.addEventListener('click', (ev) => { if (ev.target.closest('a,button,input,select,label')) return; App.go(tr.dataset.href); }));
      const ea = U.$('[data-empty-act]', el); if (ea && cfg.onEmptyAction) ea.onclick = cfg.onEmptyAction;
      cfg.after && cfg.after(U.$('.dt-body', el));
    }
    el.innerHTML = `${cfg.search ? `<div class="toolbar">${cfg.toolbar || ''}<input class="input search dt-q" placeholder="${e(cfg.placeholder || 'Cari…')}" type="search"></div>` : (cfg.toolbar ? `<div class="toolbar">${cfg.toolbar}</div>` : '')}
      <div class="card"><div class="dt-body"></div><div class="dt-pg" style="display:flex;gap:8px;align-items:center;justify-content:flex-end;padding:10px 12px"></div></div>`;
    const q = U.$('.dt-q', el); if (q) q.oninput = U.debounce(() => { st.q = q.value; st.page = 0; draw(); }, 200);
    draw();
    return { redraw: draw };
  }

  const custOptions = (sel, onlyActive = true, empty = '— Pilih pelanggan —') => U.opt(DB.s.customers.filter(c => !onlyActive || c.status === 'Aktif' || c.id === sel).sort(U.by('name', 1)), sel, 'id', c => `${c.name} (${c.code})`, empty);
  const bankOptions = (sel) => U.opt(DB.s.bankAccounts.filter(b => b.active), sel, 'id', b => b.cash ? b.bank : `${b.bank} — ${b.number}`, '— Pilih rekening —');
  const taxOptions = (sel) => U.opt(DB.s.settings.taxes, sel ?? DB.s.settings.defaultTaxId, 'id', t => t.name);

  // Editor baris barang/jasa + ringkasan total (dipakai faktur, penawaran, kontrak, berkala)
  function itemsEditor(el, doc, opts = {}) {
    const prods = DB.s.products.filter(p => p.status === 'Aktif');
    const items = (doc.items && doc.items.length ? doc.items : [{ desc: '', qty: 1, unit: 'unit', price: 0, discType: 'Rp', disc: 0 }]).map(x => ({ ...x }));
    const st = { disc: doc.disc || 0, discType: doc.discType || 'Rp', taxId: doc.taxId ?? DB.s.settings.defaultTaxId, extraFee: doc.extraFee || 0, extraLabel: doc.extraLabel || '' };
    const taxRate = () => (DB.s.settings.taxes.find(t => t.id === st.taxId) || { rate: 0 }).rate;
    const dl = `dl-${U.uid().slice(0, 6)}`;
    // Tampilan ringkas: kolom potongan & biaya tambahan disembunyikan sampai dibutuhkan
    let more = !opts.compact || items.some(it => U.num(it.disc) > 0) || U.num(st.disc) > 0 || U.toInt(st.extraFee) > 0;
    function rowHTML(it, i) {
      return `<tr data-i="${i}">
        <td style="min-width:240px"><input class="input" list="${dl}" data-f="desc" value="${e(it.desc)}" placeholder="Ketik / pilih barang atau jasa"></td>
        <td class="w-qty"><input class="input num" data-f="qty" type="number" min="0" step="any" value="${e(it.qty)}"></td>
        <td class="w-unit"><input class="input" data-f="unit" value="${e(it.unit)}"></td>
        <td class="w-price"><input class="input num" data-f="price" inputmode="numeric" value="${U.fmtN(it.price)}"></td>
        ${opts.noLineDisc || !more ? '' : `<td class="w-disc"><div style="display:flex;gap:4px"><select class="input" data-f="discType" style="width:58px;padding:4px"><option ${it.discType !== '%' ? 'selected' : ''}>Rp</option><option ${it.discType === '%' ? 'selected' : ''}>%</option></select><input class="input num" data-f="disc" value="${it.discType === '%' ? e(it.disc) : U.fmtN(it.disc)}"></div></td>`}
        <td class="num bold" data-net style="padding-top:14px;white-space:nowrap"></td>
        <td><button class="btn ghost sm" data-del type="button" title="Hapus baris">✕</button></td></tr>`;
    }
    function draw() {
      el.innerHTML = `<datalist id="${dl}">${prods.map(p => `<option value="${e(p.name)}">${e(p.code)} · ${U.rp(p[opts.priceField || 'price'] || 0)} / ${e(p.unit)}${opts.showStock && typeof Ops !== 'undefined' && Ops.tracked(p) ? ` · stok ${U.fmtN(Ops.stockOf(p.id))}` : ''}</option>`).join('')}</datalist>
        <div class="table-wrap"><table class="tbl items-tbl"><thead><tr><th>Uraian barang/jasa</th><th class="num">Jumlah</th><th>Satuan</th><th class="num">Harga satuan</th>${opts.noLineDisc || !more ? '' : '<th>Potongan</th>'}<th class="num">Total</th><th></th></tr></thead>
        <tbody>${items.map(rowHTML).join('')}</tbody></table></div>
        <button class="btn sm" data-add type="button" style="margin-top:8px">+ Tambah baris</button>${more ? '' : ' <button class="btn sm ghost" data-more type="button" style="margin-top:8px">+ Potongan / biaya tambahan</button>'}
        ${opts.noSummary ? '' : `<div class="grid g2" style="margin-top:14px;align-items:start">
          <div class="form-grid">
            ${opts.noGlobalDisc || !more ? '' : `<div class="field"><label>Potongan harga faktur</label><div style="display:flex;gap:4px"><select class="input" data-g="discType" style="width:64px"><option ${st.discType !== '%' ? 'selected' : ''}>Rp</option><option ${st.discType === '%' ? 'selected' : ''}>%</option></select><input class="input num" data-g="disc" value="${st.discType === '%' ? e(st.disc) : U.fmtN(st.disc)}"></div></div>`}
            <div class="field"><label>Pajak</label><select class="input" data-g="taxId">${taxOptions(st.taxId)}</select></div>
            ${opts.noExtra || !more ? '' : `<div class="field"><label>Biaya tambahan</label><input class="input num" data-g="extraFee" value="${U.fmtN(st.extraFee)}"></div>
            <div class="field"><label>Keterangan biaya tambahan</label><input class="input" data-g="extraLabel" value="${e(st.extraLabel)}" placeholder="mis. Ongkos kirim"></div>`}
          </div>
          <div class="summary-box sum-out"></div></div>`}`;
      U.$$('tbody tr', el).forEach(tr => {
        const i = +tr.dataset.i;
        U.$$('[data-f]', tr).forEach(inp => {
          inp.addEventListener('input', () => {
            const f = inp.dataset.f;
            if (f === 'desc') {
              items[i].desc = inp.value;
              const p = prods.find(x => x.name === inp.value);
              if (p) { const pr = U.toInt(p[opts.priceField || 'price']); items[i].productId = p.id; items[i].unit = p.unit; items[i].price = pr; U.$('[data-f=unit]', tr).value = p.unit; U.$('[data-f=price]', tr).value = U.fmtN(pr); if (p.taxId && !opts.keepTax && items.length === 1) { st.taxId = p.taxId; const ts = U.$('[data-g=taxId]', el); if (ts) ts.value = p.taxId; } }
              else items[i].productId = '';
            } else if (f === 'price') items[i].price = U.toInt(inp.value);
            else if (f === 'disc') items[i].disc = items[i].discType === '%' ? Math.min(100, U.num(inp.value)) : U.toInt(inp.value);
            else if (f === 'qty') items[i].qty = U.num(inp.value);
            else items[i][f] = inp.value;
            calc();
          });
          if (['price', 'disc'].includes(inp.dataset.f)) inp.addEventListener('blur', () => { if (inp.dataset.f === 'price' || items[i].discType !== '%') inp.value = U.fmtN(U.toInt(inp.value)); });
        });
        U.$('[data-del]', tr).onclick = () => { items.splice(i, 1); if (!items.length) items.push({ desc: '', qty: 1, unit: 'unit', price: 0, discType: 'Rp', disc: 0 }); draw(); };
      });
      const mb = U.$('[data-more]', el); if (mb) mb.onclick = () => { more = true; draw(); };
      U.$('[data-add]', el).onclick = () => { items.push({ desc: '', qty: 1, unit: 'unit', price: 0, discType: 'Rp', disc: 0 }); draw(); U.$$('tbody tr:last-child [data-f=desc]', el)[0]?.focus(); };
      U.$$('[data-g]', el).forEach(inp => {
        const f = inp.dataset.g;
        inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
          if (f === 'disc') st.disc = st.discType === '%' ? Math.min(100, U.num(inp.value)) : U.toInt(inp.value);
          else if (f === 'extraFee') st.extraFee = U.toInt(inp.value);
          else st[f] = inp.value;
          calc();
        });
        if (f === 'extraFee' || f === 'disc') inp.addEventListener('blur', () => { if (f === 'extraFee' || st.discType !== '%') inp.value = U.fmtN(U.toInt(inp.value)); });
      });
      calc();
    }
    function value() { return { items: items.map(x => ({ ...x })), disc: st.disc, discType: st.discType, taxId: st.taxId, taxRate: taxRate(), extraFee: st.extraFee, extraLabel: st.extraLabel }; }
    function calc() {
      const t = Calc.totals(value());
      U.$$('tbody tr', el).forEach((tr, i) => { U.$('[data-net]', tr).textContent = U.rp(t.lines[i]?.net || 0); });
      const out = U.$('.sum-out', el);
      if (out) out.innerHTML = `<div class="r"><span>Subtotal</span><span>${U.rp(t.gross)}</span></div>
        ${t.discount ? `<div class="r"><span>Potongan</span><span>- ${U.rp(t.discount)}</span></div>` : ''}
        <div class="r"><span>Pajak (${taxRate()}%)</span><span>${U.rp(t.tax)}</span></div>
        ${t.extra ? `<div class="r"><span>Biaya tambahan</span><span>${U.rp(t.extra)}</span></div>` : ''}
        <div class="r total"><span>Total</span><span>${U.rp(t.total)}</span></div>
        <div class="hint" style="margin-top:6px"><i>${e(U.terbilang(t.total))}</i></div>`;
      opts.onChange && opts.onChange(t);
    }
    draw();
    return { value, totals: () => Calc.totals(value()) };
  }

  // Pilihan perusahaan & cabang di formulir (muncul bila ada lebih dari satu perusahaan / ada cabang)
  function scopeFields(doc = {}) {
    if (typeof Ops === 'undefined' || !Ops.multi()) return '';
    const d = doc.id ? doc : { ...Ops.defaults(), ...Object.fromEntries(Object.entries(doc).filter(([, v]) => v)) };
    const cos = Ops.companies(), brs = DB.s.branches.filter(b => b.status !== 'Nonaktif' || b.id === d.branchId);
    const lock = !!(Auth.user() || {}).branchId;
    return (cos.length > 1 ? `<div class="field"><label>Perusahaan</label><select class="input" name="companyId" data-sc-co ${lock ? 'disabled' : ''}>${cos.map(c => { const v = c.main ? '' : c.id; return `<option value="${v}" ${(d.companyId || '') === v ? 'selected' : ''}>${e(c.name)}</option>`; }).join('')}</select></div>` : '')
      + (brs.length ? `<div class="field"><label>Cabang</label><select class="input" name="branchId" data-sc-br ${lock ? 'disabled' : ''}><option value="">Kantor pusat</option>${brs.map(b => `<option value="${b.id}" data-co="${b.companyId || ''}" ${d.branchId === b.id ? 'selected' : ''}>${e(b.name)}</option>`).join('')}</select></div>` : '')
      + (lock ? `<input type="hidden" name="companyId" value="${e(d.companyId || '')}"><input type="hidden" name="branchId" value="${e(d.branchId || '')}">` : '');
  }
  function bindScope(root) {
    const co = U.$('[data-sc-co]', root), br = U.$('[data-sc-br]', root);
    if (br) br.addEventListener('change', () => { const o = br.selectedOptions[0]; if (co && o && o.value) co.value = o.dataset.co || ''; });
    if (co && br) co.addEventListener('change', () => { const o = br.selectedOptions[0]; if (o && o.value && (o.dataset.co || '') !== co.value) br.value = ''; });
  }
  const pill = (txt, cls = 'b-gold') => `<span class="badge ${cls}">${U.esc(txt)}</span>`;
  const kpi = (label, val, sub = '', cls = '') => `<div class="card kpi ${cls}"><div class="lbl">${label}</div><div class="val">${val}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
  const ask = (msg) => U.prompt(msg, 'Alasan', 'Tuliskan alasan…');

  function showRecovery(code, msg) {
    const co = DB.s ? DB.s.settings.company.name : 'CV. METHA';
    const text = `KODE PEMULIHAN ADMINISTRATOR\n${co} — Sistem Manajemen Penagihan\n\n${code}\n\nDibuat: ${U.nowWita()} WITA\nSimpan di tempat aman (dicetak / brankas). Kode ini dapat mengatur ulang kata sandi administrator.`;
    U.modal({ title: 'Kode pemulihan administrator', size: 'sm', sticky: true,
      body: `<p style="margin-top:0">${msg}</p><div style="font-family:ui-monospace,Consolas,monospace;font-size:20px;font-weight:700;text-align:center;padding:16px;border:2px dashed var(--gold);border-radius:10px;letter-spacing:1px;background:var(--gold-soft)">${U.esc(code)}</div>
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" type="button" id="rc-dl">⬇️ Unduh (.txt)</button><button class="btn" type="button" id="rc-copy">Salin</button></div>
        <label class="check" style="margin-top:14px"><input type="checkbox" id="rc-ok"> Saya sudah menyimpan kode ini di tempat aman</label>`,
      onOpen: (m) => { U.$('#rc-dl', m).onclick = () => U.download('kode-pemulihan-metha.txt', text, 'text/plain'); U.$('#rc-copy', m).onclick = () => navigator.clipboard.writeText(code).then(() => U.toast('Disalin', 'ok')); },
      buttons: [{ label: 'Selesai', cls: 'primary', onClick: (m) => { if (!U.$('#rc-ok', m).checked) { U.toast('Centang konfirmasi bahwa kode sudah disimpan', 'err'); return false; } } }] });
  }

  return { showRecovery, head, deny, dataTable, custOptions, bankOptions, taxOptions, itemsEditor, pill, kpi, ask, scopeFields, bindScope };
})();


/* ---------- Palet pencarian (Ctrl+K): menu, aksi, pelanggan, faktur, pembayaran ---------- */
const Palette = (() => {
  const e = U.esc;
  function items(q) {
    q = q.trim().toLowerCase();
    const out = [];
    const has = (...t) => !q || t.join(' ').toLowerCase().includes(q);
    const acts = [['Buat faktur baru', '#/faktur/baru', 'inv', 'invoice.draft'], ['Catat pembayaran', '#/pembayaran?baru=1', 'pay', 'payment.record'], ['Tambah pelanggan', '#/pelanggan?baru=1', 'users', 'customer.add'],
      ['Buat penawaran harga', '#/penawaran?baru=1', 'doc', 'invoice.draft'], ['Catat pengeluaran', '#/pengeluaran?baru=1', 'out', 'expense.record'], ['Buat surat penagihan', '#/surat-penagihan?baru=', 'mail', 'invoice.draft'], ['Impor data dari Excel', '#/impor', 'out', 'customer.add']];
    acts.filter(a => Auth.can(a[3]) && has(a[0], 'buat tambah catat')).forEach(a => out.push({ g: 'Buat baru', t: a[0], h: a[1], ic: 'plus' }));
    if (q) {
      DB.s.customers.filter(c => has(c.name, c.code, c.pic, c.institution)).slice(0, 6).forEach(c => { const S = Calc.customerSummary(c.id); out.push({ g: 'Pelanggan', t: c.name, s: `${c.code} · ${c.type}`, r: S.saldo ? 'Utang ' + U.rp(S.saldo) : 'Tidak ada utang', h: '#/pelanggan/' + c.id, ic: 'users' }); });
      DB.s.invoices.filter(i => has(i.no || i.draftNo, Svc.custName(i.customerId), i.period || '')).slice(0, 6).forEach(i => out.push({ g: 'Faktur', t: i.no || i.draftNo, s: Svc.custName(i.customerId), r: U.rp(i.total), h: '#/faktur/' + i.id, ic: 'inv' }));
      DB.s.payments.filter(p => has(p.no, p.ref, Svc.custName(p.customerId))).slice(0, 4).forEach(p => out.push({ g: 'Pembayaran', t: p.no, s: Svc.custName(p.customerId), r: U.rp(p.amount), h: '#/pembayaran/' + p.id, ic: 'pay' }));
    }
    MENU.forEach(([grp, list]) => list.filter(m => (!m[3] || m[3] === '_approval' || Auth.can(m[3])) && has(m[1], grp)).forEach(m => out.push({ g: 'Buka menu', t: m[1], s: grp, h: '#/' + m[0], ic: m[2] })));
    return out;
  }
  function open(initial = '', mode) {
    if (!Auth.user()) return;
    document.querySelectorAll('.modal-bg.pal-bg').forEach(x => x.remove());
    const bg = document.createElement('div'); bg.className = 'modal-bg pal-bg';
    bg.innerHTML = `<div class="modal palette" role="dialog" aria-modal="true" aria-label="Pencarian"><div class="pal-in">${icon('search', 18)}<input type="text" placeholder="${mode === 'buat' ? 'Apa yang ingin dibuat?' : 'Ketik nama pelanggan, nomor faktur, atau menu…'}" aria-label="Cari"></div><div class="pal-list"></div>
      <div class="pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> pilih</span><span><kbd>Enter</kbd> buka</span><span><kbd>Esc</kbd> tutup</span></div></div>`;
    document.body.appendChild(bg);
    const inp = bg.querySelector('input'), list = bg.querySelector('.pal-list');
    let res = [], sel = 0;
    const close = () => { bg.remove(); document.removeEventListener('keydown', key, true); };
    const go = (i) => { const it = res[i]; if (!it) return; close(); App.go(it.h); };
    function draw() {
      res = items(inp.value); if (mode === 'buat' && !inp.value) res = res.filter(r => r.g === 'Buat baru');
      if (sel >= res.length) sel = 0;
      let g = '';
      list.innerHTML = res.length ? res.map((r, i) => `${r.g !== g ? `<div class="pal-group">${(g = r.g)}</div>` : ''}<div class="pal-item ${i === sel ? 'sel' : ''}" data-i="${i}">${icon(r.ic, 18)}<div style="min-width:0"><div class="pt">${e(r.t)}</div>${r.s ? `<div class="ps">${e(r.s)}</div>` : ''}</div>${r.r ? `<span class="pr">${e(r.r)}</span>` : ''}</div>`).join('')
        : `<div class="empty"><b>Tidak ditemukan</b>Coba kata lain, misalnya nama pelanggan atau sebagian nomor faktur.</div>`;
      list.querySelectorAll('.pal-item').forEach(el => { el.onclick = () => go(+el.dataset.i); el.onmousemove = () => { if (sel !== +el.dataset.i) { sel = +el.dataset.i; list.querySelectorAll('.pal-item').forEach(x => x.classList.toggle('sel', +x.dataset.i === sel)); } }; });
    }
    function key(ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); close(); }
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + res.length) % Math.max(1, res.length); draw(); list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }); }
      else if (ev.key === 'Enter') { ev.preventDefault(); go(sel); }
    }
    document.addEventListener('keydown', key, true);
    bg.addEventListener('mousedown', (ev) => { if (ev.target === bg) close(); });
    inp.value = initial; inp.oninput = () => { sel = 0; draw(); };
    draw(); setTimeout(() => inp.focus(), 20);
  }
  document.addEventListener('keydown', (ev) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); open(); }
    else if (ev.key === '/' && !typing && !document.querySelector('.modal-bg')) { ev.preventDefault(); open(); }
  });
  return { open };
})();

/* ---------- Kolom pilih yang bisa diketik: otomatis untuk <select> dengan banyak pilihan ---------- */
const SearchSelect = (() => {
  const MIN = 9;
  function enhance(sel) {
    if (sel.dataset.ss || sel.multiple || sel.options.length < MIN || !sel.classList.contains('input')) return;
    sel.dataset.ss = '1';
    const wrap = document.createElement('div'); wrap.className = 'ss'; wrap.style.cssText = sel.style.cssText;
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel);
    sel.style.cssText = 'position:absolute;opacity:0;pointer-events:none;width:1px;height:1px';
    sel.tabIndex = -1;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'input ss-btn'; btn.setAttribute('aria-haspopup', 'listbox');
    wrap.appendChild(btn);
    const label = () => { const o = sel.options[sel.selectedIndex]; const ph = !o || (!o.value && /^—/.test(o.text.trim())); btn.innerHTML = `<span class="${ph ? 'ph' : ''}">${U.esc(o ? o.text : '')}</span>`; };
    label();
    sel.addEventListener('change', label);
    new MutationObserver(label).observe(sel, { childList: true });
    let pop = null;
    const close = () => { if (pop) { pop.remove(); pop = null; document.removeEventListener('mousedown', outside, true); } };
    const outside = (ev) => { if (!wrap.contains(ev.target)) close(); };
    btn.onclick = () => {
      if (pop) return close();
      pop = document.createElement('div'); pop.className = 'ss-pop';
      pop.innerHTML = '<input type="text" placeholder="Ketik untuk mencari…" aria-label="Cari pilihan"><div class="ss-list" role="listbox"></div>';
      wrap.appendChild(pop);
      const q = pop.querySelector('input'), list = pop.querySelector('.ss-list');
      let opts = [], hi = 0;
      const draw = () => {
        const t = q.value.trim().toLowerCase();
        opts = Array.from(sel.options).map((o, i) => ({ i, v: o.value, t: o.text })).filter(o => !t || o.t.toLowerCase().includes(t));
        hi = Math.min(hi, Math.max(0, opts.length - 1));
        list.innerHTML = opts.length ? opts.map((o, k) => `<div class="ss-opt ${k === hi ? 'sel' : ''} ${o.i === sel.selectedIndex ? 'cur' : ''}" data-k="${k}" role="option">${U.esc(o.t)}</div>`).join('') : '<div class="ss-none">Tidak ada yang cocok</div>';
        list.querySelectorAll('.ss-opt').forEach(el => el.onmousedown = (ev) => { ev.preventDefault(); pick(+el.dataset.k); });
      };
      const pick = (k) => { const o = opts[k]; if (!o) return; sel.selectedIndex = o.i; sel.dispatchEvent(new Event('change', { bubbles: true })); sel.dispatchEvent(new Event('input', { bubbles: true })); close(); btn.focus(); };
      q.oninput = () => { hi = 0; draw(); };
      q.onkeydown = (ev) => {
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); hi = Math.max(0, Math.min(opts.length - 1, hi + (ev.key === 'ArrowDown' ? 1 : -1))); draw(); list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }); }
        else if (ev.key === 'Enter') { ev.preventDefault(); pick(hi); }
        else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); btn.focus(); }
      };
      draw(); q.focus();
      document.addEventListener('mousedown', outside, true);
    };
    btn.onkeydown = (ev) => { if (ev.key.length === 1 || ev.key === 'ArrowDown') { if (!pop) btn.click(); } };
  }
  const scan = (root) => root.querySelectorAll && root.querySelectorAll('select.input').forEach(enhance);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.tagName === 'SELECT') enhance(n); else scan(n); } }))).observe(document.documentElement, { childList: true, subtree: true });
  return { enhance };
})();

/* ---------- Aplikasi ---------- */
const App = (() => {
  let charts = [];
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    return { parts, query: Object.fromEntries(new URLSearchParams(qs || '')) };
  }
  const go = (h) => { if (location.hash === h) render(); else location.hash = h; };
  function applyTheme() { document.documentElement.dataset.theme = (localStorage.getItem('metha_theme') || (DB.s ? DB.s.settings.theme : 'light')) === 'dark' ? 'dark' : 'light'; }
  function destroyCharts() { charts.forEach(c => { try { c.destroy(); } catch { } }); charts = []; }
  const chart = (canvas, cfg) => { const c = new Chart(canvas, cfg); charts.push(c); return c; };

  function render() {
    destroyCharts(); applyTheme();
    document.querySelectorAll('.modal-bg').forEach(m => m.remove());
    const { parts, query } = parse();
    const root = document.getElementById('app');
    if (parts[0] === 'verifikasi') { root.innerHTML = `<div style="max-width:720px;margin:40px auto;padding:16px">${Pages.verifikasi.render(query)}</div>`; return; }
    if (parts[0] === 'portal') { root.innerHTML = `<div style="max-width:860px;margin:0 auto;padding:16px" id="page"></div>`; Pages.portal.render(U.$('#page'), query); return; }
    if (dbState === 'cloud') { root.innerHTML = '<div class="empty" style="padding-top:30vh"><b>Menghubungkan ke server…</b></div>'; return; }
    if (dbState === 'cloud-login') return renderCloudLogin(root);
    if (dbState !== 'ready') return renderSetup(root);
    if (!Auth.user()) return renderLogin(root);
    if (!parts.length || parts[0] === 'masuk') return go(Auth.can('dashboard.view') ? '#/dasbor' : '#/faktur');
    const name = parts[0];
    const page = Pages[name];
    const u = Auth.user();
    const simple = isSimple();
    const notifCount = Pages.notifikasi ? Pages.notifikasi.unread() : 0;
    const apCount = Pages._approval && Svc.isApprover() ? Pages._approval.pendingCount() : 0;
    const co = DB.s.settings.company;
    const mini = localStorage.getItem('metha_mini') === '1';
    const creates = [
      ['#/faktur/baru', 'Faktur', 'Tagihan baru untuk pelanggan', 'inv', 'invoice.draft'],
      ['#/pembayaran?baru=1', 'Pembayaran', 'Catat uang yang diterima', 'pay', 'payment.record'],
      ['#/pelanggan?baru=1', 'Pelanggan', 'Tambah data pelanggan', 'users', 'customer.add'],
      ['#/penawaran?baru=1', 'Penawaran harga', 'Surat penawaran (SPH)', 'doc', 'invoice.draft'],
      ['#/pengeluaran?baru=1', 'Pengeluaran', 'Biaya operasional', 'out', 'expense.record'],
      ['#/pembelian/baru', 'Pembelian', 'Barang/jasa dari pemasok', 'truck', 'purchase.manage'],
    ].filter(x => Auth.can(x[4]));
    root.innerHTML = `<div class="app ${mini ? 'mini' : ''}">
      <aside class="sidebar" aria-label="Menu utama"><div class="brand"><div class="brand-mark"><div class="logo has-img">${U.logoImg(co.logo)}</div><div>${U.esc(co.name)}<small>Manajemen Penagihan</small></div></div>
          <button class="collapse-btn" id="mini-btn" title="${mini ? 'Lebarkan menu' : 'Ciutkan menu'}" aria-label="Ciutkan menu">${icon(mini ? 'menu' : 'chev', 18)}</button></div>
        <nav class="nav">${MENU.map(([g, items]) => {
          const vis = items.filter(it => (it[3] === '_approval' ? ((DB.s.settings.approval || {}).enabled || DB.s.approvals.length > 0) : (!it[3] || Auth.can(it[3]))) && (!simple || SIMPLE_MENU.includes(it[0]) || it[0] === name));
          return vis.length ? `<div class="nav-group">${g}</div>` + vis.map(([k, l, ic]) => `<a href="#/${k}" class="${k === name ? 'active' : ''}" title="${l}">${icon(ic)}<span>${l}</span>${k === 'notifikasi' && notifCount ? `<span class="count">${notifCount}</span>` : ''}${k === 'persetujuan' && apCount ? `<span class="count">${apCount}</span>` : ''}</a>`).join('') : '';
        }).join('')}
          <button class="nav-mode" id="simple-btn" title="${simple ? 'Tampilkan semua menu' : 'Kembali ke menu inti saja'}">${icon(simple ? 'plus' : 'minus', 16)}<span>${simple ? 'Tampilkan semua menu' : 'Mode sederhana'}</span></button></nav>
        <div class="side-user"><a href="#/profil" class="avatar" title="Profil & kata sandi">${U.initials(u.name)}</a><div class="meta"><b>${U.esc(u.name)}</b><small>${U.esc(Auth.role().name)}</small></div>
          <button class="btn ghost icon-btn" id="logout-btn" title="Keluar" aria-label="Keluar">${icon('logout', 18)}</button></div></aside>
      <div class="backdrop"></div>
      <div class="main">
        <header class="topbar"><button class="btn ghost icon-btn menu-btn" aria-label="Buka menu">${icon('menu', 20)}</button>
          <div class="title">${U.esc(page ? page.title : 'Halaman tidak ditemukan')}</div>
          <button class="search-trigger" id="search-btn" type="button" aria-label="Cari">${icon('search', 17)}<span class="st-txt">Cari pelanggan, faktur, menu…</span><kbd>Ctrl K</kbd></button>
          <div class="spacer"></div>
          ${Ops.multi() ? (() => { const sc = Ops.scope(); const v = sc.b ? 'b:' + sc.b : sc.c ? 'c:' + sc.c : ''; return `<select class="input scope-sel" id="scope-sel" title="Perusahaan / cabang yang ditampilkan"><option value="">Semua perusahaan & cabang</option>${Ops.companies().length > 1 ? Ops.companies().map(c => `<option value="c:${c.id}" ${v === 'c:' + c.id ? 'selected' : ''}>${U.esc(c.name)}</option>`).join('') : ''}${DB.s.branches.filter(b => b.status !== 'Nonaktif').map(b => `<option value="b:${b.id}" ${v === 'b:' + b.id ? 'selected' : ''}>Cabang ${U.esc(b.name)}</option>`).join('')}</select>`; })() : ''}
          ${DB.mode === 'folder' || DB.mode === 'cloud' ? '<span class="save-pill" id="save-status"></span>' : '<a class="badge b-belum" href="#/cadangan" title="Data contoh tersimpan di browser">Mode demo</a>'}
          <span class="muted small" style="white-space:nowrap" id="clock"></span>
          <a href="#/notifikasi" class="btn ghost icon-btn bell" title="Notifikasi" aria-label="Notifikasi">${icon('bell', 19)}${notifCount ? `<span class="n">${notifCount > 99 ? '99+' : notifCount}</span>` : ''}</a>
          <button class="btn ghost icon-btn" id="theme-btn" title="Tema terang/gelap" aria-label="Ganti tema">${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', 19)}</button>
          ${creates.length ? `<div class="create-wrap"><button class="btn gold" id="create-btn" aria-haspopup="true">${icon('plus', 16)}<span class="st-txt">Buat</span></button>
            <div class="create-menu hidden" id="create-menu">${creates.map(c => `<a href="${c[0]}">${icon(c[3], 20)}<div>${c[1]}<small>${c[2]}</small></div></a>`).join('')}</div></div>` : ''}
        </header>
        <main class="content" id="page"></main></div>
      <nav class="bottom-nav" aria-label="Navigasi cepat">
        <a href="#/dasbor" class="${name === 'dasbor' ? 'active' : ''}">${icon('dash', 20)}Dasbor</a>
        <a href="#/faktur" class="${name === 'faktur' ? 'active' : ''}">${icon('inv', 20)}Faktur</a>
        <button type="button" class="plus" id="bn-create">${icon('plus', 20)}Buat</button>
        <a href="#/piutang" class="${name === 'piutang' ? 'active' : ''}">${icon('debt', 20)}Piutang</a>
        <button type="button" id="bn-menu">${icon('menu', 20)}Menu</button>
      </nav></div>`;
    const appEl = U.$('.app');
    U.$('.menu-btn').onclick = () => appEl.classList.toggle('nav-open');
    U.$('#bn-menu').onclick = () => appEl.classList.toggle('nav-open');
    U.$('.backdrop').onclick = () => appEl.classList.remove('nav-open');
    U.$('#mini-btn').onclick = () => { localStorage.setItem('metha_mini', mini ? '0' : '1'); render(); };
    U.$('#logout-btn').onclick = () => { if (typeof Tutorial !== 'undefined') Tutorial.reset(); Auth.logout('Anda telah keluar'); };
    if (typeof Tutorial !== 'undefined') Tutorial.maybeShow();
    fixWhiteImages();
    const ss = U.$('#scope-sel'); if (ss) ss.onchange = () => { const [k, id] = ss.value.split(':'); const b = k === 'b' ? DB.s.branches.find(x => x.id === id) : null; Ops.setScope(k === 'c' ? id : b ? (b.companyId || Ops.MAIN) : '', b ? b.id : ''); render(); };
    U.$('#simple-btn').onclick = () => { setSimple(!simple); render(); U.toast(simple ? 'Semua menu ditampilkan' : 'Mode sederhana: hanya menu inti'); };
    U.$('#theme-btn').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('metha_theme', t); render(); };
    U.$('#search-btn').onclick = () => Palette.open();
    const cb = U.$('#create-btn'), cm = U.$('#create-menu');
    if (cb) { cb.onclick = (ev) => { ev.stopPropagation(); cm.classList.toggle('hidden'); }; document.addEventListener('click', () => cm.classList.add('hidden'), { once: true }); }
    U.$('#bn-create').onclick = () => Palette.open('', 'buat');
    const clk = () => { const c = U.$('#clock'); if (c) c.textContent = U.nowWita().slice(0, 17) + ' WITA'; };
    paintStatus(); clk(); clearInterval(App._clk); App._clk = setInterval(clk, 30000);
    const el = U.$('#page');
    if (!page) { el.innerHTML = `<div class="card"><div class="empty">Halaman tidak ditemukan. <a href="#/dasbor">Kembali ke dasbor</a></div></div>`; return; }
    if (page.perm && !Auth.can(page.perm)) { el.innerHTML = UI.deny(); return; }
    el.classList.remove('page-enter'); void el.offsetWidth; el.classList.add('page-enter');
    try { page.render(el, parts.slice(1), query); }
    catch (err) { console.error(err); el.innerHTML = `<div class="alert danger">Terjadi kesalahan: ${U.esc(err.message)}</div>`; }
    window.scrollTo(0, 0);
  }

  function renderLogin(root) {
    const co = DB.s.settings.company;
    root.innerHTML = `<div class="login-wrap">
      <section class="login-hero">
        <div class="brand-mark"><div class="logo has-img">${U.logoImg(co.logo)}</div><div>${U.esc(co.name)}</div></div>
        <div><h1>Sistem manajemen penagihan</h1>
        <p>Faktur, pembayaran, dan utang pelanggan tercatat di satu tempat. Setiap rupiah bisa ditelusuri asalnya.</p></div>
        <p class="small" style="color:#8597b3">© ${new Date().getFullYear()} ${U.esc(co.name)}, zona waktu WITA</p>
      </section>
      <section class="login-panel"><form class="login-card" id="login-form" autocomplete="on">
        <h2>Masuk</h2><p class="muted" style="margin-top:0">Gunakan akun yang diberikan administrator.</p>
        <div class="field" style="margin-top:18px"><label for="lu">Nama pengguna</label><input class="input" id="lu" name="username" autocomplete="username" required></div>
        <div class="field" style="margin-top:12px"><label for="lp">Kata sandi</label><input class="input" id="lp" name="password" type="password" autocomplete="current-password" required></div>
        <div class="field hidden" id="otp-box" style="margin-top:12px"><label for="lo">Kode verifikasi dua langkah</label><input class="input" id="lo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 digit dari aplikasi Authenticator" style="letter-spacing:4px;font-size:18px;text-align:center"></div>
        <div class="alert danger hidden" id="login-err" style="margin-top:12px"></div>
        <button class="btn primary" style="width:100%;margin-top:16px;padding:11px" type="submit">Masuk</button>
        ${DB.mode === 'folder' ? '<div style="text-align:right;margin-top:8px"><a href="#" id="forgot" class="small">Lupa kata sandi administrator?</a></div>' : ''}
        ${DB.mode === 'demo' ? `<div class="demo-box"><b>Akun demo</b> (segera ganti kata sandinya):<br><code>admin</code> / <code>admin123</code> · <code>direktur</code> / <code>direktur123</code><br><code>keuangan</code> / <code>keuangan123</code> · <code>operator</code> / <code>operator123</code><br><a href="#" id="to-folder">Mulai pakai sungguhan (database di folder) →</a></div>` : `<div class="demo-box">Database: folder <b>${U.esc(Store.folderName)}</b></div>`}
      </form></section></div>`;
    let otpStep = false;
    const done = async () => {
      if (DB.mode === 'folder') { const o = await Store.otherSession(); if (o) U.toast(`Perhatian: database juga sedang dibuka oleh ${o.user} di komputer/jendela lain. Hindari mengubah data bersamaan.`, 'err'); Store.heartbeat(Auth.user().name); }
      Notif.ask();
      const n = Svc.runAllRecurring(); if (n) U.toast(`${n} faktur berkala dibuat otomatis`, 'ok'); go(Auth.can('dashboard.view') ? '#/dasbor' : '#/faktur');
    };
    U.$('#login-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const btn = U.$('#login-form button[type=submit]'); btn.disabled = true; btn.textContent = 'Memeriksa…';
      const err = U.$('#login-err');
      try {
        if (otpStep) await Auth.verify2FA(U.$('#lo').value);
        else await Auth.login(U.$('#lu').value, U.$('#lp').value);
        await done();
      } catch (e) {
        if (e.need2fa) { otpStep = true; U.$('#otp-box').classList.remove('hidden'); U.$('#lu').readOnly = true; U.$('#lp').readOnly = true; err.classList.add('hidden'); btn.disabled = false; btn.textContent = 'Verifikasi & masuk'; U.$('#lo').focus(); return; }
        err.textContent = e.message; err.classList.remove('hidden'); btn.disabled = false; btn.textContent = otpStep ? 'Verifikasi & masuk' : 'Masuk';
      }
    };
    const fg = U.$('#forgot'); if (fg) fg.onclick = (ev) => {
      ev.preventDefault();
      U.modal({ title: 'Pulihkan akun administrator', size: 'sm',
        body: `<p class="muted" style="margin-top:0">Masukkan <b>kode pemulihan</b> yang dicetak/disimpan saat database dibuat. Kata sandi administrator akan diatur ulang dan verifikasi dua langkahnya dimatikan.</p>
          <form class="form-grid" style="grid-template-columns:1fr"><div class="field"><label>Kode pemulihan</label><input class="input" name="code" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" style="letter-spacing:1px"></div>
          <div class="field"><label>Nama pengguna administrator</label><input class="input" name="username"></div>
          <div class="field"><label>Kata sandi baru</label><input class="input" type="password" name="pw" autocomplete="new-password"></div>
          <div class="field"><label>Ulangi kata sandi baru</label><input class="input" type="password" name="pw2" autocomplete="new-password"></div></form>`,
        buttons: [{ label: 'Batal' }, { label: 'Pulihkan', cls: 'primary', onClick: async (m) => {
          const d = U.formData(U.$('form', m));
          if (d.pw !== d.pw2) throw new Error('Konfirmasi kata sandi tidak sama');
          const code = await Auth.recover(d.code, d.username, d.pw);
          setTimeout(() => UI.showRecovery(code, 'Kata sandi berhasil diatur ulang. Kode pemulihan lama tidak berlaku lagi — simpan kode baru ini:'), 0);
        } }] });
    };
    const tf = U.$('#to-folder'); if (tf) tf.onclick = async (ev) => { ev.preventDefault(); await DB.leave(); dbState = await DB.init(); render(); };
    U.$('#lu').focus();
  }

  let dbState = 'loading';
  async function start() {
    applyTheme();
    window.addEventListener('hashchange', render);
    try { dbState = await DB.init(); } catch (e) { console.error(e); dbState = 'error'; App._err = e.message; }
    if (dbState === 'cloud') { render(); try { dbState = (await Auth.cloudRestore()) ? 'ready' : 'cloud-login'; } catch (e) { dbState = 'cloud-login'; } }
    afterReady();
  }
  function toCloudLogin(reason) { dbState = 'cloud-login'; location.hash = '#/masuk'; render(); if (reason) U.toast(reason); }
  function afterReady() {
    if (dbState === 'ready') {
      applyTheme();
      if (DB.mode !== 'cloud') Auth.restore();
      if (Auth.user() && Auth.can('invoice.issue')) { try { Svc.runAllRecurring(); } catch (e) { console.warn(e); } }
      if (!App._poll) {
        App._poll = setInterval(() => DB.pollExternal(), DB.mode === 'cloud' ? 15000 : 20000);
        if (typeof Cloud !== 'undefined') Cloud.onStatus(paintStatus);
        window.addEventListener('beforeunload', (ev) => { if (DB.mode === 'cloud' && !Cloud.idle()) { ev.preventDefault(); ev.returnValue = ''; } });
        setInterval(() => { if (DB.mode === 'folder' && Auth.user()) Store.heartbeat(Auth.user().name); }, 60000);
        Store.onStatus(paintStatus);
        window.addEventListener('beforeunload', (ev) => { if (DB.mode === 'folder' && Store.busy()) { Store.flush(); ev.preventDefault(); ev.returnValue = ''; } });
      }
    }
    render();
  }
  function paintStatus() {
    const el = document.getElementById('save-status'); if (!el) return;
    const st = DB.mode === 'cloud' ? Cloud.status : Store.status;
    const map = { saved: ['● Tersimpan', 'var(--ok)'], saving: ['● Menyimpan…', '#c98a0a'], error: ['● Gagal menyimpan', 'var(--danger)'], conflict: ['● Konflik data', 'var(--danger)'], idle: [DB.mode === 'cloud' ? '● Online' : '● Terhubung', 'var(--ok)'] };
    const [t, c] = map[st] || map.idle;
    el.textContent = t; el.style.color = c; el.title = DB.mode === 'cloud' ? 'Tersambung ke server Supabase' : 'Folder database: ' + Store.folderName; el.classList.toggle('saving', st === 'saving');
  }

  // ---------- Mode online: konfigurasi server ----------
  function cloudConfigForm(onDone) {
    const c = Cloud.config() || {};
    U.modal({ title: 'Hubungkan ke Supabase', size: 'sm',
      body: `<p class="muted" style="margin-top:0">Buka proyek Supabase Anda → <b>Project Settings → API</b>, lalu salin dua nilai berikut. Keduanya memang aman dipakai di aplikasi web.</p>
        <form class="form-grid" style="grid-template-columns:1fr"><div class="field"><label>Project URL</label><input class="input" name="url" placeholder="https://xxxxxxxx.supabase.co" value="${U.esc(c.url || '')}"></div>
        <div class="field"><label>Anon / publishable key</label><textarea class="input" name="key" rows="3" placeholder="eyJhbGciOi… atau sb_publishable_…">${U.esc(c.key || '')}</textarea><span class="hint">Jangan memakai <i>service_role</i> / <i>secret key</i>.</span></div></form>
        <div class="alert danger hidden" id="cc-err"></div>`,
      buttons: [{ label: 'Batal' }, { label: 'Hubungkan', cls: 'primary', onClick: async (m) => {
        const d = U.formData(U.$('form', m));
        if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/i.test(d.url)) throw new Error('Project URL harus seperti https://xxxx.supabase.co');
        if (/service_role|sb_secret_/i.test(d.key) || (d.key.split('.').length === 3 && /service_role/.test(atob(d.key.split('.')[1] || '') || ''))) throw new Error('Itu kunci rahasia (service_role). Gunakan anon / publishable key.');
        Cloud.saveConfig(d.url, d.key);
        try { await Cloud.appStatus(); }
        catch (e) { Cloud.clearConfig(); throw new Error(/function|app_status|404|PGRST/i.test(e.message) ? 'Terhubung, tetapi skrip database belum dijalankan. Jalankan supabase/schema.sql di SQL Editor Supabase.' : e.message); }
        U.toast('Terhubung ke Supabase', 'ok'); onDone();
      } }] });
  }

  async function renderCloudLogin(root) {
    root.innerHTML = `<div class="login-wrap"><section class="login-hero"><div class="brand-mark"><div class="logo has-img">${U.logoImg()}</div><div id="cl-co">CV. METHA</div></div>
      <div><h1>Sistem manajemen penagihan</h1><p>Mode online: data tersimpan aman di server dan bisa dibuka dari laptop maupun HP oleh beberapa pengguna sekaligus.</p></div>
      <p class="small" style="color:#8597b3">Tersambung ke Supabase</p></section><section class="login-panel"><div class="login-card" id="cl-card"><p class="muted">Menghubungkan ke server…</p></div></section></div>`;
    const card = U.$('#cl-card');
    let st;
    try { st = await Cloud.appStatus(); }
    catch (e) {
      if (!document.body.contains(card)) return;
      card.innerHTML = `<h2>Tidak dapat terhubung</h2><div class="alert danger">${U.esc(e.message)}</div><button class="btn primary" id="retry">Coba lagi</button> <button class="btn" id="cfg">Ubah konfigurasi server</button>`;
      U.$('#retry').onclick = () => render(); U.$('#cfg').onclick = () => cloudConfigForm(() => render()); return;
    }
    if (!document.body.contains(card)) return;
    if (st.company) U.$('#cl-co').textContent = st.company;
    const footer = `<div class="demo-box">Server: ${U.esc((Cloud.config() || {}).url || '')}${Cloud.config() && !Cloud.config().fixed ? ' · <a href="#" id="leave">ganti server / mode</a>' : ''}</div>`;
    const done = async () => {
      dbState = 'ready'; Notif.ask();
      if (Auth.can('invoice.issue')) { const n = Svc.runAllRecurring(); if (n) U.toast(`${n} faktur berkala dibuat otomatis`, 'ok'); }
      afterReady(); go(Auth.can('dashboard.view') ? '#/dasbor' : '#/faktur');
    };
    if (!st.hasUsers) {
      card.innerHTML = `<h2>Buat akun administrator</h2><p class="muted" style="margin-top:0">Server masih kosong. Akun pertama otomatis menjadi administrator.</p>
        <form id="adm" class="form-grid" style="grid-template-columns:1fr;gap:10px">
          <div class="field"><label>Nama perusahaan</label><input class="input" name="companyName" value="CV. METHA"></div>
          <div class="field"><label>Kode singkat untuk nomor dokumen</label><input class="input" name="code" value="METHA" maxlength="12"></div>
          <div class="field"><label>Nama lengkap</label><input class="input" name="name" required></div>
          <div class="field"><label>Nama pengguna</label><input class="input" name="username" autocomplete="username" required></div>
          <div class="field"><label>Email</label><input class="input" type="email" name="email" autocomplete="email" required></div>
          <div class="field"><label>Kata sandi</label><input class="input" type="password" name="pw" autocomplete="new-password" required><span class="hint">Minimal 8 karakter, huruf dan angka</span></div>
          <div class="field"><label>Ulangi kata sandi</label><input class="input" type="password" name="pw2" autocomplete="new-password" required></div>
          <button class="btn primary" type="submit" style="padding:11px">Buat akun & siapkan database</button></form>
        <div class="alert danger hidden" id="cl-err" style="margin-top:12px"></div>${footer}`;
      U.$('#adm').onsubmit = async (ev) => {
        ev.preventDefault(); const d = U.formData(ev.target); const btn = U.$('button[type=submit]', ev.target); const err = U.$('#cl-err');
        try {
          if (!d.name) throw new Error('Nama wajib diisi');
          if (!/^[a-z0-9._-]{3,30}$/i.test(d.username)) throw new Error('Nama pengguna 3–30 karakter (huruf, angka, titik, garis bawah)');
          if (d.pw.length < 8 || !/[A-Za-z]/.test(d.pw) || !/\d/.test(d.pw)) throw new Error('Kata sandi minimal 8 karakter dengan huruf dan angka');
          if (d.pw !== d.pw2) throw new Error('Konfirmasi kata sandi tidak sama');
          btn.disabled = true; btn.textContent = 'Menyiapkan database…';
          await Cloud.signUp(d.email, d.pw, { username: d.username.toLowerCase(), name: d.name });
          await Auth.cloudFinish({ companyName: d.companyName, code: (d.code || 'METHA').toUpperCase().replace(/[^A-Z0-9-]/g, '') });
          U.toast('Database online siap dipakai', 'ok'); await done();
        } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); btn.disabled = false; btn.textContent = 'Buat akun & siapkan database'; }
      };
    } else {
      card.innerHTML = `<form id="cl-form"><h2>Masuk</h2><p class="muted" style="margin-top:0">Gunakan nama pengguna atau email dan kata sandi Anda.</p>
        <div class="field" style="margin-top:18px"><label for="lu">Nama pengguna atau email</label><input class="input" id="lu" autocomplete="username" required></div>
        <div class="field" style="margin-top:12px"><label for="lp">Kata sandi</label><input class="input" id="lp" type="password" autocomplete="current-password" required></div>
        <div class="field hidden" id="otp-box" style="margin-top:12px"><label for="lo">Kode verifikasi dua langkah</label><input class="input" id="lo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 digit dari aplikasi Authenticator" style="letter-spacing:4px;font-size:18px;text-align:center"></div>
        <div class="alert danger hidden" id="login-err" style="margin-top:12px"></div>
        <button class="btn primary" style="width:100%;margin-top:16px;padding:11px" type="submit">Masuk</button>
        <div style="text-align:right;margin-top:8px"><a href="#" id="forgot" class="small">Lupa kata sandi?</a></div></form>${footer}`;
      let otpStep = false;
      U.$('#cl-form').onsubmit = async (ev) => {
        ev.preventDefault(); const btn = U.$('#cl-form button[type=submit]'); const err = U.$('#login-err');
        btn.disabled = true; btn.textContent = 'Memeriksa…';
        try { if (otpStep) await Auth.verify2FA(U.$('#lo').value); else await Auth.login(U.$('#lu').value, U.$('#lp').value); await done(); }
        catch (e) {
          if (e.need2fa) { otpStep = true; U.$('#otp-box').classList.remove('hidden'); U.$('#lu').readOnly = U.$('#lp').readOnly = true; err.classList.add('hidden'); btn.disabled = false; btn.textContent = 'Verifikasi & masuk'; U.$('#lo').focus(); return; }
          err.textContent = e.message; err.classList.remove('hidden'); btn.disabled = false; btn.textContent = otpStep ? 'Verifikasi & masuk' : 'Masuk';
        }
      };
      U.$('#forgot').onclick = (ev) => { ev.preventDefault(); U.modal({ title: 'Lupa kata sandi', size: 'sm', body: `<p style="margin-top:0">Minta <b>administrator</b> mengatur ulang kata sandi Anda di menu <b>Manajemen Pengguna → Ubah → Kata sandi baru</b>.</p><p class="muted">Jika administrator sendiri yang lupa, pemilik akun Supabase dapat mengatur ulang lewat <b>SQL Editor</b> Supabase memakai perintah di README (bagian <i>Pemulihan akun administrator</i>).</p>` }); };
      U.$('#lu').focus();
    }
    const lv = U.$('#leave'); if (lv) lv.onclick = async (ev) => { ev.preventDefault(); if (await U.confirm('Putuskan aplikasi dari server ini di browser ini? Data di server tetap aman.')) { await DB.leave(); dbState = await DB.init(); render(); } };
  }

  // ---------- Layar penyiapan database ----------
  function renderSetup(root) {
    const st = dbState;
    const hero = `<section class="login-hero"><div class="brand-mark"><div class="logo has-img">${U.logoImg()}</div><div>CV. METHA</div></div>
      <div><h1>Sistem manajemen penagihan</h1><p>Simpan data secara <b>online</b> (gratis, bisa dari HP dan banyak pengguna sekaligus) atau di <b>folder komputer</b> untuk pemakaian tanpa internet.</p></div>
      <p class="small" style="color:#8fa2bf">Faktur, pembayaran, dan piutang CV. METHA dalam satu aplikasi.</p></section>`;
    let body = '';
    if (st === 'loading') body = '<p class="muted">Memuat…</p>';
    else if (st === 'unsupported') body = `<h2>Siapkan database</h2><p class="muted">Pilih tempat menyimpan data:</p>
      <button class="btn primary" id="go-cloud" style="width:100%;padding:12px;justify-content:flex-start">🌐 Online (Supabase, gratis) — bisa dari HP & banyak pengguna</button>
      <p class="hint" style="margin-top:12px">Penyimpanan ke folder komputer hanya tersedia di Google Chrome/Microsoft Edge pada laptop/PC.</p>
      <div class="demo-box">Ingin mencoba dulu? <a href="#" id="demo">Buka versi demo dengan data contoh</a>.</div>`;
    else if (st === 'permission') body = `<h2>Hubungkan ke folder database</h2><p class="muted">Demi keamanan, browser meminta izin ulang setiap kali aplikasi dibuka.</p>
      <button class="btn primary" id="reconnect" style="width:100%;padding:11px;margin-top:10px">📁 Izinkan akses folder database</button>
      <button class="btn ghost" id="pick" style="width:100%;margin-top:8px">Pilih folder lain</button>`;
    else if (st === 'new') body = `<h2>Buat database baru</h2><p class="muted" style="margin-top:0">Folder <b>${U.esc(Store.folderName)}</b> masih kosong. Isi data berikut untuk membuat database dan akun administrator.</p>
      <form id="newdb" class="form-grid" style="grid-template-columns:1fr;gap:10px">
        <div class="field"><label>Nama perusahaan</label><input class="input" name="companyName" value="CV. METHA" required></div>
        <div class="field"><label>Kode singkat untuk nomor dokumen</label><input class="input" name="code" value="METHA" maxlength="12"></div>
        <div class="field"><label>Nama lengkap administrator</label><input class="input" name="adminName" required></div>
        <div class="field"><label>Nama pengguna (untuk masuk)</label><input class="input" name="username" autocomplete="username" required></div>
        <div class="field"><label>Kata sandi</label><input class="input" type="password" name="pw" autocomplete="new-password" required><span class="hint">Minimal 8 karakter, kombinasi huruf dan angka</span></div>
        <div class="field"><label>Ulangi kata sandi</label><input class="input" type="password" name="pw2" autocomplete="new-password" required></div>
        <button class="btn primary" type="submit" style="padding:11px">Buat database</button>
        <button class="btn ghost" type="button" id="pick">Pilih folder lain</button></form>`;
    else body = `<h2>Siapkan database</h2><p class="muted">Pilih tempat menyimpan data:</p>
      <button class="btn primary" id="go-cloud" style="width:100%;padding:12px;justify-content:flex-start;text-align:left;white-space:normal">🌐 <span><b>Online (Supabase, gratis)</b><br><small style="font-weight:500;opacity:.85">Bisa dari HP & banyak pengguna sekaligus, validasi di server, cadangan otomatis</small></span></button>
      <button class="btn" id="pick" style="width:100%;padding:12px;margin-top:10px;justify-content:flex-start;text-align:left;white-space:normal">📁 <span><b>Folder di komputer ini</b><br><small style="font-weight:500;color:var(--muted)">Tanpa internet; satu komputer; folder kosong = database baru</small></span></button>
      <div class="demo-box">Ingin mencoba dulu? <a href="#" id="demo">Buka versi demo dengan data contoh</a> (tersimpan di browser).</div>
      ${st === 'error' ? `<div class="alert danger" style="margin-top:12px">Gagal membuka database: ${U.esc(App._err || '')}</div>` : ''}`;
    root.innerHTML = `<div class="login-wrap">${hero}<section class="login-panel"><div class="login-card">${body}<div class="alert danger hidden" id="setup-err" style="margin-top:12px"></div></div></section></div>`;
    const fail = (e) => { if (e && e.name === 'AbortError') return; const a = U.$('#setup-err'); a.textContent = e.message || String(e); a.classList.remove('hidden'); };
    const pick = U.$('#pick'); if (pick) pick.onclick = async () => { try { dbState = await DB.connect('pick'); afterReady(); } catch (e) { fail(e); } };
    const rc = U.$('#reconnect'); if (rc) rc.onclick = async () => { try { dbState = await DB.connect('saved'); afterReady(); } catch (e) { fail(e); } };
    const demo = U.$('#demo'); if (demo) demo.onclick = async (ev) => { ev.preventDefault(); DB.startDemo(); dbState = await DB.init(); afterReady(); };
    const gc = U.$('#go-cloud'); if (gc) gc.onclick = () => cloudConfigForm(async () => { DB.startCloud(); dbState = 'cloud-login'; render(); });
    const nf = U.$('#newdb'); if (nf) nf.onsubmit = async (ev) => {
      ev.preventDefault(); const d = U.formData(nf); const btn = U.$('button[type=submit]', nf);
      try {
        if (!d.companyName || !d.adminName) throw new Error('Nama perusahaan dan nama administrator wajib diisi');
        if (!/^[a-z0-9._-]{3,30}$/i.test(d.username)) throw new Error('Nama pengguna 3–30 karakter (huruf, angka, titik, garis bawah)');
        if (d.pw.length < 8 || !/[A-Za-z]/.test(d.pw) || !/\d/.test(d.pw)) throw new Error('Kata sandi minimal 8 karakter dengan huruf dan angka');
        if (d.pw !== d.pw2) throw new Error('Konfirmasi kata sandi tidak sama');
        btn.disabled = true; btn.textContent = 'Membuat database…';
        const passHash = await Auth.hash(d.pw);
        const rcode = Crypto.recoveryCode();
        const recoveryHash = await Auth.hash(Crypto.normCode(rcode));
        await DB.createInFolder({ companyName: d.companyName, code: (d.code || 'METHA').toUpperCase().replace(/[^A-Z0-9-]/g, ''), adminName: d.adminName, username: d.username, passHash, recoveryHash });
        dbState = 'ready'; afterReady(); U.toast('Database dibuat. Silakan masuk.', 'ok');
        UI.showRecovery(rcode, 'Database berhasil dibuat. Simpan <b>kode pemulihan</b> berikut — hanya kode ini yang dapat membuka kembali akun administrator jika kata sandi lupa. Kode tidak akan ditampilkan lagi.');
      } catch (e) { fail(e); btn.disabled = false; btn.textContent = 'Buat database'; }
    };
  }

  return { start, render, go, chart, toCloudLogin };
})();

document.addEventListener('DOMContentLoaded', App.start);
