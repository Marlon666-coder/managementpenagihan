/* Rekonsiliasi bank: impor mutasi rekening (Excel/CSV), cocokkan dengan pembayaran yang tercatat */
'use strict';
(() => {
  const e = U.esc;
  const BULAN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => (y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) ? `${y}-${pad(m)}-${pad(d)}` : '';

  // ---------- Pembaca angka & tanggal format bank Indonesia ----------
  function parseAmount(v) {
    if (typeof v === 'number') return { n: Math.round(v), dir: '' };
    let s = String(v || '').trim().toUpperCase();
    if (!s) return { n: 0, dir: '' };
    let dir = '';
    const m = s.match(/\b(CR|DB|D|K|C)\.?$/); if (m) { dir = /^(CR|K|C)$/.test(m[1]) ? 'CR' : 'DB'; s = s.slice(0, m.index).trim(); }
    let neg = /^-|^\(.*\)$|-$/.test(s);
    s = s.replace(/[^0-9.,]/g, '');
    if (!s) return { n: 0, dir };
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (lc >= 0) s = /,\d{1,2}$/.test(s) && (s.match(/,/g) || []).length === 1 ? s.replace(',', '.') : s.replace(/,/g, '');
    else if (ld >= 0) s = /\.\d{1,2}$/.test(s) && (s.match(/\./g) || []).length === 1 ? s : s.replace(/\./g, '');
    const n = Math.round(parseFloat(s) || 0);
    return { n: neg ? -n : n, dir };
  }
  function parseDate(v, year) {
    if (v instanceof Date && !isNaN(v)) return iso(v.getFullYear(), v.getMonth() + 1, v.getDate());
    if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
    const s = String(v || '').trim().toLowerCase();
    let m;
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) { let y = +m[3]; if (y < 100) y += 2000; return iso(y, +m[2], +m[1]); }
    if ((m = s.match(/^(\d{1,2})[-\s/.]?([a-z]{3})[a-z]*[-\s/.,]*(\d{2,4})?/)) && BULAN[m[2]]) { let y = m[3] ? +m[3] : year; if (y < 100) y += 2000; return iso(y, BULAN[m[2]], +m[1]); }
    if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})$/))) return iso(year, +m[2], +m[1]);
    return '';
  }
  const HINTS = {
    date: /^(tgl|tanggal|date|posting|trans(action)?\s*date|tgl\.?\s*trans)/i,
    desc: /(keterangan|uraian|deskripsi|description|remark|berita|detail|narasi)/i,
    dir: /^(cr\s*\/\s*db|db\s*\/\s*cr|d\s*\/\s*k|k\s*\/\s*d|jenis|tipe|type)$/i,
    credit: /^(kredit|credit|cr|masuk|dana masuk|mutasi kredit|setoran)\b/i,
    debit: /^(debet|debit|db|keluar|dana keluar|mutasi debet|penarikan)\b/i,
    amount: /(mutasi|jumlah|nominal|amount|nilai)/i,
  };
  function detect(aoa) {
    let best = { row: 0, score: -1, map: {} };
    aoa.slice(0, 30).forEach((r, i) => {
      const map = {}; let score = 0;
      r.forEach((c, j) => {
        const t = String(c || '').trim(); if (!t || t.length > 40) return;
        Object.entries(HINTS).forEach(([k, re]) => { if (map[k] === undefined && re.test(t) && !Object.values(map).includes(j)) { if (k === 'amount' && (HINTS.credit.test(t) || HINTS.debit.test(t))) return; if ((k === 'credit' || k === 'debit') && HINTS.dir.test(t)) return; map[k] = j; score++; } });
      });
      if (score > best.score && map.date !== undefined) best = { row: i, score, map };
    });
    return best;
  }
  function toRows(aoa, cfg, year) {
    return aoa.slice(cfg.row + 1).map(r => {
      const date = parseDate(r[cfg.map.date], year);
      let amount = 0;
      if (cfg.map.credit !== undefined || cfg.map.debit !== undefined) {
        const cr = cfg.map.credit !== undefined ? parseAmount(r[cfg.map.credit]).n : 0, db = cfg.map.debit !== undefined ? parseAmount(r[cfg.map.debit]).n : 0;
        amount = Math.abs(cr) > 0 ? Math.abs(cr) : -Math.abs(db);
      } else if (cfg.map.amount !== undefined) {
        const a = parseAmount(r[cfg.map.amount]);
        const d = cfg.map.dir !== undefined ? String(r[cfg.map.dir] || '').trim().toUpperCase() : a.dir;
        amount = /^(CR|K|C|KREDIT|CREDIT)/.test(d) ? Math.abs(a.n) : /^(DB|D|DEBET|DEBIT)/.test(d) ? -Math.abs(a.n) : a.n;
      }
      const desc = cfg.map.desc !== undefined ? String(r[cfg.map.desc] || '') : r.filter((_, j) => !Object.values(cfg.map).includes(j)).join(' ');
      return { date, desc: desc.replace(/\s+/g, ' ').trim(), amount };
    }).filter(x => x.date && x.amount);
  }
  async function readFile(file) {
    if (typeof XLSX === 'undefined') await Docs.loadScript('assets/vendor/xlsx.full.min.js');
    const csv = /\.(csv|txt)$/i.test(file.name);
    const wb = csv ? XLSX.read(await file.text(), { type: 'string', raw: true }) : XLSX.read(await file.arrayBuffer(), { cellDates: true });
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true });
  }

  // ---------- Dialog impor ----------
  function importDialog(accountId, done) {
    let aoa = null, cfg = null, fileName = '';
    const year = new Date().getFullYear();
    U.modal({
      title: 'Impor mutasi rekening', size: 'xl', sticky: true,
      body: `<div class="form-grid g3"><div class="field"><label>Rekening bank</label><select class="input" id="ra">${U.opt(DB.s.bankAccounts.filter(b => !b.cash), accountId, 'id', b => `${b.bank} ${b.number}`)}</select></div>
          <div class="field" style="grid-column:span 2"><label>Berkas mutasi (Excel .xlsx/.xls atau .csv dari internet banking)</label><input class="input" type="file" id="rf" accept=".xlsx,.xls,.csv,.txt"></div></div>
        <p class="hint">Unduh mutasi dari KlikBCA/Livin'/BRImo/BNI Direct dll. dalam format Excel atau CSV. Kolom tanggal, keterangan dan nominal dikenali otomatis — periksa pratinjau sebelum menyimpan. Mutasi yang sudah pernah diimpor tidak akan tercatat dua kali.</p>
        <div id="rmap"></div><div id="rprev"></div>`,
      onOpen: (m) => {
        const drawMap = () => {
          if (!aoa) return;
          const head = aoa[cfg.row] || [];
          const cols = head.map((h, j) => ({ v: String(j), l: `${String.fromCharCode(65 + (j % 26))} · ${String(h || '').slice(0, 30) || '(kosong)'}` }));
          const sel = (k, l) => `<div class="field"><label>${l}</label><select class="input" data-m="${k}">${U.opt(cols, cfg.map[k] === undefined ? '' : String(cfg.map[k]), 'v', 'l', '— tidak ada —')}</select></div>`;
          U.$('#rmap', m).innerHTML = `<div class="form-grid g3" style="margin-top:6px"><div class="field"><label>Baris judul kolom</label><input class="input" type="number" min="1" id="rh" value="${cfg.row + 1}"></div>
            ${sel('date', 'Kolom tanggal')}${sel('desc', 'Kolom keterangan')}${sel('credit', 'Kolom kredit (uang masuk)')}${sel('debit', 'Kolom debet (uang keluar)')}${sel('amount', 'Kolom nominal (bila tidak ada kredit/debet)')}${sel('dir', 'Kolom penanda CR/DB')}</div>`;
          U.$$('[data-m]', m).forEach(s => s.onchange = () => { if (s.value === '') delete cfg.map[s.dataset.m]; else cfg.map[s.dataset.m] = +s.value; prev(); });
          U.$('#rh', m).onchange = (ev) => { cfg.row = Math.max(0, (+ev.target.value || 1) - 1); drawMap(); prev(); };
          prev();
        };
        const prev = () => {
          const rows = toRows(aoa, cfg, year), cr = rows.filter(r => r.amount > 0);
          U.$('#rprev', m).innerHTML = rows.length ? `<div class="alert info" style="margin-top:10px">${rows.length} baris terbaca · <b>${cr.length} uang masuk</b> senilai <b>${U.rp(U.sum(cr, 'amount'))}</b> · ${rows.length - cr.length} uang keluar</div>
            <div class="table-wrap" style="max-height:300px"><table class="tbl compact"><thead><tr><th>Tanggal</th><th>Keterangan</th><th class="num">Nominal</th></tr></thead><tbody>
            ${rows.slice(0, 50).map(r => `<tr><td>${U.d(r.date)}</td><td class="small">${e(r.desc)}</td><td class="num ${r.amount > 0 ? 'text-ok' : 'muted'}">${r.amount > 0 ? '+' : ''}${U.rp(r.amount)}</td></tr>`).join('')}</tbody></table></div>`
            : '<div class="alert warn" style="margin-top:10px">Belum ada baris yang terbaca. Periksa pilihan kolom di atas.</div>';
          m._rows = rows;
        };
        U.$('#rf', m).onchange = async (ev) => {
          const f = ev.target.files[0]; if (!f) return;
          try { fileName = f.name; aoa = await readFile(f); cfg = detect(aoa); if (cfg.score < 0) cfg = { row: 0, map: {} }; drawMap(); }
          catch (err) { U.toast('Berkas tidak dapat dibaca: ' + err.message, 'err'); }
        };
      },
      buttons: [{ label: 'Batal' }, { label: 'Simpan & cocokkan', cls: 'primary', onClick: (m) => {
        if (!m._rows || !m._rows.length) throw new Error('Pilih berkas mutasi terlebih dahulu');
        const res = Svc.importStatement(U.$('#ra', m).value, m._rows, fileName);
        U.toast(`${res.added} baris baru diimpor${res.skipped ? `, ${res.skipped} sudah ada` : ''} · ${res.matched} cocok otomatis`, 'ok');
        done && done(U.$('#ra', m).value);
      } }],
    });
  }

  function guessCustomer(desc) {
    const d = (desc || '').toUpperCase();
    const hit = DB.s.customers.filter(c => c.status === 'Aktif').map(c => ({ c, w: c.name.toUpperCase().replace(/^(PT|CV|UD|PD|KOPERASI)\.?\s+/, '').split(/[^A-Z0-9]+/).filter(w => w.length >= 4) }))
      .map(x => ({ c: x.c, n: x.w.filter(w => d.includes(w)).length })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
    return hit.length && (hit.length === 1 || hit[0].n > hit[1].n) ? hit[0].c.id : '';
  }
  function matchDialog(l, cb) {
    const cand = Svc.paymentCandidates(l, true);
    U.modal({
      title: 'Cocokkan dengan pembayaran', size: 'lg',
      body: `<div class="summary-box" style="margin-bottom:12px"><div class="r"><span>${U.d(l.date)}</span><b>${U.rp(l.amount)}</b></div><div class="small muted">${e(l.desc)}</div></div>
        ${cand.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Pembayaran</th><th>Pelanggan</th><th>Tanggal</th><th class="num">Nominal</th><th></th></tr></thead><tbody>
        ${cand.map(x => `<tr><td><b>${e(x.p.no)}</b>${x.hint ? ' ' + UI.pill('cocok keterangan', 'b-lunas') : ''}<div class="small muted">${e(x.p.method)}${x.p.ref ? ' · ' + e(x.p.ref) : ''}</div></td><td>${e(Svc.custName(x.p.customerId))}</td><td>${U.d(x.p.date)}</td>
          <td class="num ${x.p.amount === l.amount ? 'text-ok bold' : ''}">${U.rp(x.p.amount)}</td><td class="act">${x.p.amount === l.amount ? `<button class="btn sm primary" data-pick="${x.p.id}">Pilih</button>` : '<span class="small muted">nominal beda</span>'}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="alert info">Tidak ada pembayaran tercatat yang belum dicocokkan di sekitar tanggal ini. Gunakan “Catat pembayaran” bila ini pembayaran pelanggan yang belum dicatat.</div>'}`,
      onOpen: (m) => U.$$('[data-pick]', m).forEach(b => b.onclick = () => { try { Svc.matchLine(l.id, b.dataset.pick); U.toast('Mutasi dicocokkan', 'ok'); m.querySelector('.x').click(); cb(); } catch (err) { U.toast(err.message, 'err'); } }),
    });
  }

  Pages.rekonsiliasi = {
    title: 'Rekonsiliasi Bank', perm: 'payment.record',
    render(el, _, q) {
      const banks = DB.s.bankAccounts.filter(b => !b.cash);
      const f = { acc: q.rek || (banks.find(b => b.primary) || banks[0] || {}).id || '', st: q.status || '', month: q.bulan || '', debit: false };
      const draw = () => {
        const lines = DB.s.bankStatements.filter(l => l.bankAccountId === f.acc && (!f.month || l.date.slice(0, 7) === f.month));
        const months = [...new Set(DB.s.bankStatements.filter(l => l.bankAccountId === f.acc).map(l => l.date.slice(0, 7)))].sort().reverse();
        const credits = lines.filter(l => l.amount > 0);
        const ok = credits.filter(l => l.status === 'cocok'), open = credits.filter(l => l.status === 'belum'), ign = credits.filter(l => l.status === 'abaikan');
        const span = lines.length ? [lines.reduce((a, l) => l.date < a ? l.date : a, '9999'), lines.reduce((a, l) => l.date > a ? l.date : a, '0000')] : null;
        const missing = span ? DB.s.payments.filter(p => p.status !== 'batal' && p.bankAccountId === f.acc && p.date >= U.addDays(span[0], -3) && p.date <= span[1] && !Svc.lineOfPayment(p.id)).sort(U.by('date')) : [];
        const show = lines.filter(l => (f.debit || l.amount > 0) && (!f.st || l.status === f.st)).sort(U.by('date', -1));
        const batches = Object.values(DB.s.bankStatements.filter(l => l.bankAccountId === f.acc).reduce((a, l) => { (a[l.batch] = a[l.batch] || { id: l.batch, file: l.file, at: l.importedAt, by: l.importedBy, n: 0 }).n++; return a; }, {})).sort(U.by('at', -1));
        const SB = { cocok: ['Cocok', 'b-lunas'], belum: ['Belum cocok', 'b-belum'], abaikan: ['Bukan pembayaran pelanggan', 'b-draf'], debit: ['Uang keluar', 'b-draf'] };
        el.innerHTML = `${UI.head('Rekonsiliasi Bank', 'Cocokkan mutasi rekening dengan pembayaran yang dicatat', `<button class="btn primary" id="imp">${icon('out', 16)} Impor mutasi</button>`)}
          ${!banks.length ? `<div class="alert warn">Belum ada rekening bank. Tambahkan di <a href="#/pengaturan?tab=bank">Pengaturan → Rekening bank</a>.</div>` : ''}
          <div class="toolbar"><select class="input" id="fa">${U.opt(banks, f.acc, 'id', b => `${b.bank} ${b.number}`)}</select>
            <select class="input" id="fm"><option value="">Semua periode</option>${months.map(mo => `<option value="${mo}" ${mo === f.month ? 'selected' : ''}>${U.monthLabel(mo)}</option>`).join('')}</select>
            <select class="input" id="fs">${U.opt([{ v: '', l: 'Semua status' }, { v: 'belum', l: 'Belum cocok' }, { v: 'cocok', l: 'Cocok' }, { v: 'abaikan', l: 'Diabaikan' }], f.st, 'v', 'l')}</select>
            <label class="check"><input type="checkbox" id="fd" ${f.debit ? 'checked' : ''}> Tampilkan uang keluar</label>
            ${open.length ? '<button class="btn" id="auto">Cocokkan otomatis</button>' : ''}</div>
          <div class="grid g4 kpis">${UI.kpi('Uang masuk di mutasi', U.rp(U.sum(credits, 'amount')), `${credits.length} transaksi`)}${UI.kpi('Sudah cocok', U.rp(U.sum(ok, 'amount')), `${ok.length} transaksi`, 'ok')}
            ${UI.kpi('Belum cocok', U.rp(U.sum(open, 'amount')), `${open.length} transaksi`, open.length ? 'warn' : '')}${UI.kpi('Dicatat tapi tidak ada di mutasi', U.rp(U.sum(missing, 'amount')), `${missing.length} pembayaran`, missing.length ? 'danger' : '')}</div>
          <div class="card" style="margin-top:16px">${show.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Keterangan bank</th><th class="num">Nominal</th><th>Status</th><th>Pembayaran</th><th></th></tr></thead><tbody>
            ${show.map(l => { const p = l.paymentId && DB.get('payments', l.paymentId); return `<tr><td style="white-space:nowrap">${U.d(l.date)}</td><td class="small" style="max-width:300px;min-width:180px">${e(l.desc)}${l.note ? `<div class="muted">${e(l.note)}</div>` : ''}</td>
              <td class="num bold ${l.amount > 0 ? '' : 'muted'}">${U.rp(l.amount)}</td><td>${UI.pill(SB[l.status][0], SB[l.status][1])}${l.status === 'cocok' && l.matchedBy === 'otomatis' ? '<div class="small muted">otomatis</div>' : ''}</td>
              <td>${p ? `<a href="#/pembayaran/${p.id}">${e(p.no)}</a><div class="small muted">${e(Svc.custName(p.customerId))}</div>` : '-'}</td>
              <td><div class="row-acts">${l.status === 'belum' ? `<button class="btn sm primary" data-mt="${l.id}">Cocokkan</button><button class="btn sm" data-np="${l.id}" title="Catat sebagai pembayaran pelanggan baru">Catat bayar</button><button class="btn sm ghost" data-ig="${l.id}" title="Bukan pembayaran pelanggan (bunga, setoran modal, dll.)">Abaikan</button>`
                : l.status === 'cocok' ? `<button class="btn sm ghost" data-un="${l.id}">Lepas</button>` : l.status === 'abaikan' ? `<button class="btn sm ghost" data-un="${l.id}">Kembalikan</button>` : ''}</div></td></tr>`; }).join('')}</tbody></table></div>`
            : `<div class="empty"><div class="ill">${icon('bank', 28)}</div><b>${lines.length ? 'Tidak ada baris untuk filter ini' : 'Belum ada mutasi untuk rekening ini'}</b>${lines.length ? '' : 'Unduh mutasi rekening dari internet banking (Excel/CSV), lalu klik “Impor mutasi”. Sistem mencocokkan otomatis berdasarkan nominal dan tanggal.'}</div>`}</div>
          ${missing.length ? `<div class="card" style="margin-top:16px"><div class="card-h"><h3>Pembayaran tercatat yang tidak ada di mutasi</h3><span class="hint" style="margin-left:auto">Periksa: salah rekening, salah nominal, belum masuk, atau pembayaran fiktif</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Pembayaran</th><th>Pelanggan</th><th>Tanggal</th><th>Metode</th><th class="num">Nominal</th><th>Dicatat oleh</th></tr></thead><tbody>
            ${missing.map(p => `<tr><td><a href="#/pembayaran/${p.id}">${e(p.no)}</a></td><td>${e(Svc.custName(p.customerId))}</td><td>${U.d(p.date)}</td><td>${e(p.method)}</td><td class="num">${U.rp(p.amount)}</td><td class="small">${e(p.receivedBy || '')}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
          ${batches.length ? `<div class="card" style="margin-top:16px"><div class="card-h"><h3>Riwayat impor</h3></div><div class="card-b" style="padding-top:4px">${batches.map(b => `<div class="list-row"><div class="grow"><span class="t">${e(b.file || 'Mutasi')}</span><div class="s">${U.fmtDT(b.at)} · ${e(b.by)} · ${b.n} baris</div></div><button class="btn sm ghost" data-db="${b.id}">Hapus impor ini</button></div>`).join('')}</div></div>` : ''}`;
        const go = () => { draw(); };
        U.$('#imp').onclick = () => { if (!banks.length) return U.toast('Tambahkan rekening bank terlebih dahulu', 'err'); importDialog(f.acc, (acc) => { f.acc = acc; f.month = ''; go(); }); };
        const fa = U.$('#fa'); if (fa) fa.onchange = () => { f.acc = fa.value; f.month = ''; go(); };
        U.$('#fm').onchange = (ev) => { f.month = ev.target.value; go(); };
        U.$('#fs').onchange = (ev) => { f.st = ev.target.value; go(); };
        U.$('#fd').onchange = (ev) => { f.debit = ev.target.checked; go(); };
        const au = U.$('#auto'); if (au) au.onclick = () => { const n = Svc.autoMatch(); U.toast(n ? `${n} mutasi cocok otomatis` : 'Tidak ada yang bisa dicocokkan otomatis — cocokkan manual'); go(); };
        U.$$('[data-mt]', el).forEach(b => b.onclick = () => matchDialog(DB.get('bankStatements', b.dataset.mt), go));
        U.$$('[data-np]', el).forEach(b => b.onclick = () => {
          const l = DB.get('bankStatements', b.dataset.np);
          Pages._paymentForm({ customerId: guessCustomer(l.desc), amount: l.amount, date: l.date > U.today() ? U.today() : l.date, bankAccountId: l.bankAccountId, method: 'Transfer', ref: l.desc.slice(0, 60), note: 'Dari mutasi bank',
            onSaved: (p) => { try { Svc.matchLine(l.id, p.id); } catch (err) { U.toast(err.message, 'err'); } setTimeout(go, 50); } });
        });
        U.$$('[data-ig]', el).forEach(b => b.onclick = async () => { const why = await U.prompt('Keterangan (mis. bunga bank, setoran modal, transfer antar-rekening)', 'Abaikan mutasi', 'Keterangan'); if (why === null || why === undefined) return; Svc.setLineStatus(b.dataset.ig, 'abaikan', why || ''); go(); });
        U.$$('[data-un]', el).forEach(b => b.onclick = () => { Svc.setLineStatus(b.dataset.un, 'belum'); go(); });
        U.$$('[data-db]', el).forEach(b => b.onclick = async () => { if (await U.confirm('Hapus semua baris dari impor ini? Pencocokannya ikut terhapus; pembayaran tidak terpengaruh.', 'Hapus impor', 'Hapus', 'danger')) { Svc.deleteBatch(b.dataset.db); go(); } });
      };
      draw();
    },
  };
  Pages._reconParse = { parseAmount, parseDate, detect, toRows };
})();
