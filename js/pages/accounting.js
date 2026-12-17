/* Akuntansi: laba rugi, neraca, neraca saldo, buku besar, jurnal umum, bagan akun, jurnal manual */
'use strict';
(() => {
  const e = U.esc;
  const TABS = [['laba-rugi', 'Laba rugi'], ['neraca', 'Neraca'], ['neraca-saldo', 'Neraca saldo'], ['buku-besar', 'Buku besar'], ['jurnal', 'Jurnal umum'], ['manual', 'Jurnal manual'], ['akun', 'Bagan akun']];
  const money = (v) => v === '' || v == null ? '' : U.rpS(v);

  // Bangun objek laporan (dipakai untuk tampilan, PDF, dan Excel)
  function build(tab, f) {
    const sc = { companyId: f.c, branchId: f.b };
    const scopeTxt = [f.c ? 'Perusahaan: ' + Ops.coName(f.c) : (Ops.companies().length > 1 ? 'Semua perusahaan' : ''), f.b ? 'Cabang: ' + Ops.brName(f.b) : ''].filter(Boolean).join(' · ');
    const per = `Periode ${U.d(f.from)} s.d. ${U.d(f.to)}`;
    const sub = (x) => [x, scopeTxt].filter(Boolean).join(' · ');
    if (tab === 'laba-rugi') {
      const P = Ledger.profitLoss({ from: f.from, to: f.to, ...sc });
      const row = (a, sign) => ({ code: a.code, label: '   ' + a.name, value: sign * (a.normal === 'K' ? a.bal : -a.bal) });
      const rows = [{ code: '', label: 'PENDAPATAN', value: '' }, ...P.rev.map(a => row(a, 1)), { code: '', label: 'Total pendapatan bersih', value: P.R, b: 1 },
        { code: '', label: 'HARGA POKOK', value: '' }, ...P.cogs.map(a => row(a, 1)), { code: '', label: 'Total harga pokok', value: -P.C, b: 1 }, { code: '', label: 'LABA KOTOR', value: P.gross, b: 2 },
        { code: '', label: 'BEBAN OPERASIONAL', value: '' }, ...P.opex.map(a => row(a, 1)), { code: '', label: 'Total beban', value: -P.O, b: 1 }, { code: '', label: 'LABA (RUGI) BERSIH', value: P.net, b: 2 }];
      return { title: 'Laporan Laba Rugi', subtitle: sub(per), columns: [{ key: 'code', label: 'Akun' }, { key: 'label', label: 'Keterangan' }, { key: 'value', label: 'Jumlah', num: true, money: true }], rows,
        summary: [{ label: 'Pendapatan bersih', value: U.rp(P.R) }, { label: 'Laba kotor', value: U.rpS(P.gross) }, { label: 'Beban operasional', value: U.rp(P.O) }, { label: 'Laba bersih', value: U.rpS(P.net) }] };
    }
    if (tab === 'neraca') {
      const B = Ledger.balanceSheet(f.to, sc);
      const line = (a) => ({ code: a.code, label: '   ' + a.name, value: a.contra ? -a.bal : a.bal });
      const rows = [{ code: '', label: 'ASET', value: '' }, ...B.A.map(line), { code: '', label: 'TOTAL ASET', value: B.tA, b: 2 },
        { code: '', label: 'KEWAJIBAN', value: '' }, ...B.L.map(line), { code: '', label: 'Total kewajiban', value: B.tL, b: 1 },
        { code: '', label: 'EKUITAS', value: '' }, ...B.Q.map(line), { code: '', label: '   Laba ditahan tahun-tahun sebelumnya', value: B.prev }, { code: '', label: `   Laba tahun berjalan ${f.to.slice(0, 4)}`, value: B.cur },
        { code: '', label: 'Total ekuitas', value: B.tQ, b: 1 }, { code: '', label: 'TOTAL KEWAJIBAN & EKUITAS', value: B.tL + B.tQ, b: 2 }];
      return { title: 'Neraca', subtitle: sub(`Per ${U.dLong(f.to)}`), columns: [{ key: 'code', label: 'Akun' }, { key: 'label', label: 'Keterangan' }, { key: 'value', label: 'Jumlah', num: true, money: true }], rows,
        summary: [{ label: 'Total aset', value: U.rp(B.tA) }, { label: 'Total kewajiban', value: U.rp(B.tL) }, { label: 'Total ekuitas', value: U.rpS(B.tQ) }, { label: 'Keseimbangan', value: B.ok ? 'Seimbang ✓' : 'TIDAK SEIMBANG' }], ok: B.ok };
    }
    if (tab === 'neraca-saldo') {
      const T = Ledger.trial({ to: f.to, ...sc });
      return { title: 'Neraca Saldo', subtitle: sub(`Per ${U.dLong(f.to)}`), columns: [{ key: 'code', label: 'Kode' }, { key: 'name', label: 'Nama akun' }, { key: 'type', label: 'Kelompok' }, { key: 'd', label: 'Debit', num: true, money: true }, { key: 'k', label: 'Kredit', num: true, money: true }],
        rows: T.rows, totals: { d: T.d, k: T.k }, summary: [{ label: 'Total debit', value: U.rp(T.d) }, { label: 'Total kredit', value: U.rp(T.k) }, { label: 'Selisih', value: U.rp(T.d - T.k) }] };
    }
    if (tab === 'buku-besar') {
      const key = f.acc || '1-1200', L = Ledger.ledger(key, { from: f.from, to: f.to, ...sc });
      const rows = [{ date: f.from, no: '', desc: 'Saldo awal', src: '', d: '', k: '', bal: L.open }, ...L.rows];
      return { title: `Buku Besar — ${L.acc.code} ${L.acc.name}`, subtitle: sub(per), columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'no', label: 'Nomor' }, { key: 'desc', label: 'Keterangan' }, { key: 'src', label: 'Sumber' }, { key: 'd', label: 'Debit', num: true, money: true }, { key: 'k', label: 'Kredit', num: true, money: true }, { key: 'bal', label: 'Saldo', num: true, money: true }],
        rows, totals: { d: U.sum(L.rows, 'd'), k: U.sum(L.rows, 'k'), bal: L.close }, summary: [{ label: 'Saldo awal', value: U.rpS(L.open) }, { label: 'Mutasi debit', value: U.rp(U.sum(L.rows, 'd')) }, { label: 'Mutasi kredit', value: U.rp(U.sum(L.rows, 'k')) }, { label: 'Saldo akhir', value: U.rpS(L.close) }] };
    }
    if (tab === 'jurnal') {
      const E = Ledger.entries({ from: f.from, to: f.to, ...sc }), rows = [];
      E.forEach(x => x.lines.forEach((l, i) => { const a = Ledger.acc(l.acc); rows.push({ date: i ? '' : x.date, no: i ? '' : x.no, desc: i ? '' : x.desc, acc: `${a.code} ${a.name}`, d: l.d || '', k: l.k || '' }); }));
      const d = U.sum(E.flatMap(x => x.lines), 'd'), k = U.sum(E.flatMap(x => x.lines), 'k');
      return { title: 'Jurnal Umum', subtitle: sub(per + ' · dibentuk otomatis dari transaksi + jurnal manual'), columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'no', label: 'Nomor' }, { key: 'desc', label: 'Keterangan' }, { key: 'acc', label: 'Akun' }, { key: 'd', label: 'Debit', num: true, money: true }, { key: 'k', label: 'Kredit', num: true, money: true }],
        rows, totals: { d, k }, summary: [{ label: 'Jumlah jurnal', value: String(E.length) }, { label: 'Total debit', value: U.rp(d) }, { label: 'Total kredit', value: U.rp(k) }] };
    }
    return null;
  }
  function journalForm(onSaved) {
    const accs = Ledger.accounts();
    const opts = (sel) => `<option value="">— Pilih akun —</option>` + accs.map(a => `<option value="${e(a.key)}" ${a.key === sel ? 'selected' : ''}>${e(a.code)} · ${e(a.name)}</option>`).join('');
    const line = (l = {}) => `<tr><td><select class="input" data-acc>${opts(l.acc)}</select></td><td><input class="input" data-memo placeholder="Keterangan baris"></td><td><input class="input num" data-d placeholder="0"></td><td><input class="input num" data-k placeholder="0"></td><td><button class="btn ghost sm" type="button" data-x>✕</button></td></tr>`;
    U.modal({
      title: 'Jurnal umum manual', size: 'xl',
      body: `<form class="form-grid g3" id="jf"><div class="field"><label>Tanggal</label><input class="input" type="date" name="date" value="${U.today()}"></div>
          <div class="field" style="grid-column:span 2"><label>Keterangan <span class="req">*</span></label><input class="input" name="desc" placeholder="mis. Setoran modal awal, penyusutan Desember, pinjaman bank"></div>${UI.scopeFields({})}</form>
        <p class="hint">Transaksi penjualan, pembayaran, pembelian, stok dan pengeluaran sudah dijurnal otomatis — jurnal manual hanya untuk transaksi lain seperti setoran modal, saldo awal kas/bank, aset tetap, penyusutan, pinjaman, atau prive.</p>
        <div class="table-wrap"><table class="tbl"><thead><tr><th style="min-width:260px">Akun</th><th>Keterangan</th><th style="width:160px">Debit</th><th style="width:160px">Kredit</th><th></th></tr></thead><tbody id="jl">${line()}${line()}</tbody>
        <tfoot><tr><td colspan="2"><button class="btn sm" type="button" id="jadd">+ Tambah baris</button></td><td class="num" id="jd"></td><td class="num" id="jk"></td><td></td></tr></tfoot></table></div><div id="jbal" class="hint" style="text-align:right"></div>`,
      onOpen: (m) => {
        UI.bindScope(m);
        const sum = () => { const d = U.sum(U.$$('[data-d]', m), i => U.toInt(i.value)), k = U.sum(U.$$('[data-k]', m), i => U.toInt(i.value)); U.$('#jd', m).textContent = U.rp(d); U.$('#jk', m).textContent = U.rp(k); U.$('#jbal', m).innerHTML = d === k ? (d ? '<span class="text-ok">Seimbang ✓</span>' : '') : `<span class="text-danger">Selisih ${U.rp(Math.abs(d - k))}</span>`; };
        const bind = () => { U.$$('#jl tr', m).forEach(tr => { U.$$('[data-d],[data-k]', tr).forEach(i => { i.oninput = sum; i.onblur = () => { i.value = U.toInt(i.value) ? U.fmtN(U.toInt(i.value)) : ''; }; }); U.$('[data-x]', tr).onclick = () => { if (U.$$('#jl tr', m).length > 2) tr.remove(); sum(); }; }); sum(); };
        U.$('#jadd', m).onclick = () => { U.$('#jl', m).insertAdjacentHTML('beforeend', line()); bind(); };
        bind();
      },
      buttons: [{ label: 'Batal' }, { label: 'Simpan jurnal', cls: 'primary', onClick: (m) => {
        const d = U.formData(U.$('#jf', m));
        d.lines = U.$$('#jl tr', m).map(tr => ({ acc: U.$('[data-acc]', tr).value, memo: U.$('[data-memo]', tr).value, debit: U.toInt(U.$('[data-d]', tr).value), credit: U.toInt(U.$('[data-k]', tr).value) }));
        const j = Ops.saveJournal(d); U.toast(`Jurnal ${j.no} tersimpan`, 'ok'); onSaved();
      } }],
    });
  }
  function accountForm(a = {}, onSaved) {
    U.modal({
      title: a.id ? `Ubah akun ${a.code}` : 'Tambah akun', size: 'md',
      body: `<form class="form-grid" style="grid-template-columns:1fr"><div class="field"><label>Kode akun</label><input class="input" name="code" value="${e(a.code || '')}" placeholder="mis. 1-2010" ${a.id ? 'disabled' : ''}><span class="hint">Awalan: 1 aset · 2 kewajiban · 3 ekuitas · 4 pendapatan · 5 harga pokok · 6 beban</span></div>
        <div class="field"><label>Nama akun</label><input class="input" name="name" value="${e(a.name || '')}" placeholder="mis. Kendaraan operasional"></div>
        <label class="check"><input type="checkbox" name="contra" ${a.contra ? 'checked' : ''}> Akun lawan (saldo normal berlawanan, mis. akumulasi penyusutan)</label></form>`,
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { const d = U.formData(U.$('form', m)); if (a.id) d.code = a.code; Ops.saveAccount(d, a.id); U.toast('Akun tersimpan', 'ok'); onSaved(); } }],
    });
  }

  Pages.akuntansi = {
    title: 'Akuntansi', perm: 'accounting.view',
    render(el, _, q) {
      const tab = q.tab || 'laba-rugi', T = U.today(), sc = Ops.scope();
      const f = { from: q.from || `${T.slice(0, 4)}-01-01`, to: q.to || T, c: q.c ?? sc.c, b: q.b ?? sc.b, acc: q.acc || '1-1200' };
      const nav = (patch) => { const p = new URLSearchParams({ tab, from: f.from, to: f.to, c: f.c, b: f.b, acc: f.acc, ...patch }); App.go('#/akuntansi?' + p); };
      const multiCo = Ops.companies().length > 1;
      el.innerHTML = `${UI.head('Akuntansi', 'Jurnal dibentuk otomatis dari setiap transaksi sah — tidak ada saldo yang diketik manual', Auth.can('journal.manage') ? '<button class="btn primary" id="nj">+ Jurnal manual</button>' : '')}
        <div class="tabs">${TABS.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div>
        ${['akun', 'manual'].includes(tab) ? '' : `<div class="card" style="padding:12px 14px;margin-bottom:12px"><div class="toolbar" style="margin:0">
          ${['neraca', 'neraca-saldo'].includes(tab) ? '' : `<div class="field"><label>Dari tanggal</label><input type="date" class="input" id="af" value="${e(f.from)}"></div>`}
          <div class="field"><label>${['neraca', 'neraca-saldo'].includes(tab) ? 'Per tanggal' : 'Sampai tanggal'}</label><input type="date" class="input" id="at" value="${e(f.to)}"></div>
          ${tab === 'buku-besar' ? `<div class="field"><label>Akun</label><select class="input" id="aa" style="max-width:320px">${Ledger.accounts().map(a => `<option value="${e(a.key)}" ${a.key === f.acc ? 'selected' : ''}>${e(a.code)} · ${e(a.name)}</option>`).join('')}</select></div>` : ''}
          ${multiCo ? `<div class="field"><label>Perusahaan</label><select class="input" id="ac"><option value="">Gabungan semua</option>${Ops.companies().map(c => `<option value="${c.id}" ${f.c === c.id ? 'selected' : ''}>${e(c.name)}</option>`).join('')}</select></div>` : ''}
          ${DB.s.branches.length ? `<div class="field"><label>Cabang</label><select class="input" id="ab"><option value="">Semua cabang</option>${DB.s.branches.map(b => `<option value="${b.id}" ${f.b === b.id ? 'selected' : ''}>${e(b.name)}</option>`).join('')}</select></div>` : ''}
          <button class="btn primary" id="ago">Tampilkan</button></div></div>`}<div id="out"></div>`;
      U.$$('[data-t]', el).forEach(b => b.onclick = () => { App.go(`#/akuntansi?tab=${b.dataset.t}&from=${f.from}&to=${f.to}&c=${f.c}&b=${f.b}`); });
      const go = U.$('#ago', el);
      if (go) go.onclick = () => nav({ from: U.$('#af') ? U.$('#af').value : f.from, to: U.$('#at').value, acc: U.$('#aa') ? U.$('#aa').value : f.acc, c: U.$('#ac') ? U.$('#ac').value : '', b: U.$('#ab') ? U.$('#ab').value : '' });
      const nj = U.$('#nj', el); if (nj) nj.onclick = () => journalForm(() => App.go('#/akuntansi?tab=manual'));
      const out = U.$('#out');
      if (tab === 'akun') {
        out.innerHTML = `<div class="card"><div class="card-h"><h3>Bagan akun</h3>${Auth.can('journal.manage') ? '<button class="btn sm" id="aadd" style="margin-left:auto">+ Tambah akun</button>' : ''}</div><div class="table-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Nama akun</th><th>Kelompok</th><th>Saldo normal</th><th>Keterangan</th><th></th></tr></thead><tbody>
          ${Ledger.accounts().map(a => `<tr><td><b>${e(a.code)}</b></td><td>${e(a.name)}</td><td>${e(a.type)}</td><td>${a.normal === 'D' ? 'Debit' : 'Kredit'}</td><td class="small muted">${a.dynamic ? 'otomatis dari ' + (a.key.startsWith('bank:') ? 'rekening bank' : 'kategori pengeluaran') : a.custom ? 'akun tambahan' : 'akun bawaan'}</td>
            <td class="act">${a.custom && Auth.can('journal.manage') ? `<button class="btn sm" data-ea="${a.id}">Ubah</button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
        const ad = U.$('#aadd'); if (ad) ad.onclick = () => accountForm({}, () => App.render());
        U.$$('[data-ea]', out).forEach(b => b.onclick = () => accountForm(DB.s.accounts.find(a => a.id === b.dataset.ea), () => App.render()));
        return;
      }
      if (tab === 'manual') {
        UI.dataTable(out, { rows: () => DB.s.journals.filter(j => Ops.inScope(j)), search: j => `${j.no} ${j.desc}`, sort: 1, empty: 'Belum ada jurnal manual', emptyIcon: 'book', emptyAction: Auth.can('journal.manage') ? 'Buat jurnal' : '', onEmptyAction: () => journalForm(() => App.render()),
          columns: [{ label: 'Nomor', render: j => `<b>${e(j.no)}</b>`, sortVal: j => j.no }, { label: 'Tanggal', render: j => U.d(j.date), sortVal: j => j.date + j.no }, { label: 'Keterangan', render: j => `${e(j.desc)}${j.status === 'batal' ? `<div class="small text-danger">Dibatalkan: ${e(j.cancelReason)}</div>` : ''}` },
            { label: 'Akun', render: j => j.lines.map(l => { const a = Ledger.acc(l.acc); return `<div class="small">${l.credit ? '&nbsp;&nbsp;&nbsp;' : ''}${e(a.code)} ${e(a.name)} <b>${U.rp(l.debit || l.credit)}</b> ${l.debit ? 'D' : 'K'}</div>`; }).join('') },
            { label: 'Nilai', num: true, render: j => `<b style="${j.status === 'batal' ? 'text-decoration:line-through' : ''}">${U.rp(j.total)}</b>` },
            { label: '', cls: 'act', render: j => j.status !== 'batal' && Auth.can('trx.cancel') ? `<button class="btn sm danger" data-cj="${j.id}">Batalkan</button>` : '' }],
          after: (b) => U.$$('[data-cj]', b).forEach(x => x.onclick = async () => { const why = await UI.ask('Alasan pembatalan jurnal'); if (why) { try { Ops.cancelJournal(x.dataset.cj, why); App.render(); } catch (err) { U.toast(err.message, 'err'); } } }) });
        return;
      }
      const r = build(tab, f);
      out.innerHTML = `<div class="card"><div class="card-h"><div><h3>${e(r.title)}</h3><div class="small muted">${e(r.subtitle)}</div></div><div class="actions"><button class="btn sm" id="xpdf">PDF / Cetak</button><button class="btn sm gold" id="xxls">Excel</button></div></div>
        ${r.ok === false ? '<div class="alert danger" style="margin:12px">Neraca tidak seimbang — hubungi administrator.</div>' : ''}
        ${r.summary ? `<div class="card-b grid g4" style="padding-bottom:0">${r.summary.map(s => `<div class="summary-box"><div class="small muted">${e(s.label)}</div><div class="bold" style="font-size:16px">${e(s.value)}</div></div>`).join('')}</div>` : ''}
        <div class="table-wrap" style="margin-top:8px"><table class="tbl acc-tbl"><thead><tr>${r.columns.map(c => `<th class="${c.num ? 'num' : ''}">${e(c.label)}</th>`).join('')}</tr></thead><tbody>
        ${r.rows.map(row => `<tr class="${row.b === 2 ? 'acc-total' : row.b === 1 ? 'acc-sub' : row.value === '' && row.label ? 'acc-head' : ''}">${r.columns.map(c => { const v = row[c.key]; return `<td class="${c.num ? 'num' : ''}">${c.money ? money(v) : c.date ? (v ? U.d(v) : '') : e(v ?? '')}</td>`; }).join('')}</tr>`).join('') || `<tr><td colspan="${r.columns.length}" class="muted">Belum ada transaksi pada periode ini</td></tr>`}</tbody>
        ${r.totals && r.rows.length ? `<tfoot><tr>${r.columns.map((c, i) => `<td class="${c.num ? 'num' : ''}">${i === 0 ? 'TOTAL' : r.totals[c.key] !== undefined ? money(r.totals[c.key]) : ''}</td>`).join('')}</tr></tfoot>` : ''}</table></div></div>`;
      U.$('#xpdf').onclick = () => Docs.report(r);
      U.$('#xxls').onclick = async () => { try { await Reports.excel(r); U.toast('File Excel diunduh', 'ok'); } catch (err) { U.toast(err.message, 'err'); } };
    },
  };
  Pages._accounting = { build };
})();
