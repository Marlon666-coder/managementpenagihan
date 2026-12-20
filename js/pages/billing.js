/* Penagihan: penawaran harga, faktur, penagihan berkala */
'use strict';
(() => {
  const e = U.esc;

  // ================= PENAWARAN =================
  const QSTAT = { Draf: 'b-draf', Terkirim: 'b-sebagian', Diterima: 'b-lunas', Ditolak: 'b-batal', Kedaluwarsa: 'b-lewat' };
  const qStatus = (q) => (['Draf', 'Terkirim'].includes(q.status) && q.validUntil < U.today()) ? 'Kedaluwarsa' : q.status;
  function quotationForm(q = {}, onSaved) {
    let ed;
    U.modal({
      title: q.id ? `Ubah penawaran — ${q.no}` : 'Buat surat penawaran', size: 'xl',
      body: `<form class="form-grid g3">
        <div class="field"><label>Nomor</label><input class="input" value="${e(q.no || DB.previewNo('SPH', U.today()) + ' (otomatis)')}" readonly></div>
        <div class="field" style="grid-column:span 2"><label>Pelanggan <span class="req">*</span></label><select class="input" name="customerId">${UI.custOptions(q.customerId)}</select></div>
        <div class="field"><label>Tanggal</label><input class="input" type="date" name="date" value="${e(q.date || U.today())}"></div>
        <div class="field"><label>Berlaku sampai</label><input class="input" type="date" name="validUntil" value="${e(q.validUntil || U.addDays(U.today(), 14))}"></div>
        ${UI.scopeFields(q)}
        <div class="field"><label>Perihal</label><input class="input" name="subject" value="${e(q.subject || 'Penawaran Harga')}"></div>
        <div class="field full"><div id="items"></div></div>
        <div class="field full"><label>Syarat & ketentuan / catatan</label><textarea class="input" name="notes" rows="3">${e(q.notes || 'Harga sudah termasuk ongkos kirim dalam kota.\nPembayaran 30 hari setelah BAST.')}</textarea></div></form>`,
      onOpen: (m) => { ed = UI.itemsEditor(U.$('#items', m), q); UI.bindScope(m); },
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { const s = Svc.saveQuotation({ ...U.formData(U.$('form', m)), ...ed.value() }, q.id); U.toast('Penawaran tersimpan', 'ok'); onSaved && onSaved(s); } }],
    });
  }
  Pages.penawaran = {
    title: 'Penawaran Harga',
    render(el, _, q) {
      const can = Auth.can('invoice.draft');
      el.innerHTML = UI.head('Penawaran Harga', 'Pembuatan surat penawaran harga (SPH)', can ? '<button class="btn primary" id="add">+ Buat penawaran</button>' : '') + '<div id="dt"></div>';
      const dt = UI.dataTable(U.$('#dt'), {
        empty: 'Belum ada penawaran', emptyHint: 'Buat surat penawaran harga lalu ubah menjadi faktur saat disetujui.', emptyIcon: 'doc', emptyAction: can ? 'Buat penawaran' : '', onEmptyAction: () => U.$('#add').click(),
        rows: () => DB.s.quotations.filter(x => Ops.inScope(x)), search: q => `${q.no} ${Svc.custName(q.customerId)} ${q.subject}`, sort: 1,
        columns: [
          { label: 'Nomor', render: q => `<b>${e(q.no)}</b>`, sortVal: q => q.no },
          { label: 'Tanggal', render: q => U.d(q.date), sortVal: q => q.date },
          { label: 'Pelanggan', render: q => `<a href="#/pelanggan/${q.customerId}">${e(Svc.custName(q.customerId))}</a>` },
          { label: 'Berlaku s.d.', render: q => U.d(q.validUntil) },
          { label: 'Total', num: true, render: q => `<b>${U.rp(q.total)}</b>`, sortVal: q => q.total },
          { label: 'Status', render: q => { const s = qStatus(q); return `<span class="badge ${QSTAT[s]}">${s}</span>${q.invoiceId ? `<div class="small"><a href="#/faktur/${q.invoiceId}">→ faktur</a></div>` : ''}`; } },
          { label: '', cls: 'act', render: q => `<button class="btn sm" data-pdf="${q.id}">PDF</button>${can ? ` <button class="btn sm" data-edit="${q.id}">Ubah</button> <button class="btn sm" data-st="${q.id}">Status</button>${!q.invoiceId ? ` <button class="btn sm primary" data-inv="${q.id}">Jadikan faktur</button>` : ''}` : ''}` },
        ],
      });
      el.onclick = async (ev) => {
        const t = ev.target.closest('button'); if (!t) return;
        const q = DB.get('quotations', t.dataset.pdf || t.dataset.edit || t.dataset.st || t.dataset.inv);
        if (t.dataset.pdf) Docs.quotation(q);
        if (t.dataset.edit) quotationForm(q, dt.redraw);
        if (t.dataset.st) U.modal({ title: 'Ubah status penawaran', size: 'sm', body: `<select class="input" id="qs">${U.opt(['Draf', 'Terkirim', 'Diterima', 'Ditolak'], q.status)}</select>`,
          buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { DB.tx(() => { const before = q.status; q.status = U.$('#qs', m).value; DB.log('Ubah status', 'Penawaran', q.no, `${before} → ${q.status}`); }); dt.redraw(); } }] });
        if (t.dataset.inv && await U.confirm(`Buat draf faktur dari penawaran <b>${e(q.no)}</b>?`)) { try { const inv = Svc.quotationToInvoice(q.id); U.toast('Draf faktur dibuat', 'ok'); App.go('#/faktur/' + inv.id); } catch (err) { U.toast(err.message, 'err'); } }
      };
      const add = U.$('#add'); if (add) add.onclick = () => quotationForm({}, dt.redraw);
      if (q.baru && add) { history.replaceState(null, '', '#/penawaran'); add.click(); }
    },
  };

  // ================= FAKTUR =================
  function invoiceList(el, q) {
    const canDraft = Auth.can('invoice.draft');
    el.innerHTML = UI.head('Faktur Penagihan', 'Pembuatan dan pengelolaan invoice', canDraft ? '<a class="btn primary" href="#/faktur/baru">+ Buat faktur</a>' : '') + '<div id="dt"></div>';
    const f = { st: q.status || '', cust: q.pelanggan || '', from: '', to: '' };
    const statOpts = [['', 'Semua status'], ...Object.entries(Calc.STATUS).map(([k, v]) => [k, v[0]])];
    const dt = UI.dataTable(U.$('#dt'), {
      toolbar: `<select class="input" id="f-st">${statOpts.map(([k, l]) => `<option value="${k}" ${k === f.st ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select class="input" id="f-c" style="max-width:240px">${UI.custOptions(f.cust, false, 'Semua pelanggan')}</select>
        <input type="date" class="input" id="f-from" title="Dari tanggal"><input type="date" class="input" id="f-to" title="Sampai tanggal">`,
      rows: () => DB.s.invoices.filter(i => Ops.inScope(i)).map(i => ({ i, st: Calc.invoiceStatus(i), r: i.status === 'terbit' ? Calc.recInv(i) : null }))
        .filter(x => (!f.st || x.st === f.st) && (!f.cust || x.i.customerId === f.cust) && (!f.from || x.i.date >= f.from) && (!f.to || x.i.date <= f.to)),
      search: x => `${x.i.no || x.i.draftNo} ${Svc.custName(x.i.customerId)} ${x.i.contractNo || ''} ${x.i.period || ''} ${x.i.orderNo || ''}`,
      placeholder: 'Cari nomor, pelanggan, kontrak…', sort: 1, pageSize: 20, rowHref: x => '#/faktur/' + x.i.id,
      empty: 'Belum ada faktur', emptyHint: 'Faktur pertama akan muncul di sini.', emptyIcon: 'inv', emptyAction: canDraft ? 'Buat faktur' : '', onEmptyAction: () => App.go('#/faktur/baru'),
      columns: [
        { label: 'Nomor faktur', render: x => `<a class="bold" href="#/faktur/${x.i.id}">${e(x.i.no || x.i.draftNo)}</a>${x.i.period ? `<div class="small muted">${e(x.i.period)}</div>` : ''}`, sortVal: x => x.i.no || 'zz' + x.i.draftNo },
        { label: 'Tanggal', render: x => `${U.d(x.i.date)}<div class="small muted" style="white-space:nowrap">Tempo ${U.d(x.i.dueDate)}</div>`, sortVal: x => x.i.date + (x.i.no || '') },
        { label: 'Pelanggan', cls: 'wide', render: x => `<a href="#/pelanggan/${x.i.customerId}">${e(Svc.custName(x.i.customerId))}</a>`, sortVal: x => Svc.custName(x.i.customerId) },
        { label: 'Total', num: true, render: x => U.rp(x.i.total), sortVal: x => x.i.total },
        { label: 'Dibayar', num: true, render: x => x.r ? U.rp(x.r.paid + x.r.cn) : '-', sortVal: x => x.r ? x.r.paid : 0 },
        { label: 'Sisa', num: true, render: x => x.r && x.st !== 'batal' ? `<b>${U.rp(x.r.outstanding)}</b>` : '-', sortVal: x => x.r ? x.r.outstanding : 0 },
        { label: 'Status', render: x => Calc.invoiceBadge(x.i), sortVal: x => x.st },
        { label: '', cls: 'act', render: x => `${x.r && x.r.outstanding > 0 && x.st !== 'batal' && Auth.can('payment.record') ? `<button class="btn sm gold" data-qp="${x.i.id}" title="Catat uang yang diterima untuk faktur ini">Bayar</button> ` : ''}<button class="btn sm" data-pdf="${x.i.id}" title="Cetak / unduh PDF">PDF</button>` },
      ],
      footer: (rows) => { const live = rows.filter(x => x.st !== 'batal' && x.st !== 'draf'); return `<tr><td colspan="3">TOTAL (${live.length} faktur terbit)</td><td class="num">${U.rp(U.sum(live, x => x.i.total))}</td><td class="num">${U.rp(U.sum(live, x => x.r.paid + x.r.cn))}</td><td class="num">${U.rp(U.sum(live, x => x.r.outstanding))}</td><td colspan="2"></td></tr>`; },
    });
    U.$('#f-st').onchange = (ev) => { f.st = ev.target.value; dt.redraw(); };
    U.$('#f-c').onchange = (ev) => { f.cust = ev.target.value; dt.redraw(); };
    U.$('#f-from').onchange = (ev) => { f.from = ev.target.value; dt.redraw(); };
    U.$('#f-to').onchange = (ev) => { f.to = ev.target.value; dt.redraw(); };
    el.onclick = (ev) => { const b = ev.target.closest('[data-pdf]'); if (b) { ev.stopPropagation(); Docs.invoice(DB.get('invoices', b.dataset.pdf)); } const q2 = ev.target.closest('[data-qp]'); if (q2) { ev.stopPropagation(); Pages._quickPay(DB.get('invoices', q2.dataset.qp), () => dt.redraw()); } };
  }

  function invoiceForm(el, id, q) {
    if (!Auth.can('invoice.draft')) { el.innerHTML = UI.deny(); return; }
    const inv = id ? DB.get('invoices', id) : { customerId: q.pelanggan || '', date: U.today(), items: [] };
    if (!inv) { el.innerHTML = '<div class="card"><div class="empty">Faktur tidak ditemukan</div></div>'; return; }
    if (id && inv.status !== 'draf') { el.innerHTML = `<div class="alert warn">Faktur ${e(inv.no)} sudah diterbitkan dan tidak dapat diubah. Gunakan pembatalan atau nota koreksi.</div><a class="btn" href="#/faktur/${id}">← Kembali</a>`; return; }
    if (!inv.dueDate) inv.dueDate = U.addDays(inv.date, Svc.termDays(DB.get('customers', inv.customerId)));
    el.innerHTML = `${UI.head(id ? `Ubah draf ${inv.draftNo}` : 'Buat faktur penagihan', `Nomor faktur resmi (contoh <b>${e(DB.previewNo('INV', inv.date))}</b>) dibuat otomatis saat faktur diterbitkan`, '')}
      <form id="inv-form"><div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);align-items:start">
        <div class="card"><div class="card-h"><h3>1. Pelanggan dan tanggal</h3></div><div class="card-b form-grid g3">
          <div class="field" style="grid-column:span 2"><label>Pelanggan <span class="req">*</span></label><div style="display:flex;gap:6px"><div style="flex:1;min-width:0"><select class="input" name="customerId" id="cust">${UI.custOptions(inv.customerId)}</select></div>${Auth.can('customer.add') ? '<button type="button" class="btn" id="newcust" title="Tambah pelanggan baru">+ Baru</button>' : ''}</div></div>
          <div class="field"><label>Tanggal faktur <span class="req">*</span></label><input class="input" type="date" name="date" id="dt" value="${e(inv.date)}"></div>
          <div class="field"><label>Jatuh tempo</label><input class="input" type="date" name="dueDate" id="due" value="${e(inv.dueDate)}"><span class="hint">Terisi otomatis dari termin pelanggan</span></div>
          <div class="field"><label>Tempat tujuan (Kepada Yth. … di …)</label><input class="input" name="place" id="place" value="${e(inv.place || (DB.get('customers', inv.customerId) || {}).city || '')}" placeholder="mis. Malinau"><span class="hint">Dicetak di faktur di bawah nama pelanggan: “di Malinau”</span></div>
          <details class="more" ${inv.contractId || inv.period || inv.contractNo || inv.orderNo || inv.bastNo ? 'open' : ''}><summary>Opsi lainnya — kontrak, SPK, BAST, nomor pesanan, periode${Ops.multi() ? ', perusahaan/cabang' : ''}</summary><div class="form-grid g3">
            <div class="field"><label>Kontrak terkait</label><select class="input" name="contractId" id="ktr"></select></div>
            <div class="field"><label>Periode penagihan</label><input class="input" name="period" value="${e(inv.period || '')}" placeholder="mis. Desember 2026"></div>
            <div class="field"><label>Nomor kontrak/SPK</label><input class="input" name="contractNo" id="ktrno" value="${e(inv.contractNo || '')}"></div>
            <div class="field"><label>Nomor pesanan</label><input class="input" name="orderNo" value="${e(inv.orderNo || '')}"></div>
            <div class="field"><label>Nomor BAST</label><input class="input" name="bastNo" value="${e(inv.bastNo || '')}"></div>
            ${UI.scopeFields(inv)}</div></details>
        </div></div>
        <div class="card"><div class="card-h"><h3>Ringkasan pelanggan</h3></div><div class="card-b" id="cust-info"><p class="muted">Pilih pelanggan untuk melihat saldo utang.</p></div></div>
      </div>
      <div class="card" style="margin-top:16px"><div class="card-h"><h3>2. Barang dan jasa yang ditagih</h3><span class="hint" style="margin-left:auto">Ketik nama barang/jasa, harga terisi otomatis</span></div><div class="card-b" id="items"></div></div>
      <details class="more card" style="margin-top:16px" ${inv.notes || inv.attachment ? 'open' : ''}><summary class="card-h"><h3>3. Catatan dan lampiran</h3><span class="hint" style="margin-left:auto">Opsional — klik untuk membuka</span></summary><div class="card-b form-grid">
        <div class="field"><label>Catatan</label><textarea class="input" name="notes" rows="3">${e(inv.notes || '')}</textarea></div>
        <div class="field"><label>Lampiran (SPK, BAST atau dokumen pendukung — PDF/gambar, maks. 2 MB)</label><input class="input" type="file" id="att" accept=".pdf,image/*">${inv.attachment ? `<span class="hint">Lampiran saat ini: ${e(inv.attachment.name)}</span>` : ''}</div>
      </div></details>
      <div class="sticky-actions"><div class="total-live">Total faktur<b id="live-total">Rp0</b></div>
        <a class="btn ghost" href="${id ? '#/faktur/' + id : '#/faktur'}">Batal</a>
        <button type="button" class="btn" id="save-draft">Simpan sebagai draf</button>
        ${Auth.can('invoice.issue') ? '<button type="button" class="btn primary" id="save-issue">Simpan & terbitkan faktur</button>' : '<span class="hint" style="align-self:center">Penerbitan faktur dilakukan oleh bagian Keuangan/Direktur</span>'}
      </div></form>`;
    let total = 0;
    const cs = U.$('#cust'), ks = U.$('#ktr');
    const nc = U.$('#newcust'); if (nc) nc.onclick = () => Pages._customerForm({}, (c) => { cs.innerHTML = UI.custOptions(c.id); cs.value = c.id; cs.dispatchEvent(new Event('change', { bubbles: true })); });
    UI.bindScope(U.$('#inv-form'));
    const ed = UI.itemsEditor(U.$('#items'), inv, { showStock: true, compact: true, onChange: (t) => { total = t.total; const lt = U.$('#live-total'); if (lt) lt.textContent = U.rp(t.total); info(); } });
    function fillContracts() {
      const list = DB.s.contracts.filter(k => k.customerId === cs.value && k.status !== 'Dibatalkan');
      ks.innerHTML = U.opt(list, inv.contractId, 'id', k => `${k.no} — ${k.title}`, '— Tidak ada —');
    }
    function info() {
      const c = DB.get('customers', cs.value);
      if (!c) { U.$('#cust-info').innerHTML = '<p class="muted">Pilih pelanggan untuk melihat saldo utang.</p>'; return; }
      const S = Calc.customerSummary(c.id);
      const prev = S.saldo - (inv.status === 'terbit' ? Calc.recInv(inv).outstanding : 0);
      const after = prev + total;
      const over = c.creditLimit && after > c.creditLimit;
      U.$('#cust-info').innerHTML = `<div class="summary-box">
        <div class="r"><span>Termin</span><b>${e(c.term || '-')}</b></div>
        <div class="r"><span>Saldo utang sebelumnya</span><b>${U.rp(prev)}</b></div>
        <div class="r"><span>Faktur ini</span><b>${U.rp(total)}</b></div>
        <div class="r total"><span>Total kewajiban</span><span>${U.rp(after)}</span></div>
        <div class="r"><span>Batas kredit</span><span>${c.creditLimit ? U.rp(c.creditLimit) : 'Tidak dibatasi'}</span></div>
        ${S.credit ? `<div class="r text-ok"><span>Saldo kredit tersedia</span><b>${U.rp(S.credit)}</b></div>` : ''}</div>
        ${over ? `<div class="alert danger" style="margin-top:10px">Total kewajiban melebihi batas kredit pelanggan.</div>` : ''}
        ${S.overdue ? `<div class="alert warn" style="margin-top:10px">Pelanggan memiliki tunggakan lewat jatuh tempo ${U.rp(S.overdue)}.</div>` : ''}`;
    }
    let placeAuto = !inv.place;
    U.$('#place').oninput = () => { placeAuto = false; };
    cs.onchange = () => { const c = DB.get('customers', cs.value); U.$('#due').value = U.addDays(U.$('#dt').value, Svc.termDays(c)); if (placeAuto) U.$('#place').value = (c && c.city) || ''; inv.contractId = ''; fillContracts(); info(); };
    ks.onchange = () => { const k = DB.get('contracts', ks.value); if (k) U.$('#ktrno').value = k.spkNo || k.no; };
    U.$('#dt').onchange = () => { const c = DB.get('customers', cs.value); if (c) U.$('#due').value = U.addDays(U.$('#dt').value, Svc.termDays(c)); };
    fillContracts(); info();
    async function save(issue) {
      try {
        const d = { ...U.formData(U.$('#inv-form')), ...ed.value() };
        const f = U.$('#att').files[0]; if (f) d.attachment = await U.fileToDataURL(f);
        const c = DB.get('customers', d.customerId);
        if (issue && c && c.creditLimit) {
          const after = Calc.customerSummary(c.id).saldo + Calc.totals(d).total;
          if (after > c.creditLimit && !(await U.confirm(`Total kewajiban pelanggan (${U.rp(after)}) akan melebihi batas kredit ${U.rp(c.creditLimit)}. Tetap terbitkan?`, 'Batas kredit terlampaui', 'Tetap terbitkan', 'danger'))) return;
        }
        const why = issue ? Svc.issueReasons({ ...d, items: d.items }) : [];
        if (why.length) {
          if (!(await U.confirm(`Faktur ini perlu <b>persetujuan direktur</b> karena ${e(why.join(' dan '))}.<br><br>Faktur disimpan sebagai draf dan permintaan persetujuan dikirim ke direktur. Lanjutkan?`, 'Perlu persetujuan', 'Ajukan persetujuan'))) return;
          const dr = Svc.saveInvoice(d, id, false); Svc.requestApproval('terbit', dr.id, '');
          U.toast('Draf tersimpan dan diajukan ke direktur', 'ok'); App.go('#/faktur/' + dr.id); return;
        }
        if (issue && !(await U.confirm('Faktur yang sudah diterbitkan tidak dapat diubah atau dihapus. Lanjutkan penerbitan?', 'Terbitkan faktur', 'Terbitkan'))) return;
        if (d.contractId) { const k = DB.get('contracts', d.contractId); if (k && !d.periodKey && inv.periodKey) d.periodKey = inv.periodKey; }
        const saved = Svc.saveInvoice(d, id, issue);
        U.toast(issue ? `Faktur ${saved.no} diterbitkan` : 'Draf faktur tersimpan', 'ok');
        App.go('#/faktur/' + saved.id);
      } catch (err) { U.toast(err.message, 'err'); }
    }
    U.$('#save-draft').onclick = () => save(false);
    const si = U.$('#save-issue'); if (si) si.onclick = () => save(true);
  }

  function invoiceDetail(el, id) {
    const inv = DB.get('invoices', id);
    if (!inv) { el.innerHTML = '<div class="card"><div class="empty">Faktur tidak ditemukan</div></div>'; return; }
    const c = DB.get('customers', inv.customerId) || {};
    const t = Calc.totals(inv);
    const st = Calc.invoiceStatus(inv);
    const r = inv.status === 'terbit' ? Calc.recInv(inv) : null;
    const allocs = DB.s.allocations.filter(a => a.targetType === 'INV' && a.targetId === id);
    const cns = DB.s.creditNotes.filter(x => x.targetType === 'INV' && x.targetId === id);
    const ds = Calc.invoiceDebtSummary(inv);
    const logs = DB.s.auditLogs.filter(l => l.ref && (l.ref === inv.no || l.ref === inv.draftNo)).slice(0, 20);
    const no = inv.no || inv.draftNo;
    const A = [];
    A.push(`<a class="btn" href="#/faktur">← Daftar</a>`, `<button class="btn" data-a="pdf">Cetak / PDF</button>`);
    const pend = Svc.pendingFor(id);
    if (inv.status === 'draf' && !pend) {
      if (Auth.can('invoice.draft')) A.push(`<a class="btn" href="#/faktur/edit/${id}">Ubah</a>`, `<button class="btn danger" data-a="del">Hapus draf</button>`);
      if (Auth.can('invoice.issue')) A.push(Svc.issueReasons(inv).length ? `<button class="btn primary" data-a="req">Ajukan persetujuan</button>` : `<button class="btn primary" data-a="issue">Terbitkan</button>`);
    }
    if (inv.status === 'terbit') {
      if (r.outstanding > 0 && Auth.can('payment.record')) A.push(`<button class="btn gold" data-a="qpay">Catat pembayaran</button>`);
      if (r.outstanding > 0 && c.wa) A.push(`<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${U.waNumber(c.wa)}?text=${encodeURIComponent(waMsg(inv, c, r))}">${icon('wa', 16)} Kirim WhatsApp</a>`);
      if (r.outstanding > 0 && Auth.can('trx.cancel')) A.push(`<button class="btn" data-a="cn">Nota koreksi</button>`);
      if (r.outstanding > 0 && c.email && DB.mode === 'cloud' && (DB.s.settings.email || {}).enabled && (Auth.can('invoice.issue') || Auth.can('payment.record'))) A.push(`<button class="btn" data-a="mail">Kirim email</button>`);
      if (!pend) {
        if (Svc.canRequestCancel('batal_faktur')) A.push(`<button class="btn danger" data-a="reqcancel">Ajukan pembatalan</button>`);
        else if (Auth.can('trx.cancel')) A.push(`<button class="btn danger" data-a="cancel">Batalkan</button>`);
      }
    }
    if (Auth.can('invoice.draft')) A.push(`<button class="btn" data-a="dup">Duplikat</button>`);
    el.innerHTML = `${UI.head(no, `${Calc.invoiceBadge(inv)} &nbsp; ${e(c.name)}`, A.join(''))}
      ${inv.status === 'batal' ? `<div class="alert danger">Faktur dibatalkan pada ${U.fmtDT(inv.cancelledAt)} oleh ${e(inv.cancelledBy)}. Alasan: ${e(inv.cancelReason)}. Nomor faktur ini tidak akan digunakan kembali.</div>` : ''}
      ${Pages._approval.box(id)}
      ${inv.status === 'draf' && !pend ? `<div class="alert info">Faktur masih berupa draf. Nomor resmi akan dibuat otomatis saat diterbitkan.</div>` : ''}
      <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);align-items:start">
        <div class="card"><div class="card-b">
          <div class="form-grid g3" style="margin-bottom:14px">${[['Pelanggan', `<a href="#/pelanggan/${c.id}">${e(c.name)}</a>`], ['Tanggal faktur', U.d(inv.date)], ['Jatuh tempo', `${U.d(inv.dueDate)}${r && r.outstanding > 0 && inv.dueDate < U.today() ? ` <span class="text-danger small">(lewat ${U.diffDays(U.today(), inv.dueDate)} hari)</span>` : ''}`],
            ['No. kontrak/SPK', e(inv.contractNo || '-')], ['No. pesanan', e(inv.orderNo || '-')], ['No. BAST', e(inv.bastNo || '-')], ['Periode', e(inv.period || '-')], ['Dibuat oleh', e(inv.createdBy || '-')], ['Diterbitkan', inv.issuedAt ? `${U.fmtDT(inv.issuedAt)}<br><span class="small muted">${e(inv.issuedBy)}</span>` : '-']]
            .map(([k, v]) => `<div><div class="small muted">${k}</div><div class="bold">${v}</div></div>`).join('')}</div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>#</th><th>Uraian</th><th class="num">Jumlah</th><th>Satuan</th><th class="num">Harga satuan</th><th class="num">Potongan</th><th class="num">Total</th></tr></thead><tbody>
            ${inv.items.map((it, i) => `<tr><td>${i + 1}</td><td>${e(it.desc)}</td><td class="num">${U.fmtN(it.qty)}</td><td>${e(it.unit)}</td><td class="num">${U.rp(it.price)}</td><td class="num">${t.lines[i].disc ? U.rp(t.lines[i].disc) : '-'}</td><td class="num bold">${U.rp(t.lines[i].net)}</td></tr>`).join('')}</tbody></table></div>
          <div class="grid g2" style="margin-top:14px;align-items:start">
            <div><div class="small muted">Terbilang</div><i>${e(U.terbilang(t.total))}</i>${inv.notes ? `<div class="small muted" style="margin-top:10px">Catatan</div><div>${e(inv.notes)}</div>` : ''}
              ${inv.attachment ? `<div style="margin-top:10px"><button class="btn sm" data-a="att">📎 ${e(inv.attachment.name)}</button></div>` : ''}</div>
            <div class="summary-box"><div class="r"><span>Subtotal</span><span>${U.rp(t.gross)}</span></div>${t.discount ? `<div class="r"><span>Potongan</span><span>- ${U.rp(t.discount)}</span></div>` : ''}
              <div class="r"><span>Pajak (${inv.taxRate || 0}%)</span><span>${U.rp(t.tax)}</span></div>${t.extra ? `<div class="r"><span>${e(inv.extraLabel || 'Biaya tambahan')}</span><span>${U.rp(t.extra)}</span></div>` : ''}
              <div class="r total"><span>Total faktur</span><span>${U.rp(t.total)}</span></div>
              ${r ? `<div class="r"><span>Pembayaran diterima</span><span class="text-ok">${U.rp(r.paid)}</span></div>${r.cn ? `<div class="r"><span>Nota koreksi</span><span>${U.rp(r.cn)}</span></div>` : ''}<div class="r total"><span>Sisa tagihan</span><span>${U.rp(st === 'batal' ? 0 : r.outstanding)}</span></div>` : ''}</div>
          </div></div></div>
        <div style="display:flex;flex-direction:column;gap:16px">
          ${st !== 'batal' ? `<div class="card"><div class="card-h"><h3>Ringkasan utang pelanggan</h3></div><div class="card-b"><div class="summary-box">
            <div class="r"><span>Saldo utang sebelumnya</span><span>${U.rp(ds.prev)}</span></div><div class="r"><span>Faktur ini</span><span>${U.rp(ds.newInv)}</span></div>
            <div class="r"><b>Total kewajiban</b><b>${U.rp(ds.obligation)}</b></div><div class="r"><span>Pembayaran faktur ini</span><span>${U.rp(ds.paidThis)}</span></div>
            <div class="r"><span>Sisa tagihan faktur ini</span><span>${U.rp(ds.restThis)}</span></div><div class="r total"><span>Total sisa utang</span><span>${U.rp(ds.totalRest)}</span></div></div>
            <p class="hint">Saldo sebelumnya hanya informasi ringkasan dan tidak dicatat ulang sebagai utang baru.</p></div></div>` : ''}
          <div class="card"><div class="card-h"><h3>Riwayat pembayaran</h3></div><div class="card-b" style="padding-top:4px">
            ${allocs.length ? allocs.map(a => { const p = DB.get('payments', a.paymentId); return `<div class="list-row"><div class="grow"><a class="t" href="#/pembayaran/${p.id}">${e(p.no)}</a><div class="s">${U.d(a.date)} · ${e(p.method)}${a.fromCredit ? ' · dari saldo kredit' : ''}</div></div><div class="num bold ${p.status === 'batal' ? 'muted' : 'text-ok'}" style="${p.status === 'batal' ? 'text-decoration:line-through' : ''}">${U.rp(a.amount)}</div></div>`; }).join('') : '<p class="muted">Belum ada pembayaran.</p>'}
            ${cns.map(x => `<div class="list-row"><div class="grow"><span class="t">${e(x.no)}</span><div class="s">Nota koreksi · ${U.d(x.date)} · ${e(x.reason)}</div></div><div class="num bold">${U.rp(x.amount)}</div></div>`).join('')}</div></div>
          <div class="card"><div class="card-h"><h3>Riwayat perubahan</h3></div><div class="card-b" style="padding-top:4px">
            ${(DB.s.emailLog || []).filter(x => (x.targets || []).includes(id)).slice(0, 5).map(x => `<div class="list-row"><div class="grow"><span class="t">Email ${x.status === 'gagal' ? 'gagal' : x.status === 'terkirim' ? 'terkirim' : 'dikirim'}</span><div class="s">${U.fmtDT(x.at)} · ${e(x.to)}${x.by === 'sistem' ? ' · otomatis' : ''}</div></div></div>`).join('')}
            ${logs.map(l => `<div class="list-row"><div class="grow"><span class="t">${e(l.action)}</span><div class="s">${U.fmtDT(l.at)} · ${e(l.userName)}</div><div class="s">${e(l.detail)}</div></div></div>`).join('') || '<p class="muted">-</p>'}</div></div>
        </div></div>`;
    el.onclick = async (ev) => {
      const b = ev.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      try {
        if (a === 'pdf') Docs.invoice(inv);
        if (a === 'qpay') Pages._quickPay(inv, () => App.render());
        if (a === 'att') U.openAttachment(inv.attachment);
        if (a === 'issue' && await U.confirm('Faktur yang sudah diterbitkan tidak dapat diubah atau dihapus. Terbitkan sekarang?', 'Terbitkan faktur', 'Terbitkan')) { Auth.need('invoice.issue'); Svc.issueInvoice(id); U.toast('Faktur diterbitkan', 'ok'); App.render(); }
        if (a === 'mail' && await U.confirm(`Kirim tagihan ${e(inv.no)} (sisa ${U.rp(r.outstanding)}) ke <b>${e(c.email)}</b>?`, 'Kirim email', 'Kirim')) { b.disabled = true; await Cloud.emailSend(c.id, [id], 'faktur'); U.toast('Email tagihan dikirim', 'ok'); App.render(); }
        if (a === 'req') { const why = Svc.issueReasons(inv); if (await U.confirm(`Faktur ini perlu persetujuan direktur karena ${e(why.join(' dan '))}. Kirim permintaan sekarang?`, 'Ajukan persetujuan', 'Ajukan')) { Svc.requestApproval('terbit', id, ''); U.toast('Permintaan dikirim ke direktur', 'ok'); App.render(); } }
        if (a === 'reqcancel') { const why = await UI.ask(`Alasan pembatalan faktur ${e(inv.no)} (akan dibaca direktur)`); if (why) { Svc.requestApproval('batal_faktur', id, why); U.toast('Permintaan pembatalan dikirim ke direktur', 'ok'); App.render(); } }
        if (a === 'del' && await U.confirm('Hapus draf faktur ini?', 'Hapus draf', 'Hapus', 'danger')) { Svc.deleteDraft(id); U.toast('Draf dihapus'); App.go('#/faktur'); }
        if (a === 'cancel') { Auth.need('trx.cancel'); const why = await UI.ask(`Alasan pembatalan faktur ${e(inv.no)}`); if (why) { Svc.cancelInvoice(id, why); U.toast('Faktur dibatalkan'); App.render(); } }
        if (a === 'dup') { const n = Svc.duplicateInvoice(id); U.toast('Draf baru dibuat dari faktur ini', 'ok'); App.go('#/faktur/edit/' + n.id); }
        if (a === 'cn') Pages._creditNoteForm('INV', id, () => App.render());
      } catch (err) { U.toast(err.message, 'err'); }
    };
    Pages._approval.bind(el);
  }

  // Pesan WhatsApp siap kirim untuk satu faktur
  function waMsg(inv, c, r) {
    const co = Ops.companyOf(inv), late = r.dueDate < U.today();
    const banks = DB.s.bankAccounts.filter(b => b.active !== false && !b.cash && (b.companyId || '') === (inv.companyId || ''));
    return `Yth. ${c.pic || c.name},\n\n${late ? 'Kami mengingatkan bahwa tagihan berikut telah melewati jatuh tempo:' : 'Bersama ini kami sampaikan tagihan:'}\n\nNo. faktur: ${inv.no}\nSisa tagihan: ${U.rp(r.outstanding)}\nJatuh tempo: ${U.dLong(r.dueDate)}\n`
      + (banks.length ? `\nPembayaran dapat ditransfer ke:\n${banks.map(b => `${b.bank} ${b.number} a.n. ${b.holder}`).join('\n')}\n` : '')
      + `\nMohon abaikan pesan ini bila sudah melakukan pembayaran. Terima kasih.\n\nHormat kami,\n${co.name}`;
  }
  Pages.faktur = {
    title: 'Faktur Penagihan',
    render(el, parts, q) {
      if (parts[0] === 'baru') return invoiceForm(el, null, q);
      if (parts[0] === 'edit') return invoiceForm(el, parts[1], q);
      if (parts[0]) return invoiceDetail(el, parts[0]);
      invoiceList(el, q);
    },
  };

  // ================= PENAGIHAN BERKALA =================
  function nextPeriod(rec) { return Svc.recurringPeriods(rec).find(p => !Svc.periodInvoice(rec, p.key)); }
  function recurringForm(r = {}, onSaved) {
    let ed;
    U.modal({
      title: r.id ? 'Ubah penagihan berkala' : 'Tambah penagihan berkala', size: 'xl',
      body: `<form class="form-grid g3">
        <div class="field" style="grid-column:span 2"><label>Pelanggan <span class="req">*</span></label><select class="input" name="customerId" id="rc">${UI.custOptions(r.customerId)}</select></div>
        <div class="field"><label>Kontrak</label><select class="input" name="contractId" id="rk"></select></div>
        <div class="field" style="grid-column:span 2"><label>Nama layanan <span class="req">*</span></label><input class="input" name="name" value="${e(r.name)}" placeholder="mis. Layanan Starlink Kantor"></div>
        <div class="field"><label>Periode penagihan</label><select class="input" name="period">${U.opt(Object.keys(Svc.PERIOD_MONTHS), r.period || 'Bulanan')}</select></div>
        <div class="field"><label>Tanggal mulai kontrak</label><input class="input" type="date" name="start" id="rs" value="${e(r.start || U.today().slice(0, 8) + '01')}"></div>
        <div class="field"><label>Tanggal berakhir kontrak</label><input class="input" type="date" name="end" id="re" value="${e(r.end || '')}"></div>
        <div class="field"><label>Tanggal penerbitan faktur (tgl. 1–28)</label><input class="input" type="number" min="1" max="28" name="issueDay" value="${e(r.issueDay || 1)}"></div>
        <div class="field"><label>Jatuh tempo (hari setelah terbit)</label><input class="input" type="number" min="0" name="dueDays" value="${e(r.dueDays ?? 14)}"></div>
        <div class="field"><label>Pengingat sebelum kontrak berakhir (hari)</label><input class="input" type="number" min="0" name="remindDays" value="${e(r.remindDays ?? 30)}"></div>
        <div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="autoIssue" ${r.autoIssue !== false ? 'checked' : ''}> Langsung terbitkan faktur</label></div>
        <div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="active" ${r.active !== false ? 'checked' : ''}> Jadwal aktif</label></div>
        <div class="field full"><label>Tarif per periode</label><div id="items"></div></div></form>
        <p class="hint">Sistem mencegah pembuatan dua faktur untuk kontrak dan periode penagihan yang sama. Faktur dibuat otomatis saat aplikasi dibuka pada/ setelah tanggal penerbitan.</p>`,
      onOpen: (m) => {
        ed = UI.itemsEditor(U.$('#items', m), r, { noExtra: true, noGlobalDisc: true });
        const rc = U.$('#rc', m), rk = U.$('#rk', m);
        const fill = () => { rk.innerHTML = U.opt(DB.s.contracts.filter(k => k.customerId === rc.value), r.contractId, 'id', k => `${k.no} — ${k.title}`, '— Tanpa kontrak —'); };
        rc.onchange = () => { r.contractId = ''; fill(); };
        rk.onchange = () => { const k = DB.get('contracts', rk.value); if (k) { U.$('#rs', m).value = k.start; U.$('#re', m).value = k.end; } };
        fill();
      },
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { const d = { ...U.formData(U.$('form', m)), ...ed.value() }; d.issueDay = Math.min(28, Math.max(1, d.issueDay || 1)); const s = Svc.saveRecurring(d, r.id); U.toast('Jadwal tersimpan', 'ok'); onSaved && onSaved(s); } }],
    });
  }
  function scheduleView(r) {
    const ps = Svc.recurringPeriods(r);
    U.modal({
      title: `Jadwal — ${r.name}`, size: 'lg',
      body: `<p class="muted" style="margin-top:0">${e(Svc.custName(r.customerId))} · ${e(r.period)} · ${U.rp(r.amount)} + pajak · ${U.d(r.start)} s.d. ${r.end ? U.d(r.end) : 'tanpa batas'}</p>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Periode</th><th>Tgl. terbit</th><th>Faktur</th><th>Status</th></tr></thead><tbody>
        ${ps.map(p => { const i = Svc.periodInvoice(r, p.key); return `<tr><td>${e(p.label)}</td><td>${U.d(p.issueDate)}</td><td>${i ? `<a href="#/faktur/${i.id}">${e(i.no || i.draftNo)}</a>` : '-'}</td><td>${i ? Calc.invoiceBadge(i) : p.due ? '<span class="badge b-lewat">Belum dibuat</span>' : '<span class="badge b-draf">Terjadwal</span>'}</td></tr>`; }).join('')}</tbody></table></div>`,
    });
  }
  Pages.berkala = {
    title: 'Penagihan Berkala',
    render(el, _, q) {
      const can = Auth.can('master.edit');
      el.innerHTML = UI.head('Penagihan Berkala', 'Faktur otomatis untuk layanan Starlink, sewa fotokopi, pemeliharaan CCTV & jaringan', can ? '<button class="btn" id="run">⟳ Proses jadwal sekarang</button><button class="btn primary" id="add">+ Tambah jadwal</button>' : '') + '<div id="dt"></div>';
      const T = U.today();
      const dt = UI.dataTable(U.$('#dt'), {
        rows: () => DB.s.recurring.slice(), search: r => `${r.name} ${Svc.custName(r.customerId)}`, sort: 0, dir: 1,
        columns: [
          { label: 'Layanan', render: r => `<a class="bold" href="#" data-view="${r.id}">${e(r.name)}</a><div class="small muted">${e(Svc.custName(r.customerId))}</div>`, sortVal: r => r.name },
          { label: 'Periode', render: r => UI.pill(r.period, 'b-sebagian') },
          { label: 'Tarif', num: true, render: r => `${U.rp(r.amount)}<div class="small muted">+ ${e((DB.s.settings.taxes.find(t => t.id === r.taxId) || {}).name || '')}</div>` },
          { label: 'Masa kontrak', render: r => { const left = r.end ? U.diffDays(r.end, T) : null; return `${U.d(r.start)} – ${r.end ? U.d(r.end) : '∞'}${left !== null && left >= 0 && left <= (r.remindDays || 30) ? `<div><span class="badge b-lewat">Berakhir ${left} hari lagi</span></div>` : left !== null && left < 0 ? '<div><span class="badge b-draf">Berakhir</span></div>' : ''}`; } },
          { label: 'Faktur berikutnya', render: r => { const n = nextPeriod(r); return n ? `${U.d(n.issueDate)}<div class="small muted">${e(n.label)}</div>` : '-'; } },
          { label: 'Terbit', num: true, render: r => DB.s.invoices.filter(i => i.recurringId === r.id && i.status !== 'batal').length },
          { label: 'Status', render: r => r.active ? UI.pill(r.autoIssue ? 'Aktif · terbit otomatis' : 'Aktif · draf', 'b-lunas') : UI.pill('Nonaktif', 'b-batal') },
          { label: '', cls: 'act', render: r => `<button class="btn sm" data-view="${r.id}">Jadwal</button>${can ? ` <button class="btn sm" data-gen="${r.id}">Proses</button> <button class="btn sm" data-ext="${r.id}">Perpanjang</button> <button class="btn sm" data-edit="${r.id}">Ubah</button>` : ''}` },
        ],
      });
      el.onclick = async (ev) => {
        const b = ev.target.closest('[data-view],[data-gen],[data-ext],[data-edit]'); if (!b) return; ev.preventDefault();
        const r = DB.get('recurring', b.dataset.view || b.dataset.gen || b.dataset.ext || b.dataset.edit);
        try {
          if (b.dataset.view) scheduleView(r);
          if (b.dataset.edit) recurringForm(r, dt.redraw);
          if (b.dataset.gen) { const made = Svc.generateRecurring(r); U.toast(made.length ? `${made.length} faktur dibuat` : 'Tidak ada periode yang perlu ditagih saat ini', made.length ? 'ok' : ''); dt.redraw(); }
          if (b.dataset.ext) U.modal({ title: 'Perpanjang kontrak', size: 'sm', body: `<div class="field"><label>Perpanjang selama</label><select class="input" id="em">${U.opt([{ v: 3, l: '3 bulan' }, { v: 6, l: '6 bulan' }, { v: 12, l: '12 bulan' }, { v: 24, l: '24 bulan' }], 12, 'v', 'l')}</select></div><p class="hint">Berakhir saat ini: ${r.end ? U.d(r.end) : '-'}</p>`,
            buttons: [{ label: 'Batal' }, { label: 'Perpanjang', cls: 'primary', onClick: (m) => { Svc.extendRecurring(r.id, +U.$('#em', m).value); U.toast('Kontrak diperpanjang', 'ok'); dt.redraw(); } }] });
        } catch (err) { U.toast(err.message, 'err'); }
      };
      const add = U.$('#add'); if (add) add.onclick = () => recurringForm(q.kontrak ? (() => { const k = DB.get('contracts', q.kontrak); return { customerId: k.customerId, contractId: k.id, name: k.title, start: k.start, end: k.end, items: k.items, taxId: k.taxId }; })() : {}, dt.redraw);
      const run = U.$('#run'); if (run) run.onclick = () => { const n = Svc.runAllRecurring(); U.toast(n ? `${n} faktur berkala dibuat` : 'Semua periode sudah ditagih', n ? 'ok' : ''); dt.redraw(); };
      if (q.lihat && DB.get('recurring', q.lihat)) scheduleView(DB.get('recurring', q.lihat));
      if (q.kontrak && can && DB.get('contracts', q.kontrak)) add.click();
    },
  };
})();
