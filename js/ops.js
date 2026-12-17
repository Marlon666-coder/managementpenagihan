/* Operasional lanjutan: multi perusahaan & cabang, pemasok, pembelian, utang usaha, persediaan, jurnal manual.
   Prinsip sama dengan piutang: stok dan utang TIDAK disimpan sebagai angka bebas — dihitung dari transaksi sah. */
'use strict';
const Ops = (() => {
  const err = (m) => { throw new Error(m); };
  const me = () => (typeof Auth !== 'undefined' && Auth.user()) || { id: 'system', username: 'sistem', name: 'Sistem' };
  const MAIN = 'utama';
  const S = () => DB.s;

  // ================= MULTI PERUSAHAAN & CABANG =================
  const companies = () => [{ ...S().settings.company, id: MAIN, main: true }, ...S().companies.filter(c => c.status !== 'Nonaktif')];
  const allCompanies = () => [{ ...S().settings.company, id: MAIN, main: true }, ...S().companies];
  const coId = (doc) => (doc && doc.companyId) || MAIN;
  function companyOf(doc) {
    const main = S().settings.company;
    const c = doc && doc.companyId && doc.companyId !== MAIN ? S().companies.find(x => x.id === doc.companyId) : null;
    // perusahaan lain TIDAK mewarisi identitas perusahaan utama (NPWP, telepon, logo, dll.)
    const blank = { tagline: '', address: '', city: '', npwp: '', nib: '', phone: '', whatsapp: '', email: '', website: '', director: '', directorTitle: 'Direktur', logo: null, signature: null, stamp: null };
    const out = c ? { ...blank, ...Object.fromEntries(Object.entries(c).filter(([, v]) => v !== '' && v !== undefined)), main: false } : { ...main, main: true };
    const b = doc && doc.branchId ? S().branches.find(x => x.id === doc.branchId) : null;
    if (b) out.branch = b;
    return out;
  }
  const coName = (id) => (allCompanies().find(c => c.id === (id || MAIN)) || {}).name || '-';
  const brName = (id) => (S().branches.find(b => b.id === id) || {}).name || (id ? '-' : 'Pusat');
  const multi = () => S().companies.length > 0 || S().branches.length > 0;
  const branchesOf = (companyId) => S().branches.filter(b => b.status !== 'Nonaktif' && (b.companyId || MAIN) === (companyId || MAIN));
  function saveCompany(d, id) {
    if (!d.name) err('Nama perusahaan wajib diisi');
    if (!d.code || !/^[A-Z0-9-]{2,12}$/.test(d.code)) err('Kode perusahaan 2–12 huruf kapital/angka (dipakai di nomor dokumen)');
    return DB.tx(st => {
      if (d.code === st.settings.company.code || st.companies.some(c => c.code === d.code && c.id !== id)) err('Kode perusahaan sudah dipakai');
      if (id) { const c = st.companies.find(x => x.id === id); Object.assign(c, d); DB.log('Ubah', 'Perusahaan', c.code, c.name); return c; }
      const c = { id: U.uid(), status: 'Aktif', createdAt: U.nowISO(), ...d };
      st.companies.push(c); DB.log('Tambah', 'Perusahaan', c.code, c.name); return c;
    });
  }
  function saveBranch(d, id) {
    if (!d.name) err('Nama cabang wajib diisi');
    if (!d.code || !/^[A-Z0-9-]{2,10}$/.test(d.code)) err('Kode cabang 2–10 huruf kapital/angka');
    return DB.tx(st => {
      if (st.branches.some(b => b.code === d.code && b.id !== id)) err('Kode cabang sudah dipakai');
      if (id) { const b = st.branches.find(x => x.id === id); Object.assign(b, d); DB.log('Ubah', 'Cabang', b.code, b.name); return b; }
      const b = { id: U.uid(), status: 'Aktif', createdAt: U.nowISO(), ...d };
      st.branches.push(b); DB.log('Tambah', 'Cabang', b.code, b.name); return b;
    });
  }
  // Lingkup tampilan (pilihan di bilah atas): perusahaan & cabang yang sedang dilihat
  const SCOPE_KEY = 'metha_scope';
  const scope = () => { try { const v = JSON.parse(localStorage.getItem(SCOPE_KEY) || '{}'); return { c: v.c || '', b: v.b || '' }; } catch { return { c: '', b: '' }; } };
  const setScope = (c, b) => { try { localStorage.setItem(SCOPE_KEY, JSON.stringify({ c: c || '', b: b || '' })); } catch { /* */ } };
  const inScope = (doc, sc = scope()) => (!sc.c || coId(doc) === sc.c) && (!sc.b || (doc && doc.branchId) === sc.b);
  // Bawaan dokumen baru: cabang pengguna atau lingkup yang dipilih
  function defaults() {
    const sc = scope(), u = Auth.user() || {};
    const b = u.branchId ? S().branches.find(x => x.id === u.branchId) : (sc.b ? S().branches.find(x => x.id === sc.b) : null);
    return { companyId: b ? (b.companyId || '') : (sc.c && sc.c !== MAIN ? sc.c : ''), branchId: b ? b.id : '' };
  }

  // ================= PEMASOK =================
  const supName = (id) => (S().suppliers.find(x => x.id === id) || {}).name || '-';
  function saveSupplier(d, id) {
    if (!d.name) err('Nama pemasok wajib diisi');
    return DB.tx(st => {
      if (id) { const x = st.suppliers.find(v => v.id === id); const before = { ...x }; Object.assign(x, d, { updatedAt: U.nowISO() }); DB.log('Ubah', 'Pemasok', x.code, x.name, DB.diff(before, x, Object.keys(d))); return x; }
      const x = { id: U.uid(), code: DB.nextCode('SUP', 'supplier'), status: 'Aktif', createdAt: U.nowISO(), ...d };
      st.suppliers.push(x); DB.log('Tambah', 'Pemasok', x.code, x.name); return x;
    });
  }

  // ================= PERSEDIAAN =================
  const tracked = (p) => !!p && p.kind === 'barang' && p.trackStock !== false;
  const movesOf = (productId, branchId) => S().stockMoves.filter(m => m.productId === productId && (branchId === undefined || branchId === null || (m.branchId || '') === branchId));
  const stockOf = (productId, branchId) => U.sum(movesOf(productId, branchId), 'qty');
  // Harga pokok rata-rata (moving average sederhana): nilai masuk − nilai keluar dibagi sisa jumlah
  function avgCost(productId) {
    const ms = movesOf(productId);
    const qty = U.sum(ms, 'qty'), val = U.sum(ms, m => Math.round(m.qty * (m.cost || 0)));
    if (qty > 0 && val > 0) return Math.round(val / qty);
    const lastIn = ms.filter(m => m.qty > 0 && m.cost > 0).sort(U.by('date', -1))[0];
    return lastIn ? lastIn.cost : U.toInt((DB.get('products', productId) || {}).cost);
  }
  const stockValue = (productId, branchId) => Math.max(0, stockOf(productId, branchId)) * avgCost(productId);
  function pushMove(st, m) {
    st.stockMoves.push({ id: U.uid(), at: U.nowISO(), by: me().username, ...m, qty: U.num(m.qty), cost: U.toInt(m.cost) });
  }
  const stockCfg = () => S().settings.inventory || {};
  // Faktur terbit → barang keluar dari gudang (dengan harga pokok saat itu)
  function onInvoiceIssued(inv) {
    const need = {};
    (inv.items || []).forEach(it => { const p = DB.get('products', it.productId); if (tracked(p) && U.num(it.qty) > 0) need[p.id] = (need[p.id] || 0) + U.num(it.qty); });
    Object.entries(need).forEach(([pid, q]) => {
      const p = DB.get('products', pid), have = stockOf(pid, inv.branchId || '');
      if (stockCfg().blockNegative && have < q) err(`Stok ${p.name} tidak cukup (tersedia ${U.fmtN(have)} ${p.unit || ''}, dibutuhkan ${U.fmtN(q)})`);
      pushMove(S(), { date: inv.date, productId: pid, qty: -q, cost: avgCost(pid), type: 'jual', refType: 'INV', refId: inv.id, refNo: inv.no, branchId: inv.branchId || '', companyId: inv.companyId || '' });
    });
  }
  function onInvoiceCancelled(inv) {
    S().stockMoves.filter(m => m.refType === 'INV' && m.refId === inv.id && m.type === 'jual').forEach(m =>
      pushMove(S(), { date: U.today(), productId: m.productId, qty: -m.qty, cost: m.cost, type: 'batal_jual', refType: 'INV', refId: inv.id, refNo: inv.no, branchId: m.branchId, companyId: m.companyId, note: 'Faktur dibatalkan' }));
  }
  // Stok opname / saldo awal stok
  function saveAdjustment(d) {
    const lines = (d.lines || []).filter(l => l.productId && l.countQty !== '' && l.countQty !== null && l.countQty !== undefined);
    if (!d.date) err('Tanggal wajib diisi');
    if (!lines.length) err('Isi minimal satu barang');
    return DB.tx(st => {
      const adj = { id: U.uid(), no: DB.nextNo('OPN', d.date, d), date: d.date, kind: d.kind || 'opname', branchId: d.branchId || '', companyId: d.companyId || '', note: d.note || '', status: 'valid', by: me().username, createdAt: U.nowISO(), lines: [] };
      lines.forEach(l => {
        const p = DB.get('products', l.productId);
        if (!tracked(p)) err(`${p ? p.name : 'Barang'} bukan barang berstok`);
        const sys = stockOf(p.id, adj.branchId), count = U.num(l.countQty);
        if (count < 0) err('Jumlah fisik tidak boleh negatif');
        const diff = Math.round((count - sys) * 1000) / 1000;
        const cost = U.toInt(l.cost) > 0 ? U.toInt(l.cost) : avgCost(p.id);
        adj.lines.push({ productId: p.id, systemQty: sys, countQty: count, diff, cost });
        if (diff) pushMove(st, { date: adj.date, productId: p.id, qty: diff, cost, type: adj.kind === 'awal' ? 'awal' : 'opname', refType: 'OPN', refId: adj.id, refNo: adj.no, branchId: adj.branchId, companyId: adj.companyId, note: adj.note });
      });
      if (!adj.lines.some(l => l.diff)) err('Tidak ada selisih stok — tidak ada yang perlu disesuaikan');
      st.stockAdjustments.push(adj);
      DB.log('Tambah', adj.kind === 'awal' ? 'Saldo awal stok' : 'Stok opname', adj.no, `${adj.lines.filter(l => l.diff).length} barang${adj.note ? ' · ' + adj.note : ''}`);
      return adj;
    });
  }
  const lowStock = () => S().products.filter(p => tracked(p) && p.status !== 'Nonaktif' && U.num(p.minStock) > 0 && stockOf(p.id) <= U.num(p.minStock));

  // ================= PEMBELIAN & UTANG USAHA =================
  const normItems = (items) => (items || []).filter(it => it.desc || it.productId).map(it => ({ productId: it.productId || '', desc: (it.desc || '').trim(), qty: U.num(it.qty), unit: it.unit || '', price: U.toInt(it.price), discType: it.discType === '%' ? '%' : 'Rp', disc: U.num(it.disc) }));
  function savePurchase(d, id, receive = false) {
    const data = { ...d, items: normItems(d.items) };
    if (!data.supplierId) err('Pemasok wajib dipilih');
    if (!data.date) err('Tanggal pembelian wajib diisi');
    if (!data.items.length) err('Isi minimal satu baris barang/jasa');
    if (data.items.some(it => it.qty <= 0)) err('Jumlah tiap baris harus lebih dari 0');
    if (data.dueDate && data.dueDate < data.date) err('Jatuh tempo tidak boleh sebelum tanggal pembelian');
    const t = Calc.totals(data);
    if (t.total <= 0) err('Total pembelian harus lebih dari 0');
    data.subtotal = t.subtotal; data.discountTotal = t.discount; data.taxAmount = t.tax; data.total = t.total;
    return DB.tx(st => {
      let pu;
      if (id) {
        pu = st.purchases.find(x => x.id === id);
        if (!pu || pu.status !== 'draf') err('Pembelian yang sudah diterima tidak dapat diubah. Gunakan pembatalan.');
        Object.assign(pu, data, { updatedAt: U.nowISO() });
        DB.log('Ubah', 'Pembelian (draf)', pu.draftNo, supName(pu.supplierId));
      } else {
        pu = { id: U.uid(), status: 'draf', draftNo: 'PO-' + Date.now().toString(36).toUpperCase().slice(-6), createdAt: U.nowISO(), createdBy: me().username, ...data };
        st.purchases.push(pu);
        DB.log('Tambah', 'Pembelian (draf)', pu.draftNo, `${supName(pu.supplierId)} · ${U.rp(pu.total)}`);
      }
      if (receive) receiveInner(st, pu);
      return pu;
    });
  }
  function receiveInner(st, pu) {
    if (pu.status !== 'draf') err('Hanya draf yang dapat diterima');
    pu.no = DB.nextNo('BLI', pu.date, pu);
    pu.status = 'diterima'; pu.receivedAt = U.nowISO(); pu.receivedBy = me().username;
    if (!pu.dueDate) pu.dueDate = pu.date;
    // harga pokok per unit = nilai bersih baris setelah potongan baris & potongan faktur (tanpa PPN, PPN masukan dicatat terpisah)
    const t = Calc.totals(pu), ratio = t.subtotal > 0 ? t.dpp / t.subtotal : 1;
    pu.items.forEach((it, i) => {
      const p = DB.get('products', it.productId);
      if (!tracked(p)) return;
      pushMove(st, { date: pu.date, productId: p.id, qty: it.qty, cost: Math.round(t.lines[i].net * ratio / it.qty), type: 'beli', refType: 'BLI', refId: pu.id, refNo: pu.no, branchId: pu.branchId || '', companyId: pu.companyId || '' });
    });
    DB.log('Terima', 'Pembelian', pu.no, `${supName(pu.supplierId)} · ${U.rp(pu.total)}`);
  }
  const receivePurchase = (id) => DB.tx(st => { const pu = st.purchases.find(x => x.id === id); receiveInner(st, pu); return pu; });
  function deletePurchaseDraft(id) {
    return DB.tx(st => {
      const pu = st.purchases.find(x => x.id === id);
      if (!pu || pu.status !== 'draf') err('Hanya draf yang dapat dihapus');
      st.purchases = st.purchases.filter(x => x.id !== id);
      DB.log('Hapus', 'Pembelian (draf)', pu.draftNo, supName(pu.supplierId));
    });
  }
  const purchasePaid = (id) => U.sum(S().supplierPayments.filter(p => p.status !== 'batal').flatMap(p => p.allocations.filter(a => a.purchaseId === id)), 'amount');
  function payable(pu) { const paid = purchasePaid(pu.id); return { pu, total: pu.total, paid, outstanding: Math.max(0, pu.total - paid) }; }
  const payables = (supplierId) => S().purchases.filter(pu => pu.status === 'diterima' && (!supplierId || pu.supplierId === supplierId)).map(payable).sort((a, b) => (a.pu.dueDate || '').localeCompare(b.pu.dueDate || ''));
  function purchaseStatus(pu) {
    if (pu.status === 'draf') return ['Draf', 'b-draf'];
    if (pu.status === 'batal') return ['Dibatalkan', 'b-batal'];
    const r = payable(pu);
    if (r.outstanding <= 0) return ['Lunas', 'b-lunas'];
    if ((pu.dueDate || pu.date) < U.today()) return ['Lewat jatuh tempo', 'b-lewat'];
    return r.paid > 0 ? ['Dibayar sebagian', 'b-sebagian'] : ['Belum dibayar', 'b-belum'];
  }
  function cancelPurchase(id, reason) {
    if (!reason) err('Alasan pembatalan wajib diisi');
    return DB.tx(st => {
      const pu = st.purchases.find(x => x.id === id);
      if (!pu || pu.status !== 'diterima') err('Hanya pembelian yang sudah diterima yang dapat dibatalkan');
      if (purchasePaid(id) > 0) err('Pembelian sudah dibayar. Batalkan pembayaran pemasok terlebih dahulu.');
      st.stockMoves.filter(m => m.refType === 'BLI' && m.refId === id && m.type === 'beli').forEach(m =>
        pushMove(st, { date: U.today(), productId: m.productId, qty: -m.qty, cost: m.cost, type: 'batal_beli', refType: 'BLI', refId: id, refNo: pu.no, branchId: m.branchId, companyId: m.companyId, note: 'Pembelian dibatalkan' }));
      Object.assign(pu, { status: 'batal', cancelReason: reason, cancelledAt: U.nowISO(), cancelledBy: me().username });
      DB.log('Batalkan', 'Pembelian', pu.no, `Alasan: ${reason}`);
    });
  }
  function paySupplier(d) {
    const amount = U.toInt(d.amount);
    if (!d.supplierId) err('Pemasok wajib dipilih');
    if (!d.date) err('Tanggal wajib diisi');
    if (amount <= 0) err('Nominal pembayaran harus lebih dari 0');
    const allocs = (d.allocations || []).map(a => ({ purchaseId: a.purchaseId, amount: U.toInt(a.amount) })).filter(a => a.amount > 0);
    if (U.sum(allocs, 'amount') !== amount) err('Nominal harus habis dialokasikan ke pembelian (utang) yang dibayar');
    return DB.tx(st => {
      let co = null;
      allocs.forEach(a => {
        const pu = st.purchases.find(x => x.id === a.purchaseId);
        if (!pu || pu.status !== 'diterima' || pu.supplierId !== d.supplierId) err('Pembelian yang dibayar tidak valid');
        const r = payable(pu); if (a.amount > r.outstanding) err(`Pembayaran ke ${pu.no} melebihi sisa utang (${U.rp(r.outstanding)})`);
        if (co !== null && co !== coId(pu)) err('Satu pembayaran hanya untuk utang dari satu perusahaan'); co = coId(pu);
      });
      const p = { id: U.uid(), no: DB.nextNo('BYS', d.date, { companyId: co === MAIN ? '' : co, branchId: d.branchId }), date: d.date, supplierId: d.supplierId, amount, method: d.method || 'Transfer', bankAccountId: d.bankAccountId || '',
        ref: d.ref || '', note: d.note || '', proof: d.proof || null, allocations: allocs, status: 'valid', by: me().username, createdAt: U.nowISO(), companyId: co && co !== MAIN ? co : '', branchId: d.branchId || '' };
      st.supplierPayments.push(p);
      DB.log('Tambah', 'Pembayaran pemasok', p.no, `${supName(p.supplierId)} · ${U.rp(amount)}`);
      return p;
    });
  }
  function cancelSupplierPayment(id, reason) {
    if (!reason) err('Alasan pembatalan wajib diisi');
    return DB.tx(st => {
      const p = st.supplierPayments.find(x => x.id === id);
      if (!p || p.status === 'batal') err('Pembayaran sudah dibatalkan');
      Object.assign(p, { status: 'batal', cancelReason: reason, cancelledAt: U.nowISO(), cancelledBy: me().username });
      DB.log('Koreksi', 'Pembayaran pemasok', p.no, `Dibatalkan. Alasan: ${reason}`);
    });
  }

  // ================= JURNAL UMUM MANUAL =================
  function saveJournal(d) {
    const lines = (d.lines || []).map(l => ({ acc: l.acc, memo: (l.memo || '').trim(), debit: U.toInt(l.debit), credit: U.toInt(l.credit) })).filter(l => l.acc && (l.debit || l.credit));
    if (!d.date) err('Tanggal wajib diisi');
    if (!d.desc) err('Keterangan jurnal wajib diisi');
    if (lines.length < 2) err('Jurnal minimal dua baris akun');
    if (lines.some(l => l.debit && l.credit)) err('Satu baris hanya boleh diisi debit atau kredit');
    if (lines.some(l => l.debit < 0 || l.credit < 0)) err('Nominal tidak boleh negatif');
    const dr = U.sum(lines, 'debit'), cr = U.sum(lines, 'credit');
    if (dr !== cr) err(`Jurnal tidak seimbang: debit ${U.rp(dr)}, kredit ${U.rp(cr)}`);
    if (typeof Ledger !== 'undefined') lines.forEach(l => { if (!Ledger.accExists(l.acc)) err(`Akun ${l.acc} tidak dikenal`); });
    return DB.tx(st => {
      const j = { id: U.uid(), no: DB.nextNo('JRN', d.date, d), date: d.date, desc: d.desc.trim(), lines, total: dr, status: 'valid', companyId: d.companyId || '', branchId: d.branchId || '', by: me().username, createdAt: U.nowISO() };
      st.journals.push(j);
      DB.log('Tambah', 'Jurnal umum', j.no, `${j.desc} · ${U.rp(dr)}`);
      return j;
    });
  }
  function cancelJournal(id, reason) {
    if (!reason) err('Alasan pembatalan wajib diisi');
    return DB.tx(st => {
      const j = st.journals.find(x => x.id === id);
      if (!j || j.status === 'batal') err('Jurnal sudah dibatalkan');
      Object.assign(j, { status: 'batal', cancelReason: reason, cancelledAt: U.nowISO(), cancelledBy: me().username });
      DB.log('Batalkan', 'Jurnal umum', j.no, `Alasan: ${reason}`);
    });
  }
  function saveAccount(d, id) {
    if (!d.name) err('Nama akun wajib diisi');
    if (!/^[1-6]-\d{4}$/.test(d.code || '')) err('Kode akun berformat X-XXXX, diawali 1 (aset), 2 (kewajiban), 3 (ekuitas), 4 (pendapatan), 5 (HPP) atau 6 (beban)');
    return DB.tx(st => {
      if ((typeof Ledger !== 'undefined' && Ledger.BASE.some(a => a.code === d.code)) || st.accounts.some(a => a.code === d.code && a.id !== id)) err('Kode akun sudah dipakai');
      if (id) { const a = st.accounts.find(x => x.id === id); Object.assign(a, { name: d.name, contra: !!d.contra }); DB.log('Ubah', 'Akun', a.code, a.name); return a; }
      const a = { id: U.uid(), code: d.code, name: d.name, contra: !!d.contra, createdAt: U.nowISO() };
      st.accounts.push(a); DB.log('Tambah', 'Akun', a.code, a.name); return a;
    });
  }

  return { MAIN, companies, allCompanies, companyOf, coId, coName, brName, multi, branchesOf, saveCompany, saveBranch, scope, setScope, inScope, defaults,
    supName, saveSupplier, tracked, stockOf, avgCost, stockValue, movesOf, onInvoiceIssued, onInvoiceCancelled, saveAdjustment, lowStock,
    savePurchase, receivePurchase, deletePurchaseDraft, purchasePaid, payable, payables, purchaseStatus, cancelPurchase, paySupplier, cancelSupplierPayment,
    saveJournal, cancelJournal, saveAccount };
})();
