/* Layanan bisnis: semua perubahan data transaksi melewati fungsi di sini (validasi + transaksi + riwayat) */
'use strict';
const Svc = (() => {
  const err = (m) => { throw new Error(m); };
  const me = () => (typeof Auth !== 'undefined' && Auth.user()) || { id: 'system', username: 'sistem', name: 'Sistem' };
  const custName = (id) => (DB.get('customers', id) || {}).name || '-';

  // ---------- Pelanggan ----------
  function saveCustomer(d, id) {
    if (!d.name) err('Nama pelanggan wajib diisi');
    return DB.tx(st => {
      if (id) {
        const c = DB.get('customers', id); const before = { ...c };
        Object.assign(c, d, { updatedAt: U.nowISO() });
        DB.log('Ubah', 'Pelanggan', c.code, c.name, DB.diff(before, c, Object.keys(d)));
        return c;
      }
      const c = { id: U.uid(), code: DB.nextCode('PLG', 'customer'), status: 'Aktif', createdAt: U.nowISO(), ...d };
      st.customers.push(c);
      DB.log('Tambah', 'Pelanggan', c.code, c.name);
      return c;
    });
  }

  // ---------- Barang/Jasa ----------
  function saveProduct(d, id) {
    if (!d.name) err('Nama barang/jasa wajib diisi');
    return DB.tx(st => {
      if (d.code && st.products.some(p => p.code === d.code && p.id !== id)) err('Kode barang/jasa sudah dipakai');
      if (id) {
        const p = DB.get('products', id); const before = { ...p };
        Object.assign(p, d, { code: d.code || p.code, updatedAt: U.nowISO() });
        DB.log('Ubah', 'Barang/Jasa', p.code, p.name, DB.diff(before, p, Object.keys(d)));
        return p;
      }
      const p = { id: U.uid(), status: 'Aktif', createdAt: U.nowISO(), ...d };
      if (!p.code) p.code = DB.nextCode(p.kind === 'jasa' ? 'JSA' : 'BRG', 'product_' + p.kind, 4);
      st.products.push(p);
      DB.log('Tambah', 'Barang/Jasa', p.code, p.name);
      return p;
    });
  }

  // ---------- Faktur ----------
  function normalizeItems(items) {
    return (items || []).filter(it => (it.desc || '').trim() || it.productId).map(it => ({
      productId: it.productId || '', desc: (it.desc || '').trim(), qty: U.num(it.qty) || 0, unit: it.unit || '', price: U.toInt(it.price),
      discType: it.discType === '%' ? '%' : 'Rp', disc: it.discType === '%' ? Math.min(100, U.num(it.disc)) : U.toInt(it.disc),
    }));
  }
  function validateDoc(d, label = 'Faktur') {
    if (!d.customerId) err('Pelanggan wajib dipilih');
    if (!d.items.length) err(`${label} minimal berisi satu baris barang/jasa`);
    d.items.forEach((it, i) => {
      if (!it.desc) err(`Uraian baris ${i + 1} wajib diisi`);
      if (it.qty <= 0) err(`Jumlah baris ${i + 1} harus lebih dari 0`);
      if (it.price < 0) err(`Harga baris ${i + 1} tidak boleh negatif`);
    });
  }
  // Simpan faktur (draf). issue=true langsung terbitkan.
  function saveInvoice(d, id, issue = false) {
    const data = { ...d, items: normalizeItems(d.items) };
    validateDoc(data);
    if (!data.date) err('Tanggal faktur wajib diisi');
    if (data.dueDate && data.dueDate < data.date) err('Tanggal jatuh tempo tidak boleh sebelum tanggal faktur');
    // Validasi ulang perhitungan — total selalu dihitung ulang oleh sistem, bukan dari input
    const t = Calc.totals(data);
    if (t.total <= 0) err('Total faktur harus lebih dari 0');
    data.subtotal = t.subtotal; data.discountTotal = t.discount; data.taxAmount = t.tax; data.total = t.total;
    return DB.tx(st => {
      let inv;
      if (id) {
        inv = DB.get('invoices', id);
        if (inv.status !== 'draf') err('Faktur yang sudah diterbitkan tidak dapat diubah. Gunakan pembatalan atau nota koreksi.');
        if (pendingFor(id)) err('Draf ini sedang menunggu persetujuan direktur. Tarik permintaannya terlebih dahulu untuk mengubah.');
        const before = { ...inv };
        Object.assign(inv, data, { updatedAt: U.nowISO(), updatedBy: me().username });
        DB.log('Ubah', 'Faktur (draf)', inv.draftNo, custName(inv.customerId), DB.diff(before, inv, ['customerId', 'date', 'dueDate', 'total', 'contractNo', 'period']));
      } else {
        inv = { id: U.uid(), status: 'draf', draftNo: 'DRAF-' + Date.now().toString(36).toUpperCase().slice(-6), createdAt: U.nowISO(), createdBy: me().username, ...data };
        st.invoices.push(inv);
        DB.log('Tambah', 'Faktur (draf)', inv.draftNo, `${custName(inv.customerId)} · ${U.rp(inv.total)}`);
      }
      if (issue) issueInner(inv);
      return inv;
    });
  }
  function issueInner(inv) {
    if (inv.status !== 'draf') err('Hanya draf yang dapat diterbitkan');
    const why = issueReasons(inv);
    if (why.length) err(`Faktur ini memerlukan persetujuan direktur (${why.join('; ')}). Gunakan "Ajukan persetujuan".`);
    if (inv.recurringId || inv.contractId) {
      const dup = DB.s.invoices.find(x => x.id !== inv.id && x.status === 'terbit' && x.periodKey && x.periodKey === inv.periodKey &&
        ((inv.recurringId && x.recurringId === inv.recurringId) || (inv.contractId && x.contractId === inv.contractId)));
      if (dup) err(`Faktur untuk kontrak dan periode yang sama sudah ada (${dup.no})`);
    }
    inv.no = DB.nextNo('INV', inv.date, inv);
    inv.status = 'terbit'; inv.issuedAt = U.nowISO(); inv.issuedBy = me().username;
    if (!inv.dueDate) inv.dueDate = inv.date;
    if (typeof Ops !== 'undefined') Ops.onInvoiceIssued(inv);
    DB.log('Terbitkan', 'Faktur', inv.no, `${custName(inv.customerId)} · ${U.rp(inv.total)}`);
  }
  const issueInvoice = (id) => DB.tx(() => { const inv = DB.get('invoices', id); issueInner(inv); return inv; });
  function deleteDraft(id) {
    return DB.tx(st => {
      const inv = DB.get('invoices', id);
      if (!inv || inv.status !== 'draf') err('Hanya draf yang belum diterbitkan yang dapat dihapus');
      if (pendingFor(id)) err('Draf ini sedang menunggu persetujuan direktur');
      st.invoices = st.invoices.filter(x => x.id !== id);
      DB.log('Hapus', 'Faktur (draf)', inv.draftNo, custName(inv.customerId));
    });
  }
  function cancelInvoiceCheck(inv) {
    if (!inv || inv.status !== 'terbit') err('Hanya faktur terbit yang dapat dibatalkan');
    if (Calc.paidOf('INV', inv.id) > 0) err('Faktur sudah menerima pembayaran. Batalkan/koreksi pembayaran terkait terlebih dahulu.');
  }
  function cancelInvoiceInner(id, reason) {
    const inv = DB.get('invoices', id);
    cancelInvoiceCheck(inv);
    inv.status = 'batal'; inv.cancelReason = reason; inv.cancelledAt = U.nowISO(); inv.cancelledBy = me().username;
    if (typeof Ops !== 'undefined') Ops.onInvoiceCancelled(inv);
    DB.log('Batalkan', 'Faktur', inv.no, `Alasan: ${reason}`);
  }
  function cancelInvoice(id, reason) {
    if (cancelNeedsApproval()) err('Pembatalan faktur memerlukan persetujuan direktur. Gunakan "Ajukan pembatalan".');
    return DB.tx(() => cancelInvoiceInner(id, reason));
  }
  function duplicateInvoice(id) {
    const src = DB.get('invoices', id);
    const copy = JSON.parse(JSON.stringify(src));
    ['id', 'no', 'status', 'issuedAt', 'issuedBy', 'cancelReason', 'cancelledAt', 'cancelledBy', 'recurringId', 'periodKey', 'attachment'].forEach(k => delete copy[k]);
    copy.date = U.today();
    const c = DB.get('customers', copy.customerId);
    copy.dueDate = U.addDays(copy.date, termDays(c));
    return saveInvoice(copy, null, false);
  }
  const termDays = (c) => { const t = c && c.term; if (!t || t === 'Tunai') return 0; const n = parseInt(t, 10); return Number.isFinite(n) ? n : 30; };

  // ---------- Pembayaran ----------
  // d: {customerId, date, amount, method, bankAccountId, ref, proof, note, kind, allocations:[{type,id,amount}]}
  function recordPayment(d) {
    const amount = U.toInt(d.amount);
    if (!d.customerId) err('Pelanggan wajib dipilih');
    if (!d.date) err('Tanggal pembayaran wajib diisi');
    if (amount <= 0) err('Nominal pembayaran harus lebih dari 0');
    const allocs = (d.allocations || []).map(a => ({ ...a, amount: U.toInt(a.amount) })).filter(a => a.amount > 0);
    const totalAlloc = U.sum(allocs, 'amount');
    if (totalAlloc > amount) err('Total alokasi melebihi nominal pembayaran');
    return DB.tx(st => {
      const recs = Calc.receivables(d.customerId);
      const cos = new Set(allocs.map(a => { const x = recs.find(y => y.type === a.type && y.id === a.id); return x ? (x.ref.companyId || 'utama') : ''; }));
      if (cos.size > 1) err('Satu pembayaran hanya untuk tagihan dari satu perusahaan. Pisahkan pembayarannya.');
      if (cos.size === 1 && !d.companyId) d.companyId = [...cos][0] === 'utama' ? '' : [...cos][0];
      allocs.forEach(a => {
        const r = recs.find(x => x.type === a.type && x.id === a.id);
        if (!r) err('Faktur/piutang yang dialokasikan tidak valid');
        if (a.amount > r.outstanding) err(`Alokasi ke ${r.no} melebihi sisa tagihan (${U.rp(r.outstanding)})`);
      });
      const p = {
        id: U.uid(), no: DB.nextNo('BYR', d.date, d), date: d.date, customerId: d.customerId, amount, method: d.method || 'Transfer', bankAccountId: d.bankAccountId || '',
        ref: d.ref || '', proof: d.proof || null, note: d.note || '', kind: totalAlloc === 0 ? 'Uang muka' : (totalAlloc < amount ? 'Pembayaran + kelebihan' : 'Pembayaran'),
        receivedBy: me().name, status: 'valid', createdAt: U.nowISO(), companyId: d.companyId || '', branchId: d.branchId || '',
      };
      st.payments.push(p);
      allocs.forEach(a => st.allocations.push({ id: U.uid(), paymentId: p.id, targetType: a.type, targetId: a.id, amount: a.amount, date: d.date, createdAt: U.nowISO() }));
      const k = { id: U.uid(), no: DB.nextNo('KWT', d.date, d), paymentId: p.id, date: d.date, status: 'valid' };
      st.receipts.push(k); p.receiptId = k.id;
      st.notifLog.unshift({ id: U.uid(), at: U.nowISO(), type: 'bayar', title: 'Pembayaran diterima', msg: `${custName(p.customerId)} membayar ${U.rp(amount)} (${p.no})`, link: '#/pembayaran/' + p.id });
      DB.log('Tambah', 'Pembayaran', p.no, `${custName(p.customerId)} · ${U.rp(amount)}${amount > totalAlloc ? ` · saldo kredit ${U.rp(amount - totalAlloc)}` : ''}`);
      return p;
    });
  }
  function cancelPayment(id, reason) {
    if (cancelNeedsApproval()) err('Pembatalan pembayaran memerlukan persetujuan direktur. Gunakan "Ajukan pembatalan".');
    return DB.tx(st => cancelPaymentInner(st, id, reason));
  }
  function cancelPaymentInner(st, id, reason) {
    {
      const p = DB.get('payments', id);
      if (p.status === 'batal') err('Pembayaran sudah dibatalkan');
      p.status = 'batal'; p.cancelReason = reason; p.cancelledAt = U.nowISO(); p.cancelledBy = me().username;
      const pays = st.payments.filter(x => x.customerId === p.customerId && x.status !== 'batal');
      const refunded = U.sum(st.refunds.filter(r => r.customerId === p.customerId && r.status !== 'batal'), 'amount');
      if (U.sum(pays, Calc.unallocated) - refunded < 0) err('Kelebihan bayar dari pembayaran ini sudah dikembalikan ke pelanggan. Batalkan pengembalian dana terlebih dahulu.');
      const r = st.receipts.find(k => k.paymentId === id); if (r) r.status = 'batal';
      const bl = (st.bankStatements || []).find(l => l.paymentId === id); if (bl) Object.assign(bl, { paymentId: '', status: 'belum', matchedBy: '', matchedAt: '' });
      DB.log('Koreksi', 'Pembayaran', p.no, `Dibatalkan. Alasan: ${reason}`);
    }
  }
  // Gunakan saldo kredit (uang muka/kelebihan bayar) untuk melunasi faktur
  function applyCredit(customerId, allocs, date = U.today()) {
    allocs = allocs.map(a => ({ ...a, amount: U.toInt(a.amount) })).filter(a => a.amount > 0);
    const total = U.sum(allocs, 'amount');
    if (!total) err('Isi nominal alokasi');
    if (total > Calc.customerCredit(customerId)) err('Nominal melebihi saldo kredit pelanggan');
    return DB.tx(st => {
      const recs = Calc.receivables(customerId);
      const sources = st.payments.filter(p => p.customerId === customerId && p.status !== 'batal').map(p => ({ p, left: Calc.unallocated(p) })).filter(x => x.left > 0).sort((a, b) => (a.p.date > b.p.date ? 1 : -1));
      allocs.forEach(a => {
        const r = recs.find(x => x.type === a.type && x.id === a.id);
        if (!r || a.amount > r.outstanding) err('Alokasi melebihi sisa tagihan');
        let need = a.amount;
        for (const s of sources) {
          if (need <= 0) break;
          const take = Math.min(need, s.left); if (take <= 0) continue;
          st.allocations.push({ id: U.uid(), paymentId: s.p.id, targetType: a.type, targetId: a.id, amount: take, date, fromCredit: true, createdAt: U.nowISO() });
          s.left -= take; need -= take;
        }
        if (need > 0) err('Saldo kredit tidak mencukupi');
        DB.log('Alokasi', 'Saldo kredit', r.no, `${custName(customerId)} · ${U.rp(a.amount)}`);
      });
    });
  }
  function refund(d) {
    const amount = U.toInt(d.amount);
    if (amount <= 0) err('Nominal pengembalian harus lebih dari 0');
    if (amount > Calc.customerCredit(d.customerId)) err('Nominal melebihi saldo kredit pelanggan');
    return DB.tx(st => {
      const r = { id: U.uid(), no: DB.nextNo('RFD', d.date, d), date: d.date, customerId: d.customerId, amount, method: d.method, bankAccountId: d.bankAccountId, note: d.note, status: 'valid', by: me().username, createdAt: U.nowISO(), companyId: d.companyId || '', branchId: d.branchId || '' };
      st.refunds.push(r);
      DB.log('Tambah', 'Pengembalian dana', r.no, `${custName(d.customerId)} · ${U.rp(amount)}`);
      return r;
    });
  }
  // Nota koreksi tagihan (credit note) — mengurangi piutang tanpa menghapus faktur
  function creditNote(d) {
    const amount = U.toInt(d.amount);
    if (amount <= 0) err('Nominal koreksi harus lebih dari 0');
    if (!d.reason) err('Alasan koreksi wajib diisi');
    return DB.tx(st => {
      const rec = d.targetType === 'INV' ? Calc.recInv(DB.get('invoices', d.targetId)) : Calc.recOB(DB.get('openingBalances', d.targetId));
      if (amount > rec.outstanding) err(`Nominal melebihi sisa tagihan (${U.rp(rec.outstanding)})`);
      const c = { id: U.uid(), no: DB.nextNo('KN', d.date, rec.ref), date: d.date, companyId: rec.ref.companyId || '', branchId: rec.ref.branchId || '', customerId: rec.customerId, targetType: d.targetType, targetId: d.targetId, targetNo: rec.no, amount, reason: d.reason, status: 'valid', by: me().username, createdAt: U.nowISO() };
      st.creditNotes.push(c);
      DB.log('Koreksi', 'Nota koreksi tagihan', c.no, `${rec.no} · ${U.rp(amount)} · ${d.reason}`);
      return c;
    });
  }

  // ---------- Saldo awal piutang ----------
  function saveOpeningBalance(d, id) {
    if (!d.customerId) err('Pelanggan wajib dipilih');
    if (U.toInt(d.amount) <= 0) err('Nominal utang harus lebih dari 0');
    return DB.tx(st => {
      if (id) {
        const o = DB.get('openingBalances', id);
        if (Calc.paidOf('OB', id) > 0 && U.toInt(d.amount) !== o.amount) err('Saldo awal yang sudah dibayar tidak dapat diubah nominalnya');
        const before = { ...o }; Object.assign(o, d, { amount: U.toInt(d.amount) });
        DB.log('Ubah', 'Saldo awal piutang', o.no, custName(o.customerId), DB.diff(before, o, Object.keys(d)));
        return o;
      }
      const o = { id: U.uid(), no: DB.nextNo('SA', d.date, d), status: 'valid', createdAt: U.nowISO(), by: me().username, ...d, amount: U.toInt(d.amount) };
      st.openingBalances.push(o);
      DB.log('Tambah', 'Saldo awal piutang', o.no, `${custName(o.customerId)} · ${U.rp(o.amount)}`);
      return o;
    });
  }
  function cancelOpeningBalance(id, reason) {
    return DB.tx(() => {
      const o = DB.get('openingBalances', id);
      if (Calc.paidOf('OB', id) > 0) err('Saldo awal sudah menerima pembayaran. Koreksi pembayaran terlebih dahulu.');
      o.status = 'batal'; o.cancelReason = reason;
      DB.log('Batalkan', 'Saldo awal piutang', o.no, `Alasan: ${reason}`);
    });
  }

  // ---------- Kontrak ----------
  function saveContract(d, id) {
    if (!d.customerId) err('Pelanggan wajib dipilih');
    if (!d.title) err('Judul kontrak wajib diisi');
    if (d.end && d.start && d.end < d.start) err('Tanggal berakhir tidak boleh sebelum tanggal mulai');
    d.items = normalizeItems(d.items);
    d.value = d.items.length ? Calc.totals(d).total : U.toInt(d.value);
    return DB.tx(st => {
      if (id) {
        const c = DB.get('contracts', id); const before = { ...c }; Object.assign(c, d, { updatedAt: U.nowISO() });
        DB.log('Ubah', 'Kontrak', c.no, c.title, DB.diff(before, c, ['title', 'start', 'end', 'value', 'status', 'spkNo']));
        return c;
      }
      const c = { id: U.uid(), no: DB.nextNo('KTR', d.start || U.today(), d), status: 'Aktif', createdAt: U.nowISO(), ...d };
      st.contracts.push(c);
      DB.log('Tambah', 'Kontrak', c.no, `${custName(c.customerId)} · ${c.title}`);
      return c;
    });
  }

  // ---------- Penawaran ----------
  function saveQuotation(d, id) {
    const data = { ...d, items: normalizeItems(d.items) };
    validateDoc(data, 'Penawaran');
    data.total = Calc.totals(data).total;
    return DB.tx(st => {
      if (id) {
        const q = DB.get('quotations', id); const before = { ...q }; Object.assign(q, data, { updatedAt: U.nowISO() });
        DB.log('Ubah', 'Penawaran', q.no, custName(q.customerId), DB.diff(before, q, ['date', 'validUntil', 'total', 'status']));
        return q;
      }
      const q = { id: U.uid(), no: DB.nextNo('SPH', data.date, data), status: 'Draf', createdAt: U.nowISO(), createdBy: me().username, ...data };
      st.quotations.push(q);
      DB.log('Tambah', 'Penawaran', q.no, `${custName(q.customerId)} · ${U.rp(q.total)}`);
      return q;
    });
  }
  function quotationToInvoice(id) {
    const q = DB.get('quotations', id);
    if (q.invoiceId && DB.get('invoices', q.invoiceId)) err('Penawaran ini sudah dibuatkan faktur');
    const c = DB.get('customers', q.customerId);
    const date = U.today();
    const inv = saveInvoice({ customerId: q.customerId, date, dueDate: U.addDays(date, termDays(c)), items: q.items, disc: q.disc, discType: q.discType, taxId: q.taxId, taxRate: q.taxRate, extraFee: q.extraFee, extraLabel: q.extraLabel, notes: `Berdasarkan penawaran ${q.no}`, quotationId: q.id }, null, false);
    DB.tx(() => { const qq = DB.get('quotations', id); qq.invoiceId = inv.id; qq.status = 'Diterima'; });
    return inv;
  }

  // ---------- Penagihan berkala ----------
  const PERIOD_MONTHS = { Bulanan: 1, Triwulan: 3, Semester: 6, Tahunan: 12 };
  function recurringPeriods(rec, upTo = U.today()) {
    const m = PERIOD_MONTHS[rec.period] || 1, out = [];
    for (let k = 0; k < 600; k++) {
      const pStart = U.addMonths(rec.start, k * m);
      if (rec.end && pStart > rec.end) break;
      const [y, mm] = pStart.split('-').map(Number);
      const last = new Date(Date.UTC(y, mm, 0)).getUTCDate();
      const issueDate = `${pStart.slice(0, 8)}${String(Math.min(rec.issueDay || 1, last)).padStart(2, '0')}`;
      const pEnd = U.addDays(U.addMonths(rec.start, (k + 1) * m), -1);
      const key = pStart.slice(0, 7);
      const label = m === 1 ? `${U.BULAN[mm - 1]} ${y}` : `${U.d(pStart)} s.d. ${U.d(rec.end && pEnd > rec.end ? rec.end : pEnd)}`;
      out.push({ key, pStart, pEnd, issueDate, label, due: issueDate <= upTo });
      if (issueDate > upTo && out.filter(p => !p.due).length >= 3) break;
    }
    return out;
  }
  const periodInvoice = (rec, key) => DB.s.invoices.find(i => i.status !== 'batal' && i.periodKey === key && (i.recurringId === rec.id || (rec.contractId && i.contractId === rec.contractId)));
  function generateRecurring(rec, upTo = U.today()) {
    if (!rec.active) return [];
    const made = [];
    recurringPeriods(rec, upTo).filter(p => p.due && !periodInvoice(rec, p.key)).forEach(p => {
      const c = DB.get('contracts', rec.contractId);
      const tax = DB.s.settings.taxes.find(t => t.id === rec.taxId) || { rate: 0 };
      const inv = saveInvoice({
        customerId: rec.customerId, date: p.issueDate, dueDate: U.addDays(p.issueDate, rec.dueDays ?? 14), contractId: rec.contractId || '', contractNo: c ? (c.spkNo || c.no) : '',
        period: p.label, periodKey: p.key, recurringId: rec.id, items: rec.items, taxId: rec.taxId, taxRate: tax.rate, notes: `Tagihan berkala ${rec.name} — periode ${p.label}`,
      }, null, false);
      if (rec.autoIssue) {
        if (issueReasons(inv).length) { if (!pendingFor(inv.id)) requestApproval('terbit', inv.id, `Penagihan berkala otomatis ${rec.name}`); }
        else issueInvoice(inv.id);
      }
      made.push(DB.get('invoices', inv.id));
    });
    if (made.length) DB.tx(() => { const r = DB.get('recurring', rec.id); r.lastRun = U.nowISO(); DB.log('Proses', 'Penagihan berkala', rec.name, `${made.length} faktur dibuat`); });
    return made;
  }
  function runAllRecurring() {
    let n = 0;
    DB.s.recurring.filter(r => r.active).forEach(r => { try { n += generateRecurring(r).length; } catch (e) { console.warn(e); } });
    return n;
  }
  function saveRecurring(d, id) {
    if (!d.customerId) err('Pelanggan wajib dipilih');
    if (!d.name) err('Nama layanan wajib diisi');
    if (!d.start) err('Tanggal mulai wajib diisi');
    d.items = normalizeItems(d.items);
    if (!d.items.length) err('Isi minimal satu baris tarif');
    d.amount = Calc.totals({ ...d, taxRate: 0 }).total;
    return DB.tx(st => {
      if (id) { const r = DB.get('recurring', id); const before = { ...r }; Object.assign(r, d); DB.log('Ubah', 'Penagihan berkala', r.name, '', DB.diff(before, r, ['start', 'end', 'period', 'amount', 'issueDay', 'dueDays', 'active'])); return r; }
      const r = { id: U.uid(), active: true, createdAt: U.nowISO(), ...d };
      st.recurring.push(r);
      DB.log('Tambah', 'Penagihan berkala', r.name, custName(r.customerId));
      return r;
    });
  }
  function extendRecurring(id, months) {
    return DB.tx(() => {
      const r = DB.get('recurring', id);
      const base = r.end || U.today();
      r.end = U.addDays(U.addMonths(U.addDays(base, 1), months), -1);
      const c = r.contractId && DB.get('contracts', r.contractId);
      if (c) { c.end = r.end; c.status = 'Aktif'; }
      DB.log('Perpanjang', 'Penagihan berkala', r.name, `Berakhir baru ${U.d(r.end)}`);
    });
  }

  // ---------- Pengeluaran ----------
  function saveExpense(d, id) {
    if (!d.desc) err('Uraian wajib diisi');
    if (U.toInt(d.amount) <= 0) err('Nominal harus lebih dari 0');
    return DB.tx(st => {
      if (id) { const e = DB.get('expenses', id); const before = { ...e }; Object.assign(e, d, { amount: U.toInt(d.amount) }); DB.log('Ubah', 'Pengeluaran', e.no, e.desc, DB.diff(before, e, ['date', 'category', 'desc', 'amount'])); return e; }
      const e = { id: U.uid(), no: DB.nextNo('PGL', d.date, d), status: 'valid', by: me().username, createdAt: U.nowISO(), ...d, amount: U.toInt(d.amount) };
      st.expenses.push(e);
      DB.log('Tambah', 'Pengeluaran', e.no, `${e.desc} · ${U.rp(e.amount)}`);
      return e;
    });
  }
  function cancelExpense(id, reason) {
    return DB.tx(() => { const e = DB.get('expenses', id); e.status = 'batal'; e.cancelReason = reason; DB.log('Batalkan', 'Pengeluaran', e.no, `Alasan: ${reason}`); });
  }

  // ---------- Surat penagihan ----------
  function createDunning(d) {
    const recs = Calc.receivables(d.customerId).filter(r => r.outstanding > 0 && (!d.onlyOverdue || r.dueDate < U.today()));
    if (!recs.length) err('Pelanggan tidak memiliki tagihan terbuka');
    return DB.tx(st => {
      const sp = { id: U.uid(), no: DB.nextNo('SP', d.date, d), date: d.date, customerId: d.customerId, level: d.level, deadline: d.deadline, note: d.note || '',
        items: recs.map(r => ({ no: r.no, date: r.date, dueDate: r.dueDate, total: r.total, paid: r.paid + r.cn, outstanding: r.outstanding, late: Math.max(0, U.diffDays(d.date, r.dueDate)) })),
        total: U.sum(recs, 'outstanding'), by: me().username, createdAt: U.nowISO() };
      st.dunning.push(sp);
      DB.log('Tambah', 'Surat penagihan', sp.no, `${custName(d.customerId)} · ${d.level} · ${U.rp(sp.total)}`);
      return sp;
    });
  }

  // ---------- Persetujuan direktur ----------
  const AP_KIND = { terbit: 'Penerbitan faktur', batal_faktur: 'Pembatalan faktur', batal_bayar: 'Pembatalan pembayaran' };
  const apCfg = () => (DB.s.settings.approval || {});
  const isApprover = () => typeof Auth === 'undefined' || !Auth.user() || Auth.can('approve');
  function discPct(d) {
    const t = Calc.totals(d);
    return t.gross > 0 ? (t.discount / t.gross) * 100 : 0;
  }
  // Alasan faktur perlu disetujui (kosong = boleh langsung terbit)
  function issueReasons(inv, force) {
    const c = apCfg();
    if (!c.enabled || (!force && isApprover())) return [];
    const out = [];
    const total = Calc.totals(inv).total;
    if (U.toInt(c.invoiceLimit) > 0 && total >= U.toInt(c.invoiceLimit)) out.push(`nilai ${U.rp(total)} ≥ batas ${U.rp(c.invoiceLimit)}`);
    const dp = discPct(inv);
    if (U.num(c.discountPct) >= 0 && c.discountPct !== '' && c.discountPct !== null && dp > U.num(c.discountPct) + 1e-9) out.push(`diskon ${dp.toFixed(1).replace('.', ',')}% > batas ${U.num(c.discountPct)}%`);
    return out;
  }
  const cancelNeedsApproval = () => { const c = apCfg(); return !!(c.enabled && c.cancel && !isApprover()); };
  // Boleh mengajukan pembatalan? (persetujuan aktif & bukan direktur)
  function canRequestCancel(kind) {
    const c = apCfg();
    if (!c.enabled || isApprover()) return false;
    if (!c.cancel && Auth.can('trx.cancel')) return false; // langsung batalkan saja
    return Auth.can('trx.cancel') || Auth.can(kind === 'batal_faktur' ? 'invoice.issue' : 'payment.record');
  }
  const pendingFor = (refId) => DB.s.approvals.find(a => a.refId === refId && a.status === 'menunggu');
  function requestApproval(kind, refId, note) {
    if (!AP_KIND[kind]) err('Jenis persetujuan tidak dikenal');
    note = (note || '').trim();
    return DB.tx(st => {
      const coll = kind === 'batal_bayar' ? 'payments' : 'invoices';
      const ref = DB.get(coll, refId);
      if (!ref) err('Dokumen tidak ditemukan');
      if (pendingFor(refId)) err('Dokumen ini sudah menunggu persetujuan direktur');
      let reasons;
      if (kind === 'terbit') { if (ref.status !== 'draf') err('Hanya draf yang dapat diajukan untuk diterbitkan'); reasons = issueReasons(ref, true); if (!reasons.length) reasons = ['Diajukan untuk ditinjau']; }
      else {
        if (!note) err('Alasan pembatalan wajib diisi');
        if (kind === 'batal_faktur') cancelInvoiceCheck(ref);
        if (kind === 'batal_bayar' && ref.status === 'batal') err('Pembayaran sudah dibatalkan');
        reasons = [AP_KIND[kind]];
      }
      const a = { id: U.uid(), kind, refId, refNo: ref.no || ref.draftNo, customerId: ref.customerId, amount: kind === 'batal_bayar' ? ref.amount : Calc.totals(ref).total,
        reasons, note, status: 'menunggu', requestedBy: me().username, requestedName: me().name, requestedAt: U.nowISO() };
      st.approvals.push(a);
      DB.log('Ajukan', 'Persetujuan', a.refNo, `${AP_KIND[kind]} · ${reasons.join('; ')}${note ? ' · ' + note : ''}`);
      return a;
    });
  }
  function decideApproval(id, ok, note) {
    if (!isApprover()) err('Hanya pemegang hak persetujuan (direktur) yang dapat memutuskan');
    note = (note || '').trim();
    if (!ok && !note) err('Tuliskan alasan penolakan');
    return DB.tx(st => {
      const a = DB.get('approvals', id);
      if (!a || a.status !== 'menunggu') err('Permintaan ini sudah diproses');
      if (ok) {
        if (a.kind === 'terbit') issueInner(DB.get('invoices', a.refId));
        else if (a.kind === 'batal_faktur') cancelInvoiceInner(a.refId, `${a.note} (disetujui ${me().name})`);
        else cancelPaymentInner(st, a.refId, `${a.note} (disetujui ${me().name})`);
      }
      a.status = ok ? 'disetujui' : 'ditolak'; a.decidedBy = me().username; a.decidedName = me().name; a.decidedAt = U.nowISO(); a.decisionNote = note;
      if (ok && a.kind === 'terbit') a.refNo = DB.get('invoices', a.refId).no;
      DB.log(ok ? 'Setujui' : 'Tolak', 'Persetujuan', a.refNo, `${AP_KIND[a.kind]}${note ? ' · ' + note : ''}`);
      return a;
    });
  }
  function withdrawApproval(id) {
    return DB.tx(() => {
      const a = DB.get('approvals', id);
      if (!a || a.status !== 'menunggu') err('Permintaan ini sudah diproses');
      if (a.requestedBy !== me().username) err('Hanya pengaju yang dapat menarik permintaan');
      a.status = 'ditarik'; a.decidedAt = U.nowISO(); a.decidedBy = me().username;
      DB.log('Tarik', 'Persetujuan', a.refNo, AP_KIND[a.kind]);
    });
  }

  // ---------- Rekonsiliasi bank (mutasi rekening ↔ pembayaran tercatat) ----------
  const matchedIds = () => new Set(DB.s.bankStatements.filter(l => l.paymentId).map(l => l.paymentId));
  const lineOfPayment = (pid) => DB.s.bankStatements.find(l => l.paymentId === pid);
  function paymentCandidates(line, all = false) {
    const used = matchedIds();
    return DB.s.payments.filter(p => p.status !== 'batal' && !used.has(p.id) && (all || p.amount === line.amount) &&
      (!line.bankAccountId || !p.bankAccountId || p.bankAccountId === line.bankAccountId) && Math.abs(U.diffDays(line.date, p.date)) <= (all ? 45 : 10))
      .map(p => {
        const d = (line.desc || '').toUpperCase();
        const nos = DB.s.allocations.filter(a => a.paymentId === p.id).map(a => (DB.get(a.targetType === 'INV' ? 'invoices' : 'openingBalances', a.targetId) || {}).no).filter(Boolean);
        const words = custName(p.customerId).toUpperCase().replace(/^(PT|CV|UD|PD)\.?\s+/, '').split(/[^A-Z0-9]+/).filter(w => w.length >= 4);
        const hint = (p.ref && p.ref.length >= 4 && d.includes(p.ref.toUpperCase())) || nos.some(n => d.includes(n.toUpperCase())) || words.some(w => d.includes(w));
        return { p, hint, score: (p.amount === line.amount ? 100 : 0) + (hint ? 20 : 0) - Math.abs(U.diffDays(line.date, p.date)) };
      }).sort((a, b) => b.score - a.score);
  }
  function autoMatchInner(st) {
    let n = 0;
    st.bankStatements.filter(l => l.status === 'belum' && l.amount > 0).sort(U.by('date')).forEach(l => {
      const c = paymentCandidates(l);
      if (!c.length) return;
      if (c.length === 1 || c[0].score > c[1].score) {
        l.paymentId = c[0].p.id; l.status = 'cocok'; l.matchedBy = 'otomatis'; l.matchedAt = U.nowISO(); n++;
      }
    });
    return n;
  }
  function importStatement(bankAccountId, rows, fileName) {
    if (!bankAccountId) err('Pilih rekening bank');
    if (!rows.length) err('Tidak ada baris mutasi yang terbaca');
    return DB.tx(st => {
      const have = new Set(st.bankStatements.map(l => l.id)), seen = {};
      const batch = U.uid();
      let added = 0, skipped = 0;
      rows.forEach(r => {
        const amount = U.toInt(r.amount);
        if (!r.date || !amount) return;
        const base = `${bankAccountId}|${r.date}|${amount}|${(r.desc || '').trim().toUpperCase()}`;
        seen[base] = (seen[base] || 0) + 1;
        const id = 'bs' + Crypto.sha256(base + '|' + seen[base]).slice(0, 22);
        if (have.has(id)) { skipped++; return; }
        st.bankStatements.push({ id, batch, file: fileName || '', bankAccountId, date: r.date, desc: (r.desc || '').trim().slice(0, 300), amount,
          status: amount > 0 ? 'belum' : 'debit', paymentId: '', importedAt: U.nowISO(), importedBy: me().username });
        have.add(id); added++;
      });
      const matched = autoMatchInner(st);
      const acc = DB.get('bankAccounts', bankAccountId) || {};
      DB.log('Impor', 'Mutasi bank', `${acc.bank || ''} ${acc.number || ''}`.trim(), `${added} baris baru, ${skipped} sudah ada, ${matched} cocok otomatis${fileName ? ' · ' + fileName : ''}`);
      return { added, skipped, matched };
    });
  }
  const autoMatch = () => DB.tx(st => { const n = autoMatchInner(st); if (n) DB.log('Cocokkan', 'Mutasi bank', 'Otomatis', `${n} baris`); return n; });
  function matchLine(lineId, paymentId) {
    return DB.tx(() => {
      const l = DB.get('bankStatements', lineId), p = DB.get('payments', paymentId);
      if (!l || !p || p.status === 'batal') err('Data tidak ditemukan');
      if (lineOfPayment(paymentId)) err('Pembayaran ini sudah dicocokkan dengan baris mutasi lain');
      if (p.amount !== l.amount) err(`Nominal berbeda: mutasi ${U.rp(l.amount)}, pembayaran ${U.rp(p.amount)}`);
      Object.assign(l, { paymentId, status: 'cocok', matchedBy: me().username, matchedAt: U.nowISO() });
      DB.log('Cocokkan', 'Mutasi bank', p.no, `${U.d(l.date)} · ${U.rp(l.amount)}`);
    });
  }
  function setLineStatus(lineId, status, note) {
    return DB.tx(() => {
      const l = DB.get('bankStatements', lineId);
      if (!l) err('Baris tidak ditemukan');
      Object.assign(l, { status, paymentId: '', note: note || '', matchedBy: me().username, matchedAt: U.nowISO() });
      DB.log(status === 'abaikan' ? 'Abaikan' : 'Lepas', 'Mutasi bank', U.d(l.date), `${U.rp(l.amount)}${note ? ' · ' + note : ''}`);
    });
  }
  function deleteBatch(batch) {
    return DB.tx(st => {
      const n = st.bankStatements.filter(l => l.batch === batch).length;
      st.bankStatements = st.bankStatements.filter(l => l.batch !== batch);
      DB.log('Hapus', 'Mutasi bank', 'Satu kali impor', `${n} baris`);
      return n;
    });
  }

  return { saveCustomer, saveProduct, saveInvoice, issueInvoice, deleteDraft, cancelInvoice, duplicateInvoice, termDays, recordPayment, cancelPayment, applyCredit, refund, creditNote,
    saveOpeningBalance, cancelOpeningBalance, saveContract, saveQuotation, quotationToInvoice, PERIOD_MONTHS, recurringPeriods, periodInvoice, generateRecurring, runAllRecurring,
    saveRecurring, extendRecurring, saveExpense, cancelExpense, createDunning, custName,
    AP_KIND, issueReasons, cancelNeedsApproval, canRequestCancel, pendingFor, requestApproval, decideApproval, withdrawApproval, isApprover,
    paymentCandidates, lineOfPayment, importStatement, autoMatch, matchLine, setLineStatus, deleteBatch };
})();
