/* Pemasok, pembelian barang/jasa, utang usaha & pembayaran ke pemasok */
'use strict';
(() => {
  const e = U.esc;
  const badge = (pu) => { const [l, c] = Ops.purchaseStatus(pu); return `<span class="badge ${c}">${l}</span>`; };
  const supOptions = (sel, empty = '— Pilih pemasok —') => U.opt(DB.s.suppliers.filter(s => s.status === 'Aktif' || s.id === sel).sort(U.by('name', 1)), sel, 'id', s => `${s.name} (${s.code})`, empty);
  const coLine = (d) => Ops.multi() ? `<div class="small muted">${e(Ops.coName(d.companyId))}${d.branchId ? ' · ' + e(Ops.brName(d.branchId)) : ''}</div>` : '';

  // ================= PEMASOK =================
  function supplierForm(x = {}, onSaved) {
    U.modal({
      title: x.id ? `Ubah pemasok — ${x.code}` : 'Tambah pemasok', size: 'lg',
      body: `<form class="form-grid">
        <div class="field full"><label>Nama pemasok <span class="req">*</span></label><input class="input" name="name" value="${e(x.name)}"></div>
        <div class="field"><label>Nama kontak</label><input class="input" name="pic" value="${e(x.pic)}"></div>
        <div class="field"><label>Telepon / WhatsApp</label><input class="input" name="phone" value="${e(x.phone)}"></div>
        <div class="field"><label>Email</label><input class="input" type="email" name="email" value="${e(x.email)}"></div>
        <div class="field"><label>NPWP</label><input class="input" name="npwp" value="${e(x.npwp)}"></div>
        <div class="field full"><label>Alamat</label><input class="input" name="address" value="${e(x.address)}"></div>
        <div class="field"><label>Kota</label><input class="input" name="city" value="${e(x.city)}"></div>
        <div class="field"><label>Termin pembayaran (hari)</label><input class="input" type="number" min="0" name="termDays" value="${e(x.termDays ?? 30)}"></div>
        <div class="field full"><label>Rekening pemasok (untuk transfer)</label><input class="input" name="bankInfo" value="${e(x.bankInfo)}" placeholder="mis. BRI 0123-01-000123-30-1 a.n. PT Contoh"></div>
        <div class="field"><label>Status</label><select class="input" name="status">${U.opt(['Aktif', 'Nonaktif'], x.status || 'Aktif')}</select></div>
        <div class="field full"><label>Catatan</label><input class="input" name="note" value="${e(x.note)}"></div></form>`,
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { const s = Ops.saveSupplier(U.formData(U.$('form', m)), x.id); U.toast('Pemasok tersimpan', 'ok'); onSaved(s); } }],
    });
  }
  function supplierDetail(el, id) {
    const s = DB.s.suppliers.find(x => x.id === id);
    if (!s) { el.innerHTML = '<div class="alert warn">Pemasok tidak ditemukan</div>'; return; }
    const pays = Ops.payables(id), open = pays.filter(r => r.outstanding > 0);
    const purchases = DB.s.purchases.filter(p => p.supplierId === id).sort(U.by('date', -1));
    const sp = DB.s.supplierPayments.filter(p => p.supplierId === id).sort(U.by('date', -1));
    el.innerHTML = `${UI.head(s.name, `${e(s.code)} · ${e(s.city || '')} ${s.phone ? '· ' + e(s.phone) : ''}`, `<a class="btn" href="#/pemasok">Kembali</a>${Auth.can('purchase.manage') ? '<button class="btn" id="ed">Ubah</button><a class="btn" href="#/pembelian/baru?s=' + id + '">+ Pembelian</a>' : ''}${Auth.can('purchase.pay') && open.length ? '<button class="btn primary" id="pay">Bayar utang</button>' : ''}`)}
      <div class="grid g4 kpis">${UI.kpi('Total pembelian', U.rp(U.sum(pays, 'total')), `${pays.length} transaksi`)}${UI.kpi('Sudah dibayar', U.rp(U.sum(pays, 'paid')), '', 'ok')}
        ${UI.kpi('Sisa utang', U.rp(U.sum(open, 'outstanding')), `${open.length} pembelian`, open.length ? 'warn' : '')}${UI.kpi('Lewat jatuh tempo', U.rp(U.sum(open.filter(r => (r.pu.dueDate || '') < U.today()), 'outstanding')), '', 'danger')}</div>
      <div class="grid g2" style="margin-top:16px;align-items:start">
        <div class="card"><div class="card-h"><h3>Riwayat pembelian</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Nomor</th><th>Tanggal</th><th>Jatuh tempo</th><th class="num">Total</th><th class="num">Sisa</th><th>Status</th></tr></thead><tbody>
          ${purchases.map(p => `<tr class="clickable" data-href="#/pembelian/${p.id}"><td><b>${e(p.no || p.draftNo)}</b></td><td>${U.d(p.date)}</td><td>${U.d(p.dueDate)}</td><td class="num">${U.rp(p.total)}</td><td class="num">${p.status === 'diterima' ? U.rp(Ops.payable(p).outstanding) : '-'}</td><td>${badge(p)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Belum ada pembelian</td></tr>'}</tbody></table></div></div>
        <div class="card"><div class="card-h"><h3>Data pemasok</h3></div><div class="card-b"><div class="summary-box">
          ${[['Kontak', s.pic], ['Telepon', s.phone], ['Email', s.email], ['NPWP', s.npwp], ['Alamat', s.address], ['Termin', (s.termDays ?? 30) + ' hari'], ['Rekening', s.bankInfo], ['Catatan', s.note]].map(([k, v]) => `<div class="r"><span>${k}</span><b>${e(v || '-')}</b></div>`).join('')}</div>
          <h4 style="margin:16px 0 6px">Pembayaran ke pemasok</h4>${sp.map(p => `<div class="list-row"><div class="grow"><span class="t">${e(p.no)} ${p.status === 'batal' ? UI.pill('Batal', 'b-batal') : ''}</span><div class="s">${U.d(p.date)} · ${e(p.method)}</div></div><b>${U.rp(p.amount)}</b></div>`).join('') || '<p class="muted">Belum ada</p>'}</div></div></div>`;
    U.$$('tr[data-href]', el).forEach(tr => tr.onclick = () => App.go(tr.dataset.href));
    const ed = U.$('#ed', el); if (ed) ed.onclick = () => supplierForm(s, () => App.render());
    const pay = U.$('#pay', el); if (pay) pay.onclick = () => payForm({ supplierId: id }, () => App.render());
  }
  Pages.pemasok = {
    title: 'Pemasok', perm: 'purchase.manage',
    render(el, parts) {
      if (parts[0]) return supplierDetail(el, parts[0]);
      el.innerHTML = UI.head('Data Pemasok', 'Pemasok barang & jasa serta sisa utang perusahaan kepada mereka', '<button class="btn primary" id="add">+ Tambah pemasok</button>') + '<div id="dt"></div>';
      UI.dataTable(U.$('#dt'), {
        rows: () => DB.s.suppliers, search: s => `${s.code} ${s.name} ${s.pic} ${s.city} ${s.phone}`, sort: 1, dir: 1, rowHref: s => '#/pemasok/' + s.id,
        empty: 'Belum ada pemasok', emptyIcon: 'store', emptyAction: 'Tambah pemasok', onEmptyAction: () => U.$('#add').click(),
        columns: [
          { label: 'Kode', render: s => `<b>${e(s.code)}</b>`, sortVal: s => s.code },
          { label: 'Nama', render: s => `${e(s.name)}<div class="small muted">${e(s.pic || '')}</div>`, sortVal: s => s.name },
          { label: 'Kota', render: s => e(s.city || '-') },
          { label: 'Telepon', render: s => e(s.phone || '-') },
          { label: 'Sisa utang', num: true, render: s => { const v = U.sum(Ops.payables(s.id), 'outstanding'); return v ? `<b>${U.rp(v)}</b>` : '<span class="muted">-</span>'; }, sortVal: s => U.sum(Ops.payables(s.id), 'outstanding') },
          { label: 'Status', render: s => UI.pill(s.status, s.status === 'Aktif' ? 'b-lunas' : 'b-draf') },
        ],
      });
      U.$('#add').onclick = () => supplierForm({}, (s) => App.go('#/pemasok/' + s.id));
    },
  };

  // ================= PEMBELIAN =================
  function purchaseForm(el, id, q) {
    const pu = id ? DB.s.purchases.find(x => x.id === id) : { supplierId: q.s || '', date: U.today(), items: [], taxId: 'tx0', ...Ops.defaults() };
    if (!pu || (id && pu.status !== 'draf')) { el.innerHTML = '<div class="alert warn">Pembelian tidak dapat diubah</div>'; return; }
    el.innerHTML = `${UI.head(id ? `Ubah pembelian ${e(pu.draftNo)}` : 'Pembelian baru', 'Catat barang/jasa yang dibeli dari pemasok. Barang berstok masuk gudang saat ditandai <b>Diterima</b>.', '<a class="btn" href="#/pembelian">Batal</a>')}
      <form id="pf" class="card"><div class="card-b form-grid g3">
        <div class="field" style="grid-column:span 2"><label>Pemasok <span class="req">*</span></label><div style="display:flex;gap:6px"><select class="input" name="supplierId" id="ps">${supOptions(pu.supplierId)}</select><button type="button" class="btn" id="ns">+ Baru</button></div></div>
        <div class="field"><label>No. faktur/nota pemasok</label><input class="input" name="supplierRef" value="${e(pu.supplierRef || '')}"></div>
        <div class="field"><label>Tanggal pembelian</label><input class="input" type="date" name="date" id="pd" value="${e(pu.date)}"></div>
        <div class="field"><label>Jatuh tempo pembayaran</label><input class="input" type="date" name="dueDate" id="pdd" value="${e(pu.dueDate || '')}"></div>
        ${UI.scopeFields(pu)}
        <div class="field full"><label>Catatan</label><input class="input" name="note" value="${e(pu.note || '')}"></div>
        <div class="field"><label>Lampiran nota (maks. 2 MB)</label><input class="input" type="file" id="att" accept="image/*,.pdf"></div></div></form>
      <div class="card" style="margin-top:16px"><div class="card-h"><h3>Rincian pembelian</h3><span class="hint" style="margin-left:auto">Harga = harga beli per satuan (sebelum PPN)</span></div><div class="card-b" id="items"></div></div>
      <div class="sticky-actions"><button class="btn" id="sv">Simpan draf</button>${Auth.can('purchase.manage') ? '<button class="btn primary" id="rc">Simpan & terima barang</button>' : ''}</div>`;
    UI.bindScope(el);
    const ed = UI.itemsEditor(U.$('#items'), pu, { priceField: 'cost', keepTax: true, showStock: true });
    const setDue = () => { const s = DB.s.suppliers.find(x => x.id === U.$('#ps').value); if (s && !U.$('#pdd').value) U.$('#pdd').value = U.addDays(U.$('#pd').value || U.today(), U.toInt(s.termDays ?? 30)); };
    U.$('#ps').onchange = setDue;
    U.$('#ns').onclick = () => supplierForm({}, (s) => { const sel = U.$('#ps'); sel.innerHTML = supOptions(s.id); sel.value = s.id; setDue(); });
    const save = async (receive) => {
      try {
        const d = { ...U.formData(U.$('#pf')), ...ed.value() };
        const f = U.$('#att').files[0]; if (f) d.attachment = await U.fileToDataURL(f);
        if (receive && !(await U.confirm('Tandai barang sudah diterima? Stok bertambah dan utang ke pemasok tercatat. Pembelian yang diterima tidak dapat diubah lagi.', 'Terima barang', 'Terima'))) return;
        const p = Ops.savePurchase(d, id, receive);
        U.toast(receive ? `Pembelian ${p.no} diterima` : 'Draf pembelian tersimpan', 'ok'); App.go('#/pembelian/' + p.id);
      } catch (err) { U.toast(err.message, 'err'); }
    };
    U.$('#sv').onclick = () => save(false);
    const rc = U.$('#rc'); if (rc) rc.onclick = () => save(true);
  }
  function purchaseDetail(el, id) {
    const pu = DB.s.purchases.find(x => x.id === id);
    if (!pu) { el.innerHTML = '<div class="alert warn">Pembelian tidak ditemukan</div>'; return; }
    const t = Calc.totals(pu), r = pu.status === 'diterima' ? Ops.payable(pu) : null;
    const sp = DB.s.supplierPayments.filter(p => p.allocations.some(a => a.purchaseId === id));
    const moves = DB.s.stockMoves.filter(m => m.refType === 'BLI' && m.refId === id);
    const A = ['<a class="btn" href="#/pembelian">Kembali</a>', '<button class="btn" id="pdf">PDF / Cetak</button>'];
    if (pu.status === 'draf' && Auth.can('purchase.manage')) A.push(`<a class="btn" href="#/pembelian/edit/${id}">Ubah</a>`, '<button class="btn danger" id="del">Hapus draf</button>', '<button class="btn primary" id="rcv">Terima barang</button>');
    if (r && r.outstanding > 0 && Auth.can('purchase.pay')) A.push('<button class="btn primary" id="pay">Bayar</button>');
    if (pu.status === 'diterima' && Auth.can('trx.cancel')) A.push('<button class="btn danger" id="cx">Batalkan</button>');
    el.innerHTML = `${UI.head(`Pembelian ${e(pu.no || pu.draftNo)}`, `${badge(pu)} · ${e(Ops.supName(pu.supplierId))}`, A.join(''))}
      ${pu.status === 'batal' ? `<div class="alert danger">Dibatalkan ${U.fmtDT(pu.cancelledAt)} oleh ${e(pu.cancelledBy)}. Alasan: ${e(pu.cancelReason)}</div>` : ''}
      ${pu.status === 'draf' ? '<div class="alert info">Masih draf: stok dan utang belum tercatat sampai barang ditandai <b>Diterima</b>.</div>' : ''}
      <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);align-items:start">
        <div class="card"><div class="card-h"><h3>Rincian</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Uraian</th><th class="num">Jumlah</th><th>Satuan</th><th class="num">Harga</th><th class="num">Jumlah harga</th></tr></thead><tbody>
          ${pu.items.map((it, i) => { const p = DB.get('products', it.productId); return `<tr><td>${e(it.desc)}${Ops.tracked(p) ? ' ' + UI.pill('stok', 'b-sebagian') : ''}</td><td class="num">${U.fmtN(it.qty)}</td><td>${e(it.unit)}</td><td class="num">${U.rp(it.price)}</td><td class="num">${U.rp(t.lines[i].net)}</td></tr>`; }).join('')}</tbody></table></div>
          <div class="card-b"><div class="summary-box" style="max-width:340px;margin-left:auto"><div class="r"><span>Subtotal</span><span>${U.rp(t.gross)}</span></div>${t.discount ? `<div class="r"><span>Potongan</span><span>- ${U.rp(t.discount)}</span></div>` : ''}<div class="r"><span>PPN masukan (${U.num(pu.taxRate)}%)</span><span>${U.rp(t.tax)}</span></div>${t.extra ? `<div class="r"><span>${e(pu.extraLabel || 'Biaya tambahan')}</span><span>${U.rp(t.extra)}</span></div>` : ''}<div class="r total"><span>Total</span><span>${U.rp(pu.total)}</span></div>
          ${r ? `<div class="r"><span>Sudah dibayar</span><span>${U.rp(r.paid)}</span></div><div class="r total"><span>Sisa utang</span><span>${U.rp(r.outstanding)}</span></div>` : ''}</div></div></div>
        <div class="card"><div class="card-h"><h3>Informasi</h3></div><div class="card-b"><div class="summary-box">
          ${[['Pemasok', Ops.supName(pu.supplierId)], ['No. nota pemasok', pu.supplierRef], ['Tanggal', U.d(pu.date)], ['Jatuh tempo', U.d(pu.dueDate)], ...(Ops.multi() ? [['Perusahaan', Ops.coName(pu.companyId)], ['Cabang', Ops.brName(pu.branchId)]] : []), ['Diterima', pu.receivedAt ? `${U.fmtDT(pu.receivedAt)} · ${pu.receivedBy}` : '-'], ['Catatan', pu.note]].map(([k, v]) => `<div class="r"><span>${k}</span><b>${e(v || '-')}</b></div>`).join('')}</div>
          ${pu.attachment ? '<button class="btn sm" id="att" style="margin-top:10px">📎 Lihat lampiran</button>' : ''}
          ${moves.length ? `<h4 style="margin:16px 0 6px">Mutasi stok</h4>${moves.map(m => `<div class="list-row"><div class="grow"><span class="t">${e((DB.get('products', m.productId) || {}).name || '-')}</span><div class="s">${U.d(m.date)} · ${m.type === 'beli' ? 'masuk' : 'batal'}</div></div><b>${m.qty > 0 ? '+' : ''}${U.fmtN(m.qty)}</b></div>`).join('')}` : ''}
          ${sp.length ? `<h4 style="margin:16px 0 6px">Pembayaran</h4>${sp.map(p => `<div class="list-row"><div class="grow"><span class="t">${e(p.no)} ${p.status === 'batal' ? UI.pill('Batal', 'b-batal') : ''}</span><div class="s">${U.d(p.date)} · ${e(p.method)}</div></div><b>${U.rp(p.allocations.find(a => a.purchaseId === id).amount)}</b></div>`).join('')}` : ''}</div></div></div>`;
    const on = (sel, fn) => { const b = U.$(sel, el); if (b) b.onclick = async () => { try { await fn(); } catch (err) { U.toast(err.message, 'err'); } }; };
    on('#pdf', () => Docs.purchase(pu));
    on('#att', () => U.openAttachment(pu.attachment));
    on('#rcv', async () => { if (await U.confirm('Tandai barang sudah diterima? Stok bertambah dan utang ke pemasok tercatat.', 'Terima barang', 'Terima')) { Ops.receivePurchase(id); U.toast('Pembelian diterima', 'ok'); App.render(); } });
    on('#del', async () => { if (await U.confirm('Hapus draf pembelian ini?', 'Hapus draf', 'Hapus', 'danger')) { Ops.deletePurchaseDraft(id); App.go('#/pembelian'); } });
    on('#cx', async () => { const why = await UI.ask(`Alasan pembatalan pembelian ${e(pu.no)}`); if (why) { Ops.cancelPurchase(id, why); U.toast('Pembelian dibatalkan, stok dikembalikan', 'ok'); App.render(); } });
    on('#pay', () => payForm({ supplierId: pu.supplierId, purchaseId: id }, () => App.render()));
  }
  Pages.pembelian = {
    title: 'Pembelian', perm: 'purchase.manage',
    render(el, parts, q) {
      if (parts[0] === 'baru') return purchaseForm(el, null, q);
      if (parts[0] === 'edit') return purchaseForm(el, parts[1], q);
      if (parts[0]) return purchaseDetail(el, parts[0]);
      const f = { st: q.status || '' };
      const list = () => DB.s.purchases.filter(p => Ops.inScope(p));
      const valid = list().filter(p => p.status === 'diterima'), ym = U.today().slice(0, 7);
      el.innerHTML = UI.head('Pembelian', 'Pembelian barang & jasa dari pemasok', '<a class="btn primary" href="#/pembelian/baru">+ Pembelian baru</a>') +
        `<div class="grid g3 kpis" style="margin-bottom:16px">${UI.kpi('Pembelian bulan ini', U.rp(U.sum(valid.filter(p => p.date.startsWith(ym)), 'total')), U.BULAN[+ym.slice(5) - 1])}${UI.kpi('Sisa utang usaha', U.rp(U.sum(valid.map(Ops.payable), 'outstanding')), '<a href="#/utang">Lihat utang usaha</a>', 'warn')}${UI.kpi('Draf belum diterima', String(list().filter(p => p.status === 'draf').length), '')}</div><div id="dt"></div>`;
      const dt = UI.dataTable(U.$('#dt'), {
        toolbar: `<select class="input" id="fs">${U.opt([{ v: '', l: 'Semua status' }, { v: 'draf', l: 'Draf' }, { v: 'diterima', l: 'Diterima' }, { v: 'batal', l: 'Dibatalkan' }], f.st, 'v', 'l')}</select>`,
        rows: () => list().filter(p => !f.st || p.status === f.st), search: p => `${p.no} ${p.draftNo} ${Ops.supName(p.supplierId)} ${p.supplierRef} ${p.items.map(i => i.desc).join(' ')}`,
        sort: 1, rowHref: p => '#/pembelian/' + p.id, empty: 'Belum ada pembelian', emptyIcon: 'truck', emptyAction: 'Buat pembelian', onEmptyAction: () => App.go('#/pembelian/baru'),
        columns: [
          { label: 'Nomor', render: p => `<b>${e(p.no || p.draftNo)}</b>${coLine(p)}`, sortVal: p => p.no || p.draftNo },
          { label: 'Tanggal', render: p => U.d(p.date), sortVal: p => p.date + (p.no || '') },
          { label: 'Pemasok', render: p => `${e(Ops.supName(p.supplierId))}${p.supplierRef ? `<div class="small muted">Nota ${e(p.supplierRef)}</div>` : ''}` },
          { label: 'Jatuh tempo', render: p => U.d(p.dueDate), sortVal: p => p.dueDate || '' },
          { label: 'Total', num: true, render: p => U.rp(p.total), sortVal: p => p.total },
          { label: 'Sisa utang', num: true, render: p => p.status === 'diterima' ? `<b>${U.rp(Ops.payable(p).outstanding)}</b>` : '-' },
          { label: 'Status', render: badge },
        ],
      });
      U.$('#fs').onchange = (ev) => { f.st = ev.target.value; dt.redraw(); };
    },
  };

  // ================= UTANG USAHA & PEMBAYARAN PEMASOK =================
  function payForm(pre = {}, onSaved) {
    let alloc = {};
    if (pre.purchaseId) { const pu = DB.s.purchases.find(x => x.id === pre.purchaseId); alloc[pre.purchaseId] = Ops.payable(pu).outstanding; }
    U.modal({
      title: 'Bayar utang ke pemasok', size: 'xl',
      body: `<form class="form-grid g3" id="spf">
        <div class="field" style="grid-column:span 2"><label>Pemasok <span class="req">*</span></label><select class="input" name="supplierId" id="ss">${supOptions(pre.supplierId)}</select></div>
        <div class="field"><label>Tanggal bayar</label><input class="input" type="date" name="date" value="${U.today()}" max="${U.today()}"></div>
        <div class="field"><label>Metode</label><select class="input" name="method">${U.opt(['Transfer', 'Tunai', 'Giro/Cek', 'Lainnya'], 'Transfer')}</select></div>
        <div class="field"><label>Dari rekening</label><select class="input" name="bankAccountId">${UI.bankOptions((DB.s.bankAccounts.find(b => b.primary) || {}).id)}</select></div>
        <div class="field"><label>No. referensi bank</label><input class="input" name="ref"></div>
        ${UI.scopeFields({})}
        <div class="field full"><label>Catatan</label><input class="input" name="note"></div></form>
        <h4 style="margin:16px 0 8px">Utang yang dibayar</h4><div id="sal"></div>`,
      onOpen: (m) => {
        UI.bindScope(m);
        const draw = () => {
          const rs = Ops.payables(U.$('#ss', m).value).filter(r => r.outstanding > 0);
          U.$('#sal', m).innerHTML = !U.$('#ss', m).value ? '<p class="muted">Pilih pemasok terlebih dahulu.</p>' : rs.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Pembelian</th><th>Jatuh tempo</th><th class="num">Total</th><th class="num">Sisa utang</th><th style="width:220px">Dibayar sekarang</th></tr></thead><tbody>
            ${rs.map(r => `<tr><td><b>${e(r.pu.no)}</b>${r.pu.supplierRef ? `<div class="small muted">Nota ${e(r.pu.supplierRef)}</div>` : ''}${coLine(r.pu)}</td><td>${U.d(r.pu.dueDate)}${(r.pu.dueDate || '') < U.today() ? ' <span class="badge b-lewat">lewat</span>' : ''}</td><td class="num">${U.rp(r.total)}</td><td class="num">${U.rp(r.outstanding)}</td>
              <td><div style="display:flex;gap:4px"><input class="input num" data-a="${r.pu.id}" value="${alloc[r.pu.id] ? U.fmtN(alloc[r.pu.id]) : ''}" placeholder="0"><button type="button" class="btn sm" data-full="${r.pu.id}">Lunas</button></div></td></tr>`).join('')}</tbody>
            <tfoot><tr><td colspan="4">TOTAL DIBAYAR</td><td class="num" id="stot"></td></tr></tfoot></table></div>` : '<div class="alert info">Tidak ada utang terbuka ke pemasok ini.</div>';
          const tot = () => { const el2 = U.$('#stot', m); if (el2) el2.textContent = U.rp(U.sum(Object.values(alloc))); };
          U.$$('[data-a]', m).forEach(inp => {
            inp.oninput = () => { alloc[inp.dataset.a] = U.toInt(inp.value); tot(); };
            inp.onblur = () => { const r = rs.find(x => x.pu.id === inp.dataset.a); let v = Math.min(U.toInt(inp.value), r.outstanding); alloc[inp.dataset.a] = v; inp.value = v ? U.fmtN(v) : ''; tot(); };
          });
          U.$$('[data-full]', m).forEach(b => b.onclick = () => { alloc[b.dataset.full] = rs.find(x => x.pu.id === b.dataset.full).outstanding; draw(); });
          tot();
        };
        U.$('#ss', m).onchange = () => { alloc = {}; draw(); };
        draw();
      },
      buttons: [{ label: 'Batal' }, { label: 'Simpan pembayaran', cls: 'primary', onClick: (m) => {
        const d = U.formData(U.$('#spf', m));
        d.allocations = Object.entries(alloc).filter(([, v]) => v > 0).map(([purchaseId, amount]) => ({ purchaseId, amount }));
        d.amount = U.sum(d.allocations, 'amount');
        const p = Ops.paySupplier(d); U.toast(`Pembayaran ${p.no} tersimpan`, 'ok'); onSaved && onSaved(p);
      } }],
    });
  }
  Pages.utang = {
    title: 'Utang Usaha', perm: 'purchase.manage',
    render(el, _, q) {
      const tab = q.tab || 'ringkasan', T = U.today();
      const open = Ops.payables().filter(r => r.outstanding > 0 && Ops.inScope(r.pu));
      const age = (r) => { const d = U.diffDays(T, r.pu.dueDate || r.pu.date); return d <= 0 ? 'current' : d <= 30 ? 'd30' : d <= 60 ? 'd60' : 'd90'; };
      const B = [['current', 'Belum jatuh tempo'], ['d30', '1–30 hari'], ['d60', '31–60 hari'], ['d90', '> 60 hari']];
      el.innerHTML = `${UI.head('Utang Usaha', 'Kewajiban perusahaan kepada pemasok — dihitung dari pembelian yang diterima dikurangi pembayaran sah', Auth.can('purchase.pay') ? '<button class="btn primary" id="pay">Bayar pemasok</button>' : '')}
        <div class="grid g4 kpis">${B.map(([k, l]) => UI.kpi(l, U.rp(U.sum(open.filter(r => age(r) === k), 'outstanding')), `${open.filter(r => age(r) === k).length} pembelian`, k === 'current' ? '' : k === 'd30' ? 'warn' : 'danger')).join('')}</div>
        <div class="tabs" style="margin-top:16px">${[['ringkasan', 'Per pemasok'], ['rincian', 'Rincian utang'], ['bayar', 'Riwayat pembayaran']].map(([k, l]) => `<button data-go="#/utang?tab=${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div><div id="dt"></div>`;
      U.$$('[data-go]', el).forEach(b => b.onclick = () => App.go(b.dataset.go));
      if (tab === 'ringkasan') {
        const rows = Object.values(open.reduce((m, r) => { const x = m[r.pu.supplierId] || (m[r.pu.supplierId] = { id: r.pu.supplierId, n: 0, current: 0, d30: 0, d60: 0, d90: 0, total: 0 }); x.n++; x[age(r)] += r.outstanding; x.total += r.outstanding; return m; }, {}));
        UI.dataTable(U.$('#dt'), { rows: () => rows, sort: 6, rowHref: x => '#/pemasok/' + x.id, empty: 'Tidak ada utang terbuka', emptyIcon: 'debt',
          columns: [{ label: 'Pemasok', render: x => `<b>${e(Ops.supName(x.id))}</b>`, sortVal: x => Ops.supName(x.id) }, { label: 'Pembelian', num: true, render: x => x.n },
            ...B.map(([k, l]) => ({ label: l, num: true, render: x => x[k] ? U.rp(x[k]) : '-', sortVal: x => x[k] })), { label: 'Total utang', num: true, render: x => `<b>${U.rp(x.total)}</b>`, sortVal: x => x.total }],
          footer: rs => `<tr><td>TOTAL</td><td class="num">${U.sum(rs, 'n')}</td>${B.map(([k]) => `<td class="num">${U.rp(U.sum(rs, k))}</td>`).join('')}<td class="num">${U.rp(U.sum(rs, 'total'))}</td></tr>` });
      } else if (tab === 'rincian') {
        UI.dataTable(U.$('#dt'), { rows: () => open, search: r => `${r.pu.no} ${Ops.supName(r.pu.supplierId)} ${r.pu.supplierRef}`, sort: 2, dir: 1, rowHref: r => '#/pembelian/' + r.pu.id, empty: 'Tidak ada utang terbuka', emptyIcon: 'debt',
          columns: [{ label: 'Pembelian', render: r => `<b>${e(r.pu.no)}</b>${coLine(r.pu)}` }, { label: 'Pemasok', render: r => e(Ops.supName(r.pu.supplierId)) },
            { label: 'Jatuh tempo', render: r => `${U.d(r.pu.dueDate)}${age(r) !== 'current' ? ` <span class="badge b-lewat">${U.diffDays(T, r.pu.dueDate)} hari</span>` : ''}`, sortVal: r => r.pu.dueDate || '' },
            { label: 'Total', num: true, render: r => U.rp(r.total) }, { label: 'Dibayar', num: true, render: r => U.rp(r.paid) }, { label: 'Sisa', num: true, render: r => `<b>${U.rp(r.outstanding)}</b>`, sortVal: r => r.outstanding }],
          footer: rs => `<tr><td colspan="3">TOTAL</td><td class="num">${U.rp(U.sum(rs, 'total'))}</td><td class="num">${U.rp(U.sum(rs, 'paid'))}</td><td class="num">${U.rp(U.sum(rs, 'outstanding'))}</td></tr>` });
      } else {
        UI.dataTable(U.$('#dt'), { rows: () => DB.s.supplierPayments.filter(p => Ops.inScope(p)), search: p => `${p.no} ${Ops.supName(p.supplierId)} ${p.ref}`, sort: 1, empty: 'Belum ada pembayaran ke pemasok', emptyIcon: 'debt',
          columns: [{ label: 'Nomor', render: p => `<b>${e(p.no)}</b>${coLine(p)}`, sortVal: p => p.no }, { label: 'Tanggal', render: p => U.d(p.date), sortVal: p => p.date + p.no }, { label: 'Pemasok', render: p => e(Ops.supName(p.supplierId)) },
            { label: 'Untuk', render: p => p.allocations.map(a => `<a href="#/pembelian/${a.purchaseId}">${e((DB.s.purchases.find(x => x.id === a.purchaseId) || {}).no || '-')}</a>`).join(', ') },
            { label: 'Metode', render: p => e(p.method) }, { label: 'Nominal', num: true, render: p => `<b style="${p.status === 'batal' ? 'text-decoration:line-through' : ''}">${U.rp(p.amount)}</b>` },
            { label: '', cls: 'act', render: p => p.status === 'batal' ? UI.pill('Batal', 'b-batal') : Auth.can('trx.cancel') ? `<button class="btn sm danger" data-cx="${p.id}">Batalkan</button>` : '' }],
          after: (b) => U.$$('[data-cx]', b).forEach(btn => btn.onclick = async () => { const why = await UI.ask('Alasan pembatalan pembayaran pemasok'); if (why) { try { Ops.cancelSupplierPayment(btn.dataset.cx, why); U.toast('Pembayaran dibatalkan', 'ok'); App.render(); } catch (err) { U.toast(err.message, 'err'); } } }) });
      }
      const pay = U.$('#pay', el); if (pay) pay.onclick = () => payForm({}, () => App.render());
    },
  };
  Pages._purchasing = { supplierForm, payForm };
})();
