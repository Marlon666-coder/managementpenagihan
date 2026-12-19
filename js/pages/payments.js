/* Pembayaran, cicilan, uang muka, saldo kredit, pengembalian dana, nota koreksi, kwitansi */
'use strict';
(() => {
  const e = U.esc;
  const METHODS = ['Transfer', 'Tunai', 'QRIS', 'Giro/Cek', 'Virtual Account', 'Lainnya'];

  function paymentForm(pre = {}) {
    if (!Auth.can('payment.record')) return U.toast('Anda tidak memiliki hak akses mencatat pembayaran', 'err');
    let alloc = {};
    U.modal({
      title: 'Catat pembayaran pelanggan', size: 'xl', sticky: true,
      body: `<form class="form-grid g3" id="pf">
        <div class="field" style="grid-column:span 2"><label>Pelanggan <span class="req">*</span></label><select class="input" name="customerId" id="pc">${UI.custOptions(pre.customerId)}</select></div>
        <div class="field"><label>Nomor pembayaran</label><input class="input" value="${e(DB.previewNo('BYR', U.today()))} (otomatis)" readonly></div>
        <div class="field"><label>Tanggal pembayaran <span class="req">*</span></label><input class="input" type="date" name="date" value="${e(pre.date || U.today())}" max="${U.today()}"></div>
        <div class="field"><label>Nominal diterima (Rp) <span class="req">*</span></label><input class="input" name="amount" id="pa" data-money value="${U.toInt(pre.amount) || 0}" style="font-size:16px;font-weight:700"></div>
        <div class="field"><label>Metode pembayaran</label><select class="input" name="method" id="pm">${U.opt(METHODS, 'Transfer')}</select></div>
        <div class="field"><label>Rekening penerima</label><select class="input" name="bankAccountId" id="pb">${UI.bankOptions(pre.bankAccountId || (DB.s.bankAccounts.find(b => b.primary) || {}).id)}</select></div>
        ${UI.scopeFields({})}
        <div class="field"><label>Nomor referensi bank</label><input class="input" name="ref" placeholder="No. transaksi / SP2D" value="${e(pre.ref || '')}"></div>
        <div class="field"><label>Bukti pembayaran (foto/PDF, maks. 2 MB)</label><input class="input" type="file" id="pp" accept="image/*,.pdf"></div>
        <div class="field full"><label>Catatan</label><input class="input" name="note" value="${e(pre.note || '')}"></div></form>
        <div style="margin-top:18px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0;font-size:15px">Alokasi ke faktur / piutang</h3><span class="hint">Satu pembayaran dapat dialokasikan ke beberapa faktur. Sisa yang tidak dialokasikan menjadi saldo kredit (uang muka/kelebihan bayar).</span>
          <button class="btn sm" type="button" id="auto" style="margin-left:auto">Alokasi otomatis (terlama dulu)</button><button class="btn sm" type="button" id="clr">Kosongkan</button></div>
        <div id="al" style="margin-top:8px"></div><div id="alsum" class="summary-box" style="margin-top:12px"></div>`,
      onOpen: (m) => {
        U.bindMoney(m);
        const pc = U.$('#pc', m), pa = U.$('#pa', m);
        U.$('#pm', m).onchange = (ev) => { if (ev.target.value === 'Tunai') U.$('#pb', m).value = (DB.s.bankAccounts.find(b => b.cash) || {}).id || ''; };
        UI.bindScope(m);
        const scCo = U.$('[data-sc-co]', m);
        if (scCo) scCo.addEventListener('change', () => { Object.keys(alloc).forEach(k => delete alloc[k]); draw(); });
        const recs = () => Calc.receivables(pc.value).filter(r => r.outstanding > 0 && (!scCo || (r.ref.companyId || '') === scCo.value));
        function draw() {
          const rs = recs();
          U.$('#al', m).innerHTML = !pc.value ? '<p class="muted">Pilih pelanggan terlebih dahulu.</p>' : rs.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Faktur / piutang</th><th>Tanggal</th><th>Jatuh tempo</th><th class="num">Nilai</th><th class="num">Sisa tagihan</th><th class="num" style="width:180px">Dibayar sekarang</th><th class="num">Sisa setelah bayar</th></tr></thead><tbody>
            ${rs.map(r => { const k = r.type + ':' + r.id; const v = alloc[k] || 0; return `<tr><td><b>${e(r.no)}</b>${r.type === 'OB' ? ' ' + UI.pill('Saldo awal', 'b-draf') : ''}</td><td>${U.d(r.date)}</td><td>${U.d(r.dueDate)}${r.dueDate < U.today() ? ' <span class="badge b-lewat">lewat</span>' : ''}</td><td class="num">${U.rp(r.total)}</td><td class="num">${U.rp(r.outstanding)}</td>
              <td><div style="display:flex;gap:4px"><input class="input num" data-k="${k}" value="${v ? U.fmtN(v) : ''}" placeholder="0"><button type="button" class="btn sm" data-full="${k}" title="Lunasi">Lunas</button></div></td><td class="num" data-rest="${k}">${U.rp(r.outstanding - v)}</td></tr>`; }).join('')}</tbody></table></div>`
            : '<div class="alert info">Pelanggan tidak memiliki tagihan terbuka. Pembayaran akan dicatat sebagai uang muka (saldo kredit).</div>';
          U.$$('[data-k]', m).forEach(inp => {
            inp.oninput = () => { alloc[inp.dataset.k] = U.toInt(inp.value); summary(); };
            inp.onblur = () => { const r = rs.find(x => x.type + ':' + x.id === inp.dataset.k); let v = U.toInt(inp.value); if (v > r.outstanding) { v = r.outstanding; U.toast('Alokasi dibatasi sebesar sisa tagihan'); } alloc[inp.dataset.k] = v; inp.value = v ? U.fmtN(v) : ''; summary(); };
          });
          U.$$('[data-full]', m).forEach(b => b.onclick = () => { const r = rs.find(x => x.type + ':' + x.id === b.dataset.full); alloc[b.dataset.full] = r.outstanding; const tot = U.sum(Object.values(alloc)); if (U.toInt(pa.value) < tot) pa.value = U.fmtN(tot); draw(); });
          summary();
        }
        function summary() {
          const amt = U.toInt(pa.value), tot = U.sum(Object.values(alloc)), rs = recs();
          rs.forEach(r => { const k = r.type + ':' + r.id; const c = U.$(`[data-rest="${k}"]`, m); if (c) c.textContent = U.rp(r.outstanding - (alloc[k] || 0)); });
          const S = pc.value ? Calc.customerSummary(pc.value) : null;
          U.$('#alsum', m).innerHTML = `<div class="r"><span>Nominal diterima</span><b>${U.rp(amt)}</b></div><div class="r"><span>Total dialokasikan ke faktur</span><b>${U.rp(tot)}</b></div>
            <div class="r ${tot > amt ? 'text-danger' : ''}"><span>${tot > amt ? 'Alokasi melebihi nominal!' : 'Menjadi saldo kredit (uang muka / kelebihan bayar)'}</span><b>${U.rp(Math.max(0, amt - tot))}</b></div>
            ${S ? `<div class="r total"><span>Sisa utang pelanggan setelah pembayaran</span><span>${U.rp(S.saldo - tot)}</span></div>` : ''}<div class="hint"><i>${e(U.terbilang(amt))}</i></div>`;
        }
        pc.onchange = () => { alloc = {}; draw(); };
        pa.addEventListener('input', summary);
        U.$('#auto', m).onclick = () => { alloc = Calc.autoAllocate(recs(), U.toInt(pa.value)); if (!U.toInt(pa.value)) U.toast('Isi nominal diterima terlebih dahulu'); draw(); };
        U.$('#clr', m).onclick = () => { alloc = {}; draw(); };
        if (pre.invoiceId) { const r = recs().find(x => x.type === 'INV' && x.id === pre.invoiceId); if (r) { alloc['INV:' + r.id] = r.outstanding; pa.value = U.fmtN(r.outstanding); } }
        draw();
      },
      buttons: [{ label: 'Batal' }, { label: 'Simpan pembayaran', cls: 'primary', onClick: async (m) => {
        const d = U.formData(U.$('#pf', m));
        const f = U.$('#pp', m).files[0]; if (f) d.proof = await U.fileToDataURL(f);
        d.allocations = Object.entries(alloc).filter(([, v]) => v > 0).map(([k, v]) => { const [type, id] = k.split(':'); return { type, id, amount: v }; });
        const left = d.amount - U.sum(d.allocations, 'amount');
        if (left > 0 && !(await U.confirm(`${U.rp(left)} tidak dialokasikan ke faktur dan akan dicatat sebagai <b>saldo kredit</b> pelanggan (uang muka/kelebihan bayar). Lanjutkan?`))) return false;
        const p = Svc.recordPayment(d);
        U.toast(`Pembayaran ${p.no} tersimpan — kwitansi dibuat otomatis`, 'ok');
        if (pre.onSaved) return pre.onSaved(p);
        setTimeout(() => { App.go('#/pembayaran/' + p.id); }, 50);
      } }],
    });
  }
  Pages._paymentForm = paymentForm;
  // Catat pembayaran cepat untuk SATU faktur: cukup cek nominal & tanggal lalu simpan
  function quickPay(inv, onSaved) {
    const r = Calc.recInv(inv), c = DB.get('customers', inv.customerId) || {};
    const banks = DB.s.bankAccounts.filter(b => b.active !== false);
    const prim = (banks.find(b => b.primary && !b.cash) || banks.find(b => !b.cash) || banks[0] || {}).id;
    U.modal({
      title: `Catat pembayaran — ${inv.no}`, size: 'md',
      body: `<div class="summary-box" style="margin-bottom:14px"><div class="r"><span>${e(c.name || '')}</span><b>Sisa tagihan ${U.rp(r.outstanding)}</b></div></div>
        <form class="form-grid" id="qpf" style="grid-template-columns:1fr 1fr">
          <div class="field full"><label>Uang yang diterima</label><input class="input num" id="qa" data-money value="${U.fmtN(r.outstanding)}" style="font-size:20px;font-weight:700">
            <div style="display:flex;gap:6px;margin-top:6px"><button type="button" class="btn sm" data-amt="${r.outstanding}">Lunas ${U.rp(r.outstanding)}</button><button type="button" class="btn sm ghost" data-amt="${Math.round(r.outstanding / 2)}">Setengah</button></div></div>
          <div class="field"><label>Tanggal diterima</label><input class="input" type="date" id="qd" value="${U.today()}" max="${U.today()}"></div>
          <div class="field"><label>Cara bayar</label><select class="input" id="qm">${U.opt(['Transfer', 'Tunai', 'Giro/Cek', 'Lainnya'], 'Transfer')}</select></div>
          <div class="field full"><label>Masuk ke rekening</label><select class="input" id="qb">${UI.bankOptions(prim)}</select></div>
          <div class="field full"><label>Bukti transfer (opsional)</label><input class="input" type="file" id="qp" accept="image/*,.pdf"></div></form>
        <p class="hint" style="margin-top:10px">Kwitansi dibuat otomatis. Untuk satu transfer yang membayar beberapa faktur sekaligus, pakai <a href="#/pembayaran?baru=1&pelanggan=${inv.customerId}&faktur=${inv.id}">form pembayaran lengkap</a>.</p>`,
      onOpen: (m) => {
        U.bindMoney(m);
        U.$('a[href^="#/pembayaran"]', m).addEventListener('click', () => U.$('.x', m).click());
        U.$$('[data-amt]', m).forEach(b => b.onclick = () => { U.$('#qa', m).value = U.fmtN(+b.dataset.amt); });
        const qm = U.$('#qm', m), qb = U.$('#qb', m);
        qm.onchange = () => { if (qm.value === 'Tunai') { const k = banks.find(b => b.cash); if (k) qb.value = k.id; } else if (prim) qb.value = prim; };
      },
      buttons: [{ label: 'Batal' }, { label: 'Simpan pembayaran', cls: 'primary', onClick: async (m) => {
        const amount = U.toInt(U.$('#qa', m).value);
        if (amount <= 0) throw new Error('Isi nominal uang yang diterima');
        const alloc = Math.min(amount, r.outstanding);
        if (amount > r.outstanding && !(await U.confirm(`Uang diterima lebih besar dari sisa tagihan. Kelebihan <b>${U.rp(amount - r.outstanding)}</b> dicatat sebagai saldo kredit pelanggan. Lanjutkan?`))) return false;
        const f = U.$('#qp', m).files[0];
        const p = Svc.recordPayment({ customerId: inv.customerId, date: U.$('#qd', m).value, amount, method: U.$('#qm', m).value, bankAccountId: U.$('#qb', m).value,
          proof: f ? await U.fileToDataURL(f) : null, companyId: inv.companyId || '', branchId: inv.branchId || '', allocations: [{ type: 'INV', id: inv.id, amount: alloc }] });
        U.toast(amount >= r.outstanding ? `Faktur ${inv.no} LUNAS — kwitansi ${p.no ? 'dibuat' : ''}` : `Pembayaran ${p.no} tersimpan`, 'ok');
        onSaved && onSaved(p);
      } }],
    });
  }
  Pages._quickPay = quickPay;

  function creditForm(cid) {
    if (!Auth.can('payment.record')) return U.toast('Tidak ada hak akses', 'err');
    const credit = Calc.customerCredit(cid);
    const recs = Calc.receivables(cid).filter(r => r.outstanding > 0);
    let alloc = Calc.autoAllocate(recs, credit);
    U.modal({
      title: `Gunakan saldo kredit — ${Svc.custName(cid)}`, size: 'lg',
      body: `<div class="alert info">Saldo kredit tersedia: <b>${U.rp(credit)}</b></div>${recs.length ? `<table class="tbl"><thead><tr><th>Faktur</th><th>Jatuh tempo</th><th class="num">Sisa</th><th class="num">Alokasi</th></tr></thead><tbody>
        ${recs.map(r => `<tr><td>${e(r.no)}</td><td>${U.d(r.dueDate)}</td><td class="num">${U.rp(r.outstanding)}</td><td><input class="input num" data-k="${r.type}:${r.id}" value="${U.fmtN(alloc[r.type + ':' + r.id] || 0)}"></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Tidak ada tagihan terbuka.</p>'}`,
      buttons: [{ label: 'Batal' }, ...(recs.length ? [{ label: 'Alokasikan', cls: 'primary', onClick: (m) => {
        const list = U.$$('[data-k]', m).map(i => { const [type, id] = i.dataset.k.split(':'); return { type, id, amount: U.toInt(i.value) }; });
        Svc.applyCredit(cid, list); U.toast('Saldo kredit dialokasikan', 'ok'); App.render();
      } }] : [])],
    });
  }
  function refundForm(cid) {
    if (!Auth.can('trx.cancel')) return U.toast('Pengembalian dana memerlukan hak akses pembatalan/koreksi transaksi', 'err');
    const credit = Calc.customerCredit(cid);
    U.modal({
      title: `Pengembalian dana — ${Svc.custName(cid)}`, size: 'sm',
      body: `<div class="alert info">Saldo kredit tersedia: <b>${U.rp(credit)}</b></div><form class="form-grid" style="grid-template-columns:1fr">
        <div class="field"><label>Tanggal</label><input class="input" type="date" name="date" value="${U.today()}"></div>
        <div class="field"><label>Nominal dikembalikan</label><input class="input" name="amount" data-money value="${credit}"></div>
        <div class="field"><label>Metode</label><select class="input" name="method">${U.opt(METHODS, 'Transfer')}</select></div>
        <div class="field"><label>Dari rekening</label><select class="input" name="bankAccountId">${UI.bankOptions()}</select></div>
        <div class="field"><label>Keterangan</label><input class="input" name="note"></div></form>`,
      onOpen: (m) => U.bindMoney(m),
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { Svc.refund({ customerId: cid, ...U.formData(U.$('form', m)) }); U.toast('Pengembalian dana tercatat', 'ok'); App.render(); } }],
    });
  }
  Pages._creditNoteForm = (type, id, cb) => {
    const rec = type === 'INV' ? Calc.recInv(DB.get('invoices', id)) : Calc.recOB(DB.get('openingBalances', id));
    U.modal({
      title: `Nota koreksi tagihan — ${rec.no}`, size: 'sm',
      body: `<p class="muted" style="margin-top:0">Nota koreksi mengurangi sisa tagihan tanpa menghapus faktur (mis. retur barang, potongan susulan). Sisa tagihan saat ini <b>${U.rp(rec.outstanding)}</b>.</p>
        <form class="form-grid" style="grid-template-columns:1fr"><div class="field"><label>Tanggal</label><input class="input" type="date" name="date" value="${U.today()}"></div>
        <div class="field"><label>Nominal koreksi</label><input class="input" name="amount" data-money value="0"></div>
        <div class="field"><label>Alasan <span class="req">*</span></label><textarea class="input" name="reason"></textarea></div></form>`,
      onOpen: (m) => U.bindMoney(m),
      buttons: [{ label: 'Batal' }, { label: 'Simpan koreksi', cls: 'primary', onClick: (m) => { Auth.need('trx.cancel'); Svc.creditNote({ targetType: type, targetId: id, ...U.formData(U.$('form', m)) }); U.toast('Nota koreksi tersimpan', 'ok'); cb && cb(); } }],
    });
  };

  function paymentDetail(el, id) {
    const p = DB.get('payments', id);
    if (!p) { el.innerHTML = '<div class="card"><div class="empty">Pembayaran tidak ditemukan</div></div>'; return; }
    const allocs = DB.s.allocations.filter(a => a.paymentId === id);
    const k = DB.s.receipts.find(r => r.paymentId === id);
    const bank = DB.get('bankAccounts', p.bankAccountId);
    const left = Calc.unallocated(p);
    el.innerHTML = `${UI.head(p.no, `${p.status === 'batal' ? Calc.badge('batal') : UI.pill(p.kind, 'b-lunas')} &nbsp; ${e(Svc.custName(p.customerId))}`,
      `<a class="btn" href="#/pembayaran">← Daftar</a><button class="btn primary" id="kw">Kwitansi ${k ? e(k.no) : ''}</button>${p.status !== 'batal' && !Svc.pendingFor(id) ? (Svc.canRequestCancel('batal_bayar') ? '<button class="btn danger" id="rq">Ajukan pembatalan</button>' : Auth.can('trx.cancel') ? '<button class="btn danger" id="cx">Koreksi / batalkan</button>' : '') : ''}`)}
      ${Pages._approval.box(id)}
      ${p.status === 'batal' ? `<div class="alert danger">Pembayaran dibatalkan ${U.fmtDT(p.cancelledAt)} oleh ${e(p.cancelledBy)}. Alasan: ${e(p.cancelReason)}. Alokasinya tidak lagi dihitung dan kwitansi dinyatakan batal.</div>` : ''}
      <div class="grid g2" style="align-items:start"><div class="card"><div class="card-b"><div class="form-grid">
        ${[['Pelanggan', `<a href="#/pelanggan/${p.customerId}">${e(Svc.custName(p.customerId))}</a>`], ['Tanggal', U.d(p.date)], ['Nominal', `<span style="font-size:20px">${U.rp(p.amount)}</span>`], ['Terbilang', `<i>${e(U.terbilang(p.amount))}</i>`], ['Metode', e(p.method)], ['Rekening penerima', bank ? e(bank.cash ? bank.bank : `${bank.bank} ${bank.number}`) : '-'], ['No. referensi', e(p.ref || '-')], ['Petugas penerima', e(p.receivedBy)], ['Kwitansi', k ? e(k.no) : '-'], ['Catatan', e(p.note || '-')]]
          .map(([a, b]) => `<div><div class="small muted">${a}</div><div class="bold">${b}</div></div>`).join('')}
        ${p.proof ? `<div><div class="small muted">Bukti pembayaran</div><button class="btn sm" id="pr">📎 ${e(p.proof.name)}</button></div>` : ''}</div></div></div>
        <div class="card"><div class="card-h"><h3>Alokasi pembayaran</h3></div><div class="card-b">
          <table class="tbl"><thead><tr><th>Faktur / piutang</th><th>Tanggal alokasi</th><th class="num">Nominal</th></tr></thead><tbody>
          ${allocs.map(a => { const t = a.targetType === 'INV' ? DB.get('invoices', a.targetId) : DB.get('openingBalances', a.targetId); return `<tr><td>${a.targetType === 'INV' ? `<a href="#/faktur/${t.id}">${e(t.no)}</a>` : e(t.no)}${a.fromCredit ? ' ' + UI.pill('dari saldo kredit', 'b-draf') : ''}</td><td>${U.d(a.date)}</td><td class="num">${U.rp(a.amount)}</td></tr>`; }).join('') || '<tr><td colspan="3" class="muted">Tidak ada alokasi (uang muka)</td></tr>'}</tbody>
          <tfoot><tr><td colspan="2">Belum dialokasikan (saldo kredit)</td><td class="num">${U.rp(left)}</td></tr></tfoot></table>
          ${left > 0 && p.status !== 'batal' && Auth.can('payment.record') ? `<button class="btn sm" style="margin-top:10px" id="uc">Gunakan saldo kredit untuk faktur</button>` : ''}</div></div></div>`;
    U.$('#kw').onclick = () => Docs.receipt(p);
    const pr = U.$('#pr'); if (pr) pr.onclick = () => U.openAttachment(p.proof);
    const uc = U.$('#uc'); if (uc) uc.onclick = () => creditForm(p.customerId);
    Pages._approval.bind(el);
    const rq = U.$('#rq'); if (rq) rq.onclick = async () => { const why = await UI.ask(`Alasan pembatalan pembayaran ${e(p.no)} (akan dibaca direktur)`); if (!why) return; try { Svc.requestApproval('batal_bayar', id, why); U.toast('Permintaan pembatalan dikirim ke direktur', 'ok'); App.render(); } catch (err) { U.toast(err.message, 'err'); } };
    const cx = U.$('#cx'); if (cx) cx.onclick = async () => {
      const why = await UI.ask(`Alasan koreksi/pembatalan pembayaran ${e(p.no)} (mis. salah input nominal). Setelah dibatalkan, catat ulang pembayaran yang benar.`);
      if (!why) return;
      try { Svc.cancelPayment(id, why); U.toast('Pembayaran dibatalkan. Silakan catat ulang bila diperlukan.'); App.render(); } catch (err) { U.toast(err.message, 'err'); }
    };
  }

  Pages.pembayaran = {
    title: 'Pembayaran',
    render(el, parts, q) {
      if (parts[0]) return paymentDetail(el, parts[0]);
      const can = Auth.can('payment.record');
      el.innerHTML = UI.head('Pembayaran', 'Pencatatan pembayaran penuh, cicilan, uang muka dan kelebihan bayar', can ? '<button class="btn primary" id="add">+ Catat pembayaran</button>' : '') +
        `<div class="tabs"><button class="active" data-t="pay">Pembayaran</button><button data-t="credit">Saldo kredit & uang muka</button><button data-t="refund">Pengembalian dana</button><button data-t="cn">Nota koreksi</button></div><div id="tab"></div>`;
      const tabs = {
        pay: (box) => {
          const f = { m: '', b: '', st: '', from: '', to: '' };
          const dt = UI.dataTable(box, {
            toolbar: `<select class="input" id="fm"><option value="">Semua metode</option>${U.opt(METHODS)}</select><select class="input" id="fb"><option value="">Semua rekening</option>${U.opt(DB.s.bankAccounts, '', 'id', b => b.bank)}</select>
              <select class="input" id="fst"><option value="">Semua status</option><option value="valid">Valid</option><option value="batal">Dibatalkan</option></select><input type="date" class="input" id="ff"><input type="date" class="input" id="ft">`,
            rows: () => DB.s.payments.filter(p => Ops.inScope(p) && (!f.m || p.method === f.m) && (!f.b || p.bankAccountId === f.b) && (!f.st || p.status === f.st) && (!f.from || p.date >= f.from) && (!f.to || p.date <= f.to)),
            search: p => `${p.no} ${Svc.custName(p.customerId)} ${p.ref} ${p.note}`, sort: 1, pageSize: 20, rowHref: p => '#/pembayaran/' + p.id,
            empty: 'Belum ada pembayaran', emptyHint: 'Setiap pembayaran yang dicatat otomatis dibuatkan kwitansi.', emptyIcon: 'pay', emptyAction: can ? 'Catat pembayaran' : '', onEmptyAction: () => paymentForm({}),
            columns: [
              { label: 'Nomor', render: p => `<a class="bold" href="#/pembayaran/${p.id}">${e(p.no)}</a>`, sortVal: p => p.no },
              { label: 'Tanggal', render: p => U.d(p.date), sortVal: p => p.date + p.no },
              { label: 'Pelanggan', cls: 'wide', render: p => `<a href="#/pelanggan/${p.customerId}">${e(Svc.custName(p.customerId))}</a>` },
              { label: 'Metode', render: p => `${e(p.method)}<div class="small muted">${e((DB.get('bankAccounts', p.bankAccountId) || {}).bank || '')}</div>` },
              { label: 'Referensi', render: p => e(p.ref || '-') },
              { label: 'Jenis', render: p => e(p.kind) },
              { label: 'Nominal', num: true, render: p => `<b style="${p.status === 'batal' ? 'text-decoration:line-through' : ''}">${U.rp(p.amount)}</b>`, sortVal: p => p.amount },
              { label: 'Status', render: p => p.status === 'batal' ? Calc.badge('batal') : UI.pill('Valid', 'b-lunas') },
              { label: '', cls: 'act', render: p => `<button class="btn sm" data-kw="${p.id}">Kwitansi</button>` },
            ],
            footer: rows => `<tr><td colspan="6">TOTAL PEMBAYARAN VALID</td><td class="num">${U.rp(U.sum(rows.filter(p => p.status !== 'batal'), 'amount'))}</td><td colspan="2"></td></tr>`,
          });
          [['fm', 'm'], ['fb', 'b'], ['fst', 'st'], ['ff', 'from'], ['ft', 'to']].forEach(([i, k]) => { U.$('#' + i).onchange = (ev) => { f[k] = ev.target.value; dt.redraw(); }; });
        },
        credit: (box) => {
          const list = DB.s.customers.map(c => ({ c, credit: Calc.customerCredit(c.id), S: Calc.customerSummary(c.id) })).filter(x => x.credit > 0);
          box.innerHTML = `<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Pelanggan</th><th class="num">Saldo kredit</th><th class="num">Sisa utang</th><th></th></tr></thead><tbody>
            ${list.map(x => `<tr><td><a href="#/pelanggan/${x.c.id}">${e(x.c.name)}</a></td><td class="num bold text-ok">${U.rp(x.credit)}</td><td class="num">${U.rp(x.S.saldo)}</td><td class="act">${can ? `<button class="btn sm primary" data-use="${x.c.id}">Gunakan untuk faktur</button>` : ''} ${Auth.can('trx.cancel') ? `<button class="btn sm" data-rf="${x.c.id}">Kembalikan dana</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Tidak ada saldo kredit pelanggan</td></tr>'}
            </tbody></table></div></div><p class="hint">Saldo kredit berasal dari uang muka atau kelebihan pembayaran yang belum dialokasikan ke faktur.</p>`;
        },
        refund: (box) => { UI.dataTable(box, { rows: () => DB.s.refunds.slice(), sort: 1, columns: [
          { label: 'Nomor', render: r => `<b>${e(r.no)}</b>` }, { label: 'Tanggal', render: r => U.d(r.date), sortVal: r => r.date }, { label: 'Pelanggan', render: r => e(Svc.custName(r.customerId)) },
          { label: 'Metode', render: r => e(r.method) }, { label: 'Keterangan', render: r => e(r.note || '-') }, { label: 'Nominal', num: true, render: r => U.rp(r.amount) }], empty: 'Belum ada pengembalian dana' }); },
        cn: (box) => { UI.dataTable(box, { rows: () => DB.s.creditNotes.slice(), sort: 1, columns: [
          { label: 'Nomor', render: r => `<b>${e(r.no)}</b>` }, { label: 'Tanggal', render: r => U.d(r.date), sortVal: r => r.date }, { label: 'Pelanggan', render: r => e(Svc.custName(r.customerId)) },
          { label: 'Faktur', render: r => r.targetType === 'INV' ? `<a href="#/faktur/${r.targetId}">${e(r.targetNo)}</a>` : e(r.targetNo) }, { label: 'Alasan', render: r => e(r.reason) }, { label: 'Nominal', num: true, render: r => U.rp(r.amount) }, { label: 'Oleh', render: r => e(r.by) }], empty: 'Belum ada nota koreksi' }); },
      };
      const show = (t) => { U.$$('.tabs button', el).forEach(b => b.classList.toggle('active', b.dataset.t === t)); const box = U.$('#tab'); box.innerHTML = ''; tabs[t](box); };
      U.$$('.tabs button', el).forEach(b => b.onclick = () => show(b.dataset.t));
      el.onclick = (ev) => {
        const b = ev.target.closest('[data-kw],[data-use],[data-rf]'); if (!b) return;
        if (b.dataset.kw) Docs.receipt(DB.get('payments', b.dataset.kw));
        if (b.dataset.use) creditForm(b.dataset.use);
        if (b.dataset.rf) refundForm(b.dataset.rf);
      };
      show(q.kredit ? 'credit' : 'pay');
      const add = U.$('#add'); if (add) add.onclick = () => paymentForm({});
      if (q.baru) paymentForm({ customerId: q.pelanggan, invoiceId: q.faktur });
      if (q.kredit && DB.get('customers', q.kredit)) creditForm(q.kredit);
      if (q.baru || q.kredit) history.replaceState(null, '', '#/pembayaran');
    },
  };

  // ================= KWITANSI =================
  Pages.kwitansi = {
    title: 'Kwitansi',
    render(el) {
      el.innerHTML = UI.head('Kwitansi', 'Bukti penerimaan pembayaran — dibuat otomatis setiap pembayaran dicatat') + '<div id="dt"></div>';
      UI.dataTable(U.$('#dt'), {
        rows: () => DB.s.receipts.map(k => ({ k, p: DB.get('payments', k.paymentId) })).filter(x => x.p),
        search: x => `${x.k.no} ${x.p.no} ${Svc.custName(x.p.customerId)}`, sort: 1, pageSize: 20,
        columns: [
          { label: 'No. kwitansi', render: x => `<b>${e(x.k.no)}</b>`, sortVal: x => x.k.no },
          { label: 'Tanggal', render: x => U.d(x.k.date), sortVal: x => x.k.date + x.k.no },
          { label: 'Diterima dari', render: x => e(Svc.custName(x.p.customerId)) },
          { label: 'No. pembayaran', render: x => `<a href="#/pembayaran/${x.p.id}">${e(x.p.no)}</a>` },
          { label: 'Metode', render: x => e(x.p.method) },
          { label: 'Jumlah', num: true, render: x => `<b>${U.rp(x.p.amount)}</b>`, sortVal: x => x.p.amount },
          { label: 'Status', render: x => x.k.status === 'batal' ? Calc.badge('batal') : UI.pill('Sah', 'b-lunas') },
          { label: '', cls: 'act', render: x => `<button class="btn sm primary" data-kw="${x.p.id}">Cetak / PDF</button>` },
        ],
      });
      el.onclick = (ev) => { const b = ev.target.closest('[data-kw]'); if (b) Docs.receipt(DB.get('payments', b.dataset.kw)); };
    },
  };
})();
