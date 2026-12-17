/* Akuntansi: jurnal dibentuk OTOMATIS dari transaksi sah (faktur, pembayaran, pembelian, stok, pengeluaran, dll.)
   ditambah jurnal umum manual. Tidak ada saldo akun yang disimpan — semua dihitung ulang dari sumbernya. */
'use strict';
const Ledger = (() => {
  const BASE = [
    ['1-1000', 'Kas tunai'], ['1-1200', 'Piutang usaha'], ['1-1300', 'Persediaan barang'], ['1-1400', 'PPN masukan'],
    ['1-2000', 'Peralatan, kendaraan & aset tetap'], ['1-2100', 'Akumulasi penyusutan', true],
    ['2-1000', 'Utang usaha (pemasok)'], ['2-1100', 'PPN keluaran'], ['2-1200', 'Uang muka & saldo kredit pelanggan'], ['2-2000', 'Utang bank & utang lainnya'],
    ['3-1000', 'Modal disetor'], ['3-1100', 'Ekuitas saldo awal'], ['3-2000', 'Laba ditahan'], ['3-3000', 'Prive / pengambilan pemilik', true],
    ['4-1000', 'Penjualan barang'], ['4-1100', 'Pendapatan jasa'], ['4-1200', 'Pendapatan biaya tambahan faktur'], ['4-1900', 'Potongan & koreksi penjualan', true], ['4-2000', 'Pendapatan lain-lain'],
    ['5-1000', 'Harga pokok penjualan'], ['5-1100', 'Selisih persediaan (stok opname)'], ['5-1200', 'Pembelian non-persediaan'],
    ['6-9000', 'Beban penyusutan'], ['6-9900', 'Beban lain-lain'],
  ].map(([code, name, contra]) => ({ key: code, code, name, contra: !!contra }));
  const TYPES = { 1: 'Aset', 2: 'Kewajiban', 3: 'Ekuitas', 4: 'Pendapatan', 5: 'Harga pokok', 6: 'Beban' };
  const pad = (n, w) => String(n).padStart(w, '0');
  const wd = (iso) => iso ? new Intl.DateTimeFormat('en-CA', { timeZone: U.TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)) : '';

  // Daftar akun: bawaan + rekening bank (otomatis) + kategori pengeluaran (otomatis) + akun tambahan pengguna
  function accounts() {
    const s = DB.s, out = [...BASE];
    s.bankAccounts.forEach((b, i) => out.push({ key: 'bank:' + b.id, code: `1-11${pad(i + 1, 2)}`, name: b.cash ? (b.bank || 'Kas') : `Bank ${b.bank} ${b.number}`, dynamic: true }));
    const cats = [...new Set([...(s.expenseCategories || (typeof Seed !== 'undefined' ? Seed.EXPENSE_CATS : [])), ...s.expenses.map(x => x.category)])].filter(Boolean);
    cats.forEach((c, i) => out.push({ key: 'exp:' + c, code: `6-1${pad(i + 1, 3)}`, name: 'Beban ' + c.toLowerCase(), dynamic: true }));
    s.accounts.forEach(a => out.push({ key: a.code, code: a.code, name: a.name, contra: !!a.contra, custom: true, id: a.id }));
    return out.map(a => { const t = +a.code[0]; return { ...a, type: TYPES[t], group: t, normal: ([1, 5, 6].includes(t) ? 'D' : 'K') === 'D' ? (a.contra ? 'K' : 'D') : (a.contra ? 'D' : 'K') }; })
      .sort((a, b) => a.code.localeCompare(b.code));
  }
  let accCache = null, accStamp = '';
  function accMap() {
    const stamp = DB.s.bankAccounts.length + '|' + DB.s.accounts.length + '|' + (DB.s.expenseCategories || []).length + '|' + DB.s.expenses.length;
    if (!accCache || stamp !== accStamp) { accCache = Object.fromEntries(accounts().map(a => [a.key, a])); accStamp = stamp; }
    return accCache;
  }
  const acc = (key) => accMap()[key] || { key, code: key, name: key, type: '?', group: +String(key)[0] || 9, normal: 'D' };
  const accExists = (key) => !!accMap()[key];
  const cashAcc = (bankAccountId) => bankAccountId && DB.get('bankAccounts', bankAccountId) ? 'bank:' + bankAccountId : '1-1000';
  const expAcc = (cat) => cat ? 'exp:' + cat : '6-9900';

  // ---------- Pembentukan jurnal ----------
  function build() {
    const s = DB.s, E = [];
    const add = (date, no, desc, src, doc, lines) => {
      lines = lines.filter(l => Math.round(l.d || 0) !== 0 || Math.round(l.k || 0) !== 0).map(l => ({ acc: l.acc, d: Math.round(l.d || 0), k: Math.round(l.k || 0) }))
        .map(l => (l.d < 0 || l.k < 0) ? { acc: l.acc, d: Math.max(0, -l.k) + Math.max(0, l.d), k: Math.max(0, -l.d) + Math.max(0, l.k) } : l);
      if (lines.length) E.push({ date, no, desc, src, ref: doc && doc.id, companyId: (doc && doc.companyId) || '', branchId: (doc && doc.branchId) || '', lines });
    };
    const rev = (lines) => lines.map(l => ({ acc: l.acc, d: l.k, k: l.d }));
    const cust = (id) => Svc.custName(id);

    // Faktur penjualan
    s.invoices.forEach(i => {
      if (!i.no || (i.status !== 'terbit' && i.status !== 'batal')) return;
      const t = Calc.totals(i), rv = { '4-1000': 0, '4-1100': 0 };
      i.items.forEach((it, idx) => { const p = DB.get('products', it.productId); const kind = (p && p.kind) || (it.unit === 'bulan' || it.unit === 'jasa' ? 'jasa' : 'barang'); rv[kind === 'jasa' ? '4-1100' : '4-1000'] += t.lines[idx].net; });
      const total = i.total ?? t.total;
      const L = [{ acc: '1-1200', d: total }, { acc: '4-1000', k: rv['4-1000'] }, { acc: '4-1100', k: rv['4-1100'] }, { acc: '4-1900', d: Math.min(t.gdisc, t.subtotal) }, { acc: '4-1200', k: t.extra }, { acc: '2-1100', k: t.tax }];
      const diff = total + Math.min(t.gdisc, t.subtotal) - (t.subtotal + t.extra + t.tax); if (diff) L.push({ acc: '4-1100', k: diff });
      add(i.date, i.no, `Faktur ${i.no} — ${cust(i.customerId)}`, 'Faktur', i, L);
      if (i.status === 'batal') add(wd(i.cancelledAt) || i.date, i.no, `Pembatalan faktur ${i.no}`, 'Faktur', i, rev(L));
    });
    // Harga pokok & mutasi stok non-pembelian
    const byRef = {};
    s.stockMoves.forEach(m => {
      if (m.type === 'beli' || m.type === 'batal_beli') return;
      const k = `${m.type}|${m.refId}|${m.date}`;
      (byRef[k] = byRef[k] || { m, v: 0 }).v += Math.round(m.qty * (m.cost || 0));
    });
    Object.values(byRef).forEach(({ m, v }) => {
      if (m.type === 'jual' || m.type === 'batal_jual') add(m.date, m.refNo, `Harga pokok ${m.type === 'jual' ? '' : '(batal) '}faktur ${m.refNo}`, 'Persediaan', m, [{ acc: '5-1000', d: -v }, { acc: '1-1300', k: -v }]);
      else if (m.type === 'awal') add(m.date, m.refNo, `Saldo awal persediaan ${m.refNo}`, 'Persediaan', m, [{ acc: '1-1300', d: v }, { acc: '3-1100', k: v }]);
      else add(m.date, m.refNo, `Stok opname ${m.refNo}`, 'Persediaan', m, [{ acc: '1-1300', d: v }, { acc: '5-1100', k: v }]);
    });
    // Saldo awal piutang
    s.openingBalances.forEach(o => { if (o.status !== 'batal') add(o.date, o.no, `Saldo awal piutang ${o.no} — ${cust(o.customerId)}`, 'Saldo awal', o, [{ acc: '1-1200', d: o.amount }, { acc: '3-1100', k: o.amount }]); });
    // Pembayaran pelanggan + alokasi
    const allocBy = {}; s.allocations.forEach(a => (allocBy[a.paymentId] = allocBy[a.paymentId] || []).push(a));
    s.payments.forEach(p => {
      const al = allocBy[p.id] || [], same = U.sum(al.filter(a => (a.date || p.date) === p.date), 'amount');
      const L = [{ acc: cashAcc(p.bankAccountId), d: p.amount }, { acc: '1-1200', k: same }, { acc: '2-1200', k: p.amount - same }];
      add(p.date, p.no, `Pembayaran ${p.no} — ${cust(p.customerId)}`, 'Pembayaran', p, L);
      const later = {}; al.filter(a => (a.date || p.date) !== p.date).forEach(a => later[a.date] = (later[a.date] || 0) + a.amount);
      Object.entries(later).forEach(([d, v]) => add(d, p.no, `Pemakaian saldo kredit ${p.no} — ${cust(p.customerId)}`, 'Pembayaran', p, [{ acc: '2-1200', d: v }, { acc: '1-1200', k: v }]));
      if (p.status === 'batal') add(wd(p.cancelledAt) || p.date, p.no, `Koreksi (batal) pembayaran ${p.no}`, 'Pembayaran', p, [{ acc: cashAcc(p.bankAccountId), k: p.amount }, { acc: '1-1200', d: U.sum(al, 'amount') }, { acc: '2-1200', d: p.amount - U.sum(al, 'amount') }]);
    });
    s.creditNotes.forEach(c => { if (c.status !== 'batal') add(c.date, c.no, `Nota koreksi ${c.no} → ${c.targetNo}`, 'Koreksi', c, [{ acc: '4-1900', d: c.amount }, { acc: '1-1200', k: c.amount }]); });
    s.refunds.forEach(r => { if (r.status !== 'batal') add(r.date, r.no, `Pengembalian dana ${r.no} — ${cust(r.customerId)}`, 'Pengembalian', r, [{ acc: '2-1200', d: r.amount }, { acc: cashAcc(r.bankAccountId), k: r.amount }]); });
    // Pengeluaran operasional
    s.expenses.forEach(x => {
      const L = [{ acc: expAcc(x.category), d: x.amount }, { acc: cashAcc(x.bankAccountId), k: x.amount }];
      add(x.date, x.no, `${x.category}: ${x.desc}`, 'Pengeluaran', x, L);
      if (x.status === 'batal') add(wd(x.cancelledAt) || x.date, x.no, `Pembatalan pengeluaran ${x.no}`, 'Pengeluaran', x, rev(L));
    });
    // Pembelian & utang usaha
    s.purchases.forEach(pu => {
      if (!pu.no) return;
      const t = Calc.totals(pu);
      const inv = U.sum(s.stockMoves.filter(m => m.refType === 'BLI' && m.refId === pu.id && m.type === 'beli'), m => Math.round(m.qty * m.cost));
      const L = [{ acc: '1-1300', d: inv }, { acc: '5-1200', d: t.dpp + t.extra - inv }, { acc: '1-1400', d: t.tax }, { acc: '2-1000', k: pu.total }];
      add(pu.date, pu.no, `Pembelian ${pu.no} — ${Ops.supName(pu.supplierId)}`, 'Pembelian', pu, L);
      if (pu.status === 'batal') add(wd(pu.cancelledAt) || pu.date, pu.no, `Pembatalan pembelian ${pu.no}`, 'Pembelian', pu, rev(L));
    });
    s.supplierPayments.forEach(p => {
      const L = [{ acc: '2-1000', d: p.amount }, { acc: cashAcc(p.bankAccountId), k: p.amount }];
      add(p.date, p.no, `Bayar pemasok ${p.no} — ${Ops.supName(p.supplierId)}`, 'Bayar pemasok', p, L);
      if (p.status === 'batal') add(wd(p.cancelledAt) || p.date, p.no, `Koreksi pembayaran pemasok ${p.no}`, 'Bayar pemasok', p, rev(L));
    });
    // Jurnal umum manual
    s.journals.forEach(j => { if (j.status !== 'batal') add(j.date, j.no, j.desc, 'Jurnal umum', j, j.lines.map(l => ({ acc: l.acc, d: l.debit, k: l.credit }))); });
    return E.sort((a, b) => a.date.localeCompare(b.date) || a.no.localeCompare(b.no));
  }
  function entries(f = {}) {
    const sc = { c: f.companyId || '', b: f.branchId || '' };
    return build().filter(e => (!f.from || e.date >= f.from) && (!f.to || e.date <= f.to) && Ops.inScope(e, sc));
  }
  // Saldo per akun (positif = sesuai saldo normal)
  function balances(f) {
    const m = {};
    entries(f).forEach(e => e.lines.forEach(l => { const x = m[l.acc] || (m[l.acc] = { d: 0, k: 0 }); x.d += l.d; x.k += l.k; }));
    return Object.entries(m).map(([key, x]) => { const a = acc(key); return { ...a, d: x.d, k: x.k, bal: a.normal === 'D' ? x.d - x.k : x.k - x.d }; }).sort((a, b) => a.code.localeCompare(b.code));
  }
  const signed = (a) => (a.normal === 'D' ? 1 : -1) * a.bal; // debit positif
  function trial(f) {
    const rows = balances(f).filter(a => a.d || a.k).map(a => { const v = signed(a); return { code: a.code, name: a.name, type: a.type, d: v > 0 ? v : 0, k: v < 0 ? -v : 0 }; });
    return { rows, d: U.sum(rows, 'd'), k: U.sum(rows, 'k') };
  }
  // Laba rugi periode: pendapatan (4) − harga pokok (5) − beban (6)
  function profitLoss(f) {
    const b = balances(f), g = (n) => b.filter(a => a.group === n && (a.d || a.k));
    const net = (list) => U.sum(list, a => a.normal === 'K' ? a.bal : -a.bal); // nilai sebagai pengurang/penambah pendapatan
    const rev = g(4), cogs = g(5), opex = g(6);
    const R = net(rev), C = -net(cogs), O = -net(opex);
    return { rev, cogs, opex, R, C, O, gross: R - C, net: R - C - O };
  }
  // Neraca per tanggal: aset = kewajiban + ekuitas (+ laba berjalan)
  function balanceSheet(asOf, sc = {}) {
    const y0 = asOf.slice(0, 4) + '-01-01';
    const all = balances({ to: asOf, ...sc });
    const cur = profitLoss({ from: y0, to: asOf, ...sc }).net;
    const prev = profitLoss({ to: U.addDays(y0, -1), ...sc }).net;
    const nz = (list) => list.filter(a => a.bal);
    const A = nz(all.filter(a => a.group === 1)), L = nz(all.filter(a => a.group === 2)), Q = nz(all.filter(a => a.group === 3));
    const tA = U.sum(A, a => a.contra ? -a.bal : a.bal), tL = U.sum(L, a => a.contra ? -a.bal : a.bal), tQ = U.sum(Q, a => a.contra ? -a.bal : a.bal) + cur + prev;
    return { A, L, Q, cur, prev, tA, tL, tQ, ok: tA === tL + tQ };
  }
  function ledger(key, f) {
    const a = acc(key), sgn = (l) => a.normal === 'D' ? l.d - l.k : l.k - l.d;
    let open = 0;
    if (f.from) entries({ ...f, from: '', to: U.addDays(f.from, -1) }).forEach(e => e.lines.filter(l => l.acc === key).forEach(l => { open += sgn(l); }));
    let run = open; const rows = [];
    entries(f).forEach(e => e.lines.filter(l => l.acc === key).forEach(l => { run += sgn(l); rows.push({ date: e.date, no: e.no, desc: e.desc, src: e.src, d: l.d, k: l.k, bal: run }); }));
    return { acc: a, open, rows, close: run };
  }
  return { BASE, TYPES, accounts, acc, accExists, cashAcc, entries, balances, trial, profitLoss, balanceSheet, ledger };
})();
