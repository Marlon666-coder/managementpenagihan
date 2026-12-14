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
  menu: 'M3 12h18M3 6h18M3 18h18', moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
};
const icon = (n, size = 18) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[n] || ''}"/></svg>`;

const MENU = [
  ['Utama', [['dasbor', 'Dasbor', 'dash', 'dashboard.view'], ['notifikasi', 'Notifikasi', 'bell']]],
  ['Data Master', [['pelanggan', 'Data Pelanggan', 'users'], ['barang', 'Data Barang', 'box'], ['jasa', 'Data Jasa', 'tool'], ['kontrak', 'Data Kontrak', 'file'], ['impor', 'Impor Excel', 'out', 'customer.add']]],
  ['Penagihan', [['penawaran', 'Penawaran Harga', 'doc'], ['faktur', 'Faktur Penagihan', 'inv'], ['berkala', 'Penagihan Berkala', 'repeat'], ['pembayaran', 'Pembayaran', 'pay'], ['kwitansi', 'Kwitansi', 'rcpt']]],
  ['Piutang', [['piutang', 'Piutang Pelanggan', 'debt'], ['saldo-awal', 'Saldo Awal Piutang', 'open'], ['umur-piutang', 'Umur Piutang', 'clock'], ['surat-penagihan', 'Surat Penagihan', 'mail']]],
  ['Keuangan', [['pengeluaran', 'Pengeluaran', 'out', 'expense.record'], ['laporan', 'Laporan', 'chart', 'report.view']]],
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
      const body = slice.map(x => `<tr ${cfg.rowAttr ? cfg.rowAttr(x) : ''}>${cfg.columns.map(c => `<td class="${c.num ? 'num' : ''} ${c.cls || ''}">${c.render(x)}</td>`).join('')}</tr>`).join('');
      const foot = cfg.footer ? `<tfoot>${cfg.footer(all)}</tfoot>` : '';
      U.$('.dt-body', el).innerHTML = all.length ? `<div class="table-wrap"><table class="tbl"><thead><tr>${th}</tr></thead><tbody>${body}</tbody>${foot}</table></div>` : `<div class="empty">${cfg.empty || 'Belum ada data'}</div>`;
      U.$('.dt-pg', el).innerHTML = all.length > st.size ? `<span class="muted small">${st.page * st.size + 1}–${Math.min(all.length, (st.page + 1) * st.size)} dari ${all.length}</span>
        <button class="btn sm" data-p="-1" ${st.page === 0 ? 'disabled' : ''}>‹ Sebelumnya</button><button class="btn sm" data-p="1" ${st.page >= pages - 1 ? 'disabled' : ''}>Berikutnya ›</button>` : (all.length ? `<span class="muted small">${all.length} data</span>` : '');
      U.$$('th[data-s]', el).forEach(t => t.onclick = () => { const i = +t.dataset.s; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; draw(); });
      U.$$('[data-p]', el).forEach(b => b.onclick = () => { st.page += +b.dataset.p; draw(); });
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
    function rowHTML(it, i) {
      return `<tr data-i="${i}">
        <td style="min-width:240px"><input class="input" list="${dl}" data-f="desc" value="${e(it.desc)}" placeholder="Ketik / pilih barang atau jasa"></td>
        <td class="w-qty"><input class="input num" data-f="qty" type="number" min="0" step="any" value="${e(it.qty)}"></td>
        <td class="w-unit"><input class="input" data-f="unit" value="${e(it.unit)}"></td>
        <td class="w-price"><input class="input num" data-f="price" inputmode="numeric" value="${U.fmtN(it.price)}"></td>
        ${opts.noLineDisc ? '' : `<td class="w-disc"><div style="display:flex;gap:4px"><select class="input" data-f="discType" style="width:58px;padding:4px"><option ${it.discType !== '%' ? 'selected' : ''}>Rp</option><option ${it.discType === '%' ? 'selected' : ''}>%</option></select><input class="input num" data-f="disc" value="${it.discType === '%' ? e(it.disc) : U.fmtN(it.disc)}"></div></td>`}
        <td class="num bold" data-net style="padding-top:14px;white-space:nowrap"></td>
        <td><button class="btn ghost sm" data-del type="button" title="Hapus baris">✕</button></td></tr>`;
    }
    function draw() {
      el.innerHTML = `<datalist id="${dl}">${prods.map(p => `<option value="${e(p.name)}">${e(p.code)} · ${U.rp(p.price)} / ${e(p.unit)}</option>`).join('')}</datalist>
        <div class="table-wrap"><table class="tbl items-tbl"><thead><tr><th>Uraian barang/jasa</th><th class="num">Jumlah</th><th>Satuan</th><th class="num">Harga satuan</th>${opts.noLineDisc ? '' : '<th>Potongan</th>'}<th class="num">Total</th><th></th></tr></thead>
        <tbody>${items.map(rowHTML).join('')}</tbody></table></div>
        <button class="btn sm" data-add type="button" style="margin-top:8px">+ Tambah baris</button>
        ${opts.noSummary ? '' : `<div class="grid g2" style="margin-top:14px;align-items:start">
          <div class="form-grid">
            ${opts.noGlobalDisc ? '' : `<div class="field"><label>Potongan harga faktur</label><div style="display:flex;gap:4px"><select class="input" data-g="discType" style="width:64px"><option ${st.discType !== '%' ? 'selected' : ''}>Rp</option><option ${st.discType === '%' ? 'selected' : ''}>%</option></select><input class="input num" data-g="disc" value="${st.discType === '%' ? e(st.disc) : U.fmtN(st.disc)}"></div></div>`}
            <div class="field"><label>Pajak</label><select class="input" data-g="taxId">${taxOptions(st.taxId)}</select></div>
            ${opts.noExtra ? '' : `<div class="field"><label>Biaya tambahan</label><input class="input num" data-g="extraFee" value="${U.fmtN(st.extraFee)}"></div>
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
              if (p) { items[i].productId = p.id; items[i].unit = p.unit; items[i].price = p.price; U.$('[data-f=unit]', tr).value = p.unit; U.$('[data-f=price]', tr).value = U.fmtN(p.price); if (p.taxId && !opts.keepTax && items.length === 1) { st.taxId = p.taxId; const ts = U.$('[data-g=taxId]', el); if (ts) ts.value = p.taxId; } }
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

  return { showRecovery, head, deny, dataTable, custOptions, bankOptions, taxOptions, itemsEditor, pill, kpi, ask };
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
    if (dbState !== 'ready') return renderSetup(root);
    if (!Auth.user()) return renderLogin(root);
    if (!parts.length || parts[0] === 'masuk') return go(Auth.can('dashboard.view') ? '#/dasbor' : '#/faktur');
    const name = parts[0];
    const page = Pages[name];
    const u = Auth.user();
    const notifCount = Pages.notifikasi ? Pages.notifikasi.unread() : 0;
    const co = DB.s.settings.company;
    root.innerHTML = `<div class="app">
      <aside class="sidebar"><div class="brand"><div class="brand-mark"><div class="logo">${co.logo ? `<img src="${co.logo}" alt="">` : 'M'}</div><div>${U.esc(co.name)}<small>Sistem Manajemen Penagihan</small></div></div></div>
        <nav class="nav">${MENU.map(([g, items]) => {
          const vis = items.filter(it => !it[3] || Auth.can(it[3]));
          return vis.length ? `<div class="nav-group">${g}</div>` + vis.map(([k, l, ic]) => `<a href="#/${k}" class="${k === name ? 'active' : ''}">${icon(ic)}<span>${l}</span>${k === 'notifikasi' && notifCount ? `<span class="count">${notifCount}</span>` : ''}</a>`).join('') : '';
        }).join('')}</nav></aside>
      <div class="backdrop"></div>
      <div class="main">
        <header class="topbar"><button class="btn ghost icon-btn menu-btn" aria-label="Menu">${icon('menu', 20)}</button>
          <div class="title">${U.esc(page ? page.title : 'Halaman tidak ditemukan')}</div><div class="spacer"></div>
          ${DB.mode === 'folder' ? '<span class="small bold" id="save-status" style="white-space:nowrap"></span>' : '<a class="badge b-belum" href="#/cadangan" title="Data contoh tersimpan di browser">MODE DEMO</a>'}
          <span class="muted small" style="white-space:nowrap" id="clock"></span>
          <a href="#/notifikasi" class="btn ghost icon-btn bell" title="Notifikasi">${icon('bell', 19)}${notifCount ? `<span class="n">${notifCount > 99 ? '99+' : notifCount}</span>` : ''}</a>
          <button class="btn ghost icon-btn" id="theme-btn" title="Tema terang/gelap">${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', 19)}</button>
          <a href="#/profil" class="user-chip" title="Profil & kata sandi"><div class="avatar">${U.initials(u.name)}</div><div class="meta"><b>${U.esc(u.name)}</b><br><small>${U.esc(Auth.role().name)}</small></div></a>
          <button class="btn ghost icon-btn" id="logout-btn" title="Keluar">${icon('logout', 19)}</button></header>
        <main class="content" id="page"></main></div></div>`;
    const appEl = U.$('.app');
    U.$('.menu-btn').onclick = () => appEl.classList.toggle('nav-open');
    U.$('.backdrop').onclick = () => appEl.classList.remove('nav-open');
    U.$('#logout-btn').onclick = () => Auth.logout('Anda telah keluar');
    U.$('#theme-btn').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('metha_theme', t); render(); };
    const clk = () => { const c = U.$('#clock'); if (c) c.textContent = U.nowWita().slice(0, 17) + ' WITA'; };
    paintStatus(); clk(); clearInterval(App._clk); App._clk = setInterval(clk, 30000);
    const el = U.$('#page');
    if (!page) { el.innerHTML = `<div class="card"><div class="empty">Halaman tidak ditemukan. <a href="#/dasbor">Kembali ke dasbor</a></div></div>`; return; }
    if (page.perm && !Auth.can(page.perm)) { el.innerHTML = UI.deny(); return; }
    try { page.render(el, parts.slice(1), query); }
    catch (err) { console.error(err); el.innerHTML = `<div class="alert danger">Terjadi kesalahan: ${U.esc(err.message)}</div>`; }
    window.scrollTo(0, 0);
  }

  function renderLogin(root) {
    const co = DB.s.settings.company;
    root.innerHTML = `<div class="login-wrap">
      <section class="login-hero">
        <div class="brand-mark"><div class="logo">${co.logo ? `<img src="${co.logo}" alt="">` : 'M'}</div><div>${U.esc(co.name)}</div></div>
        <div><h1>Sistem Manajemen <span class="gold">Penagihan</span></h1>
        <p>Pengelolaan faktur, pembayaran, dan piutang pelanggan dalam satu aplikasi — setiap rupiah tercatat dan dapat ditelusuri asalnya.</p></div>
        <p class="small" style="color:#8fa2bf">© ${new Date().getFullYear()} ${U.esc(co.name)} · Zona waktu WITA</p>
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
    afterReady();
  }
  function afterReady() {
    if (dbState === 'ready') {
      applyTheme();
      Auth.restore();
      if (Auth.user()) { try { Svc.runAllRecurring(); } catch (e) { console.warn(e); } }
      if (!App._poll) {
        App._poll = setInterval(() => DB.pollExternal(), 20000);
        setInterval(() => { if (DB.mode === 'folder' && Auth.user()) Store.heartbeat(Auth.user().name); }, 60000);
        Store.onStatus(paintStatus);
        window.addEventListener('beforeunload', (ev) => { if (DB.mode === 'folder' && Store.busy()) { Store.flush(); ev.preventDefault(); ev.returnValue = ''; } });
      }
    }
    render();
  }
  function paintStatus() {
    const el = document.getElementById('save-status'); if (!el) return;
    const st = Store.status;
    const map = { saved: ['● Tersimpan ke folder', 'var(--ok)'], saving: ['● Menyimpan…', '#eab308'], error: ['● Gagal menyimpan!', 'var(--danger)'], conflict: ['● Konflik data', 'var(--danger)'], idle: ['● Terhubung ke folder', 'var(--ok)'] };
    const [t, c] = map[st] || map.idle;
    el.textContent = t; el.style.color = c; el.title = 'Folder database: ' + Store.folderName;
  }

  // ---------- Layar penyiapan database ----------
  function renderSetup(root) {
    const st = dbState;
    const hero = `<section class="login-hero"><div class="brand-mark"><div class="logo">M</div><div>CV. METHA</div></div>
      <div><h1>Sistem Manajemen <span class="gold">Penagihan</span></h1><p>Database disimpan sebagai file di folder komputer Anda (mis. <b>D:\\METHA-Database</b>). Folder ini bisa diletakkan di Google Drive / OneDrive agar otomatis tercadang.</p></div>
      <p class="small" style="color:#8fa2bf">Gunakan Google Chrome atau Microsoft Edge di laptop/PC.</p></section>`;
    let body = '';
    if (st === 'loading') body = '<p class="muted">Memuat…</p>';
    else if (st === 'unsupported') body = `<h2>Browser belum didukung</h2><p class="muted">Penyimpanan database ke folder hanya tersedia di <b>Google Chrome</b> atau <b>Microsoft Edge</b> versi terbaru pada laptop/PC (bukan HP, Firefox, atau Safari).</p>
      <button class="btn" id="demo" style="margin-top:12px">Coba versi demo (data contoh di browser)</button>`;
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
    else body = `<h2>Siapkan database</h2><p class="muted">Pilih folder tempat menyimpan database:</p>
      <ul class="muted small" style="padding-left:18px;line-height:1.7"><li><b>Folder kosong</b> → membuat database baru</li><li><b>Folder yang sudah berisi</b> <code>${Store.FILE}</code> → membuka database yang ada</li></ul>
      <button class="btn primary" id="pick" style="width:100%;padding:11px">📁 Pilih folder database</button>
      <div class="demo-box">Ingin mencoba dulu? <a href="#" id="demo">Buka versi demo dengan data contoh</a> (tersimpan di browser, bukan di folder).</div>
      ${st === 'error' ? `<div class="alert danger" style="margin-top:12px">Gagal membuka database: ${U.esc(App._err || '')}</div>` : ''}`;
    root.innerHTML = `<div class="login-wrap">${hero}<section class="login-panel"><div class="login-card">${body}<div class="alert danger hidden" id="setup-err" style="margin-top:12px"></div></div></section></div>`;
    const fail = (e) => { if (e && e.name === 'AbortError') return; const a = U.$('#setup-err'); a.textContent = e.message || String(e); a.classList.remove('hidden'); };
    const pick = U.$('#pick'); if (pick) pick.onclick = async () => { try { dbState = await DB.connect('pick'); afterReady(); } catch (e) { fail(e); } };
    const rc = U.$('#reconnect'); if (rc) rc.onclick = async () => { try { dbState = await DB.connect('saved'); afterReady(); } catch (e) { fail(e); } };
    const demo = U.$('#demo'); if (demo) demo.onclick = async (ev) => { ev.preventDefault(); DB.startDemo(); dbState = await DB.init(); afterReady(); };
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

  return { start, render, go, chart };
})();

document.addEventListener('DOMContentLoaded', App.start);
