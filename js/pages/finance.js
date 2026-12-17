/* Pengeluaran operasional & mesin laporan (20 laporan, ekspor PDF & Excel) */
'use strict';
const Reports = (() => {
  const T = () => U.today();
  const inR = (d, f) => (!f.from || d >= f.from) && (!f.to || d <= f.to);
  const cat = (id) => (DB.s.categories.find(c => c.id === id) || {}).name || '-';
  const invCats = (i) => new Set(i.items.map(it => (DB.get('products', it.productId) || {}).categoryId).filter(Boolean));
  const issued = (f) => DB.s.invoices.filter(i => i.status === 'terbit' && inR(i.date, f) && Ops.inScope(i, f.sc) && (!f.customerId || i.customerId === f.customerId) && (!f.categoryId || invCats(i).has(f.categoryId)) && (!f.status || Calc.invoiceStatus(i) === f.status));
  const pays = (f) => DB.s.payments.filter(p => p.status !== 'batal' && inR(p.date, f) && Ops.inScope(p, f.sc) && (!f.customerId || p.customerId === f.customerId));
  const subtitle = (f, extra = '') => [f.from || f.to ? `Periode ${f.from ? U.d(f.from) : 'awal'} s.d. ${f.to ? U.d(f.to) : U.d(T())}` : 'Semua periode', f.customerId ? 'Pelanggan: ' + Svc.custName(f.customerId) : '', f.categoryId ? 'Kategori: ' + cat(f.categoryId) : '', f.status ? 'Status: ' + Calc.STATUS[f.status][0] : '', extra].filter(Boolean).join(' · ');
  const invCols = [{ key: 'no', label: 'No. faktur' }, { key: 'date', label: 'Tanggal', date: true }, { key: 'cust', label: 'Pelanggan' }, { key: 'due', label: 'Jatuh tempo', date: true }, { key: 'total', label: 'Total', num: true, money: true }, { key: 'paid', label: 'Dibayar', num: true, money: true }, { key: 'rest', label: 'Sisa', num: true, money: true }, { key: 'st', label: 'Status' }];
  const invRow = (i) => { const r = Calc.recInv(i); return { no: i.no, date: i.date, cust: Svc.custName(i.customerId), due: i.dueDate, total: i.total, paid: r.paid + r.cn, rest: i.status === 'batal' ? 0 : r.outstanding, st: Calc.STATUS[Calc.invoiceStatus(i)][0] }; };
  const tot = (rows, keys) => Object.fromEntries(keys.map(k => [k, U.sum(rows, k)]));
  function group(f, keyFn, labelFn) {
    const m = {};
    issued(f).forEach(i => { const k = keyFn(i.date); (m[k] = m[k] || { k, n: 0, bill: 0, pay: 0, tax: 0 }); m[k].n++; m[k].bill += i.total; m[k].tax += i.taxAmount || 0; });
    pays(f).forEach(p => { const k = keyFn(p.date); (m[k] = m[k] || { k, n: 0, bill: 0, pay: 0, tax: 0 }); m[k].pay += p.amount; });
    return Object.values(m).sort(U.by('k', 1)).map(x => ({ ...x, label: labelFn(x.k) }));
  }
  const gCols = (l) => [{ key: 'label', label: l }, { key: 'n', label: 'Jumlah faktur', num: true }, { key: 'bill', label: 'Nilai tagihan', num: true, money: true }, { key: 'tax', label: 'Pajak', num: true, money: true }, { key: 'pay', label: 'Pembayaran diterima', num: true, money: true }];
  function sales(f, kind) {
    const m = {};
    issued(f).forEach(i => { const t = Calc.totals(i); i.items.forEach((it, idx) => {
      const p = DB.get('products', it.productId);
      const k = (p && p.kind) || (it.unit === 'bulan' || it.unit === 'jasa' ? 'jasa' : 'barang');
      if (k !== kind) return;
      if (f.categoryId && (!p || p.categoryId !== f.categoryId)) return;
      const key = p ? p.id : it.desc;
      const x = m[key] || (m[key] = { code: p ? p.code : '-', name: p ? p.name : it.desc, cat: p ? cat(p.categoryId) : '-', unit: it.unit, qty: 0, sales: 0, cost: 0 });
      x.qty += U.num(it.qty); x.sales += t.lines[idx].net; x.cost += Math.round(U.num(it.qty) * ((p && p.cost) || 0));
    }); });
    return Object.values(m).map(x => ({ ...x, margin: x.sales - x.cost })).sort((a, b) => b.sales - a.sales);
  }

  const DEFS = {
    harian: { title: 'Laporan Penagihan Harian', run: f => { const rows = group(f, d => d, U.d); return { columns: gCols('Tanggal'), rows, totals: tot(rows, ['n', 'bill', 'tax', 'pay']) }; } },
    bulanan: { title: 'Laporan Penagihan Bulanan', run: f => { const rows = group(f, d => d.slice(0, 7), k => U.BULAN[+k.slice(5) - 1] + ' ' + k.slice(0, 4)); return { columns: gCols('Bulan'), rows, totals: tot(rows, ['n', 'bill', 'tax', 'pay']) }; } },
    tahunan: { title: 'Laporan Penagihan Tahunan', run: f => { const rows = group(f, d => d.slice(0, 4), k => 'Tahun ' + k); return { columns: gCols('Tahun'), rows, totals: tot(rows, ['n', 'bill', 'tax', 'pay']) }; } },
    penerimaan: { title: 'Laporan Penerimaan Pembayaran', run: f => {
      const rows = pays(f).sort(U.by('date', 1)).map(p => ({ date: p.date, no: p.no, cust: Svc.custName(p.customerId), method: p.method, bank: (DB.get('bankAccounts', p.bankAccountId) || {}).bank || '-', ref: p.ref || '-', kind: p.kind, amount: p.amount }));
      return { columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'no', label: 'No. pembayaran' }, { key: 'cust', label: 'Pelanggan' }, { key: 'method', label: 'Metode' }, { key: 'bank', label: 'Rekening' }, { key: 'ref', label: 'Referensi' }, { key: 'kind', label: 'Jenis' }, { key: 'amount', label: 'Nominal', num: true, money: true }], rows, totals: tot(rows, ['amount']) };
    } },
    piutang_semua: { title: 'Laporan Piutang Seluruh Pelanggan', run: f => {
      const rows = DB.s.customers.filter(c => !f.customerId || c.id === f.customerId).map(c => { const S = Calc.customerSummary(c.id); return { code: c.code, name: c.name, type: c.type, n: S.recs.filter(r => r.outstanding > 0).length, tag: S.totalTagihan, paid: S.totalBayar + S.totalKoreksi, rest: S.saldo, od: S.overdue, credit: S.credit }; }).filter(r => r.tag > 0 || r.credit > 0).sort((a, b) => b.rest - a.rest);
      return { columns: [{ key: 'code', label: 'Kode' }, { key: 'name', label: 'Pelanggan' }, { key: 'type', label: 'Jenis' }, { key: 'n', label: 'Faktur terbuka', num: true }, { key: 'tag', label: 'Total tagihan', num: true, money: true }, { key: 'paid', label: 'Dibayar', num: true, money: true }, { key: 'rest', label: 'Sisa utang', num: true, money: true }, { key: 'od', label: 'Lewat jatuh tempo', num: true, money: true }, { key: 'credit', label: 'Saldo kredit', num: true, money: true }], rows, totals: tot(rows, ['n', 'tag', 'paid', 'rest', 'od', 'credit']), sub: 'Posisi per ' + U.d(T()) };
    } },
    piutang_pelanggan: { title: 'Laporan Piutang per Pelanggan', needCustomer: true, run: f => {
      const rows = Calc.receivables(f.customerId).map(r => ({ no: r.no, date: r.date, due: r.dueDate, total: r.total, paid: r.paid + r.cn, rest: r.outstanding, age: r.outstanding > 0 ? (U.diffDays(T(), r.dueDate) > 0 ? U.diffDays(T(), r.dueDate) + ' hari' : 'Belum jatuh tempo') : 'Lunas' }));
      const S = Calc.customerSummary(f.customerId);
      return { columns: [{ key: 'no', label: 'No. faktur' }, { key: 'date', label: 'Tanggal', date: true }, { key: 'due', label: 'Jatuh tempo', date: true }, { key: 'total', label: 'Nilai faktur', num: true, money: true }, { key: 'paid', label: 'Dibayar', num: true, money: true }, { key: 'rest', label: 'Sisa utang', num: true, money: true }, { key: 'age', label: 'Umur' }], rows, totals: tot(rows, ['total', 'paid', 'rest']),
        summary: [{ label: 'Total tagihan', value: U.rp(S.totalTagihan) }, { label: 'Total dibayar', value: U.rp(S.totalBayar + S.totalKoreksi) }, { label: 'Sisa utang', value: U.rp(S.saldo) }, { label: 'Saldo kredit', value: U.rp(S.credit) }] };
    } },
    umur: { title: 'Laporan Umur Piutang', run: f => {
      const rows = Calc.agingTable(f.asOf || T()).filter(r => !f.customerId || r.customerId === f.customerId).map(r => ({ name: Svc.custName(r.customerId), ...r }));
      return { columns: [{ key: 'name', label: 'Pelanggan' }, ...Calc.AGING.map(a => ({ key: a.key, label: a.label, num: true, money: true })), { key: 'total', label: 'Total', num: true, money: true }], rows, totals: tot(rows, ['current', 'd30', 'd60', 'd90', 'd90p', 'total']), sub: 'Per ' + U.d(f.asOf || T()) };
    } },
    lunas: { title: 'Laporan Faktur Lunas', run: f => { const rows = issued({ ...f, status: 'lunas' }).map(invRow); return { columns: invCols, rows, totals: tot(rows, ['total', 'paid', 'rest']) }; } },
    belum: { title: 'Laporan Faktur Belum Lunas', run: f => { const rows = issued({ ...f, status: '' }).filter(i => Calc.recInv(i).outstanding > 0 && (!f.status || Calc.invoiceStatus(i) === f.status)).map(invRow); return { columns: invCols, rows, totals: tot(rows, ['total', 'paid', 'rest']) }; } },
    sebagian: { title: 'Laporan Faktur Dibayar Sebagian', run: f => { const rows = issued({ ...f, status: '' }).filter(i => { const r = Calc.recInv(i); return r.outstanding > 0 && r.paid + r.cn > 0; }).map(invRow); return { columns: invCols, rows, totals: tot(rows, ['total', 'paid', 'rest']) }; } },
    batal: { title: 'Laporan Faktur Dibatalkan', run: f => {
      const rows = DB.s.invoices.filter(i => i.status === 'batal' && inR(i.date, f) && (!f.customerId || i.customerId === f.customerId)).map(i => ({ no: i.no, date: i.date, cust: Svc.custName(i.customerId), total: i.total, at: U.fmtDT(i.cancelledAt), by: i.cancelledBy, reason: i.cancelReason }));
      return { columns: [{ key: 'no', label: 'No. faktur' }, { key: 'date', label: 'Tanggal', date: true }, { key: 'cust', label: 'Pelanggan' }, { key: 'total', label: 'Nilai', num: true, money: true }, { key: 'at', label: 'Dibatalkan' }, { key: 'by', label: 'Oleh' }, { key: 'reason', label: 'Alasan' }], rows, totals: tot(rows, ['total']) };
    } },
    jual_barang: { title: 'Laporan Penjualan Barang', run: f => salesReport(f, 'barang') },
    jual_jasa: { title: 'Laporan Penjualan Jasa', run: f => salesReport(f, 'jasa') },
    kontrak: { title: 'Laporan Kontrak Pelanggan', run: f => {
      const rows = DB.s.contracts.filter(k => !f.customerId || k.customerId === f.customerId).map(k => { const invs = DB.s.invoices.filter(i => i.contractId === k.id && i.status === 'terbit'); const rs = invs.map(Calc.recInv); return { no: k.no, cust: Svc.custName(k.customerId), title: k.title, spk: k.spkNo || '-', start: k.start, end: k.end, value: k.value, billed: U.sum(rs, 'total'), paid: U.sum(rs, r => r.paid + r.cn), rest: U.sum(rs, 'outstanding'), st: k.status === 'Aktif' && k.end < T() ? 'Berakhir' : k.status }; });
      return { columns: [{ key: 'no', label: 'No. kontrak' }, { key: 'cust', label: 'Pelanggan' }, { key: 'title', label: 'Pekerjaan' }, { key: 'spk', label: 'SPK' }, { key: 'start', label: 'Mulai', date: true }, { key: 'end', label: 'Berakhir', date: true }, { key: 'value', label: 'Nilai/periode', num: true, money: true }, { key: 'billed', label: 'Ditagih', num: true, money: true }, { key: 'paid', label: 'Dibayar', num: true, money: true }, { key: 'rest', label: 'Sisa', num: true, money: true }, { key: 'st', label: 'Status' }], rows, totals: tot(rows, ['billed', 'paid', 'rest']) };
    } },
    pengeluaran: { title: 'Laporan Pengeluaran Operasional', run: f => {
      const rows = DB.s.expenses.filter(x => x.status !== 'batal' && inR(x.date, f) && Ops.inScope(x, f.sc)).sort(U.by('date', 1)).map(x => ({ date: x.date, no: x.no, cat: x.category, desc: x.desc, method: x.method, amount: x.amount }));
      const byCat = {}; rows.forEach(r => byCat[r.cat] = (byCat[r.cat] || 0) + r.amount);
      return { columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'no', label: 'Nomor' }, { key: 'cat', label: 'Kategori' }, { key: 'desc', label: 'Uraian' }, { key: 'method', label: 'Metode' }, { key: 'amount', label: 'Nominal', num: true, money: true }], rows, totals: tot(rows, ['amount']),
        summary: Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => ({ label: k, value: U.rp(v) })) };
    } },
    arus_kas: { title: 'Laporan Arus Kas Sederhana', run: f => {
      const m = {};
      const add = (d, k, v) => { const key = d.slice(0, 7); (m[key] = m[key] || { k: key, in: 0, refund: 0, out: 0 }); m[key][k] += v; };
      pays(f).forEach(p => add(p.date, 'in', p.amount));
      DB.s.refunds.filter(r => r.status !== 'batal' && inR(r.date, f) && Ops.inScope(r, f.sc)).forEach(r => add(r.date, 'refund', r.amount));
      DB.s.expenses.filter(x => x.status !== 'batal' && inR(x.date, f) && Ops.inScope(x, f.sc)).forEach(x => add(x.date, 'out', x.amount));
      let run = 0;
      const rows = Object.values(m).sort(U.by('k', 1)).map(x => { const net = x.in - x.refund - x.out; run += net; return { label: U.BULAN[+x.k.slice(5) - 1] + ' ' + x.k.slice(0, 4), in: x.in, refund: x.refund, out: x.out, net, cum: run }; });
      return { columns: [{ key: 'label', label: 'Bulan' }, { key: 'in', label: 'Penerimaan', num: true, money: true }, { key: 'refund', label: 'Pengembalian dana', num: true, money: true }, { key: 'out', label: 'Pengeluaran', num: true, money: true }, { key: 'net', label: 'Arus kas bersih', num: true, money: true }, { key: 'cum', label: 'Kumulatif', num: true, money: true }], rows, totals: { ...tot(rows, ['in', 'refund', 'out', 'net']), cum: run } };
    } },
    per_rekening: { title: 'Laporan Penerimaan per Rekening Bank', run: f => {
      const rows = DB.s.bankAccounts.map(b => { const ps = pays(f).filter(p => p.bankAccountId === b.id); return { bank: b.bank, number: b.number, holder: b.holder, n: ps.length, amount: U.sum(ps, 'amount') }; }).filter(r => r.n);
      return { columns: [{ key: 'bank', label: 'Bank' }, { key: 'number', label: 'No. rekening' }, { key: 'holder', label: 'Atas nama' }, { key: 'n', label: 'Jumlah transaksi', num: true }, { key: 'amount', label: 'Total penerimaan', num: true, money: true }], rows, totals: tot(rows, ['n', 'amount']) };
    } },
    rekening_koran: { title: 'Rekening Koran Pelanggan', needCustomer: true, run: f => {
      const s = Calc.statement(f.customerId, f.from || '0000-01-01', f.to || '9999-12-31');
      const rows = [{ date: f.from || '', no: '', desc: 'Saldo awal periode', debit: 0, credit: 0, balance: s.open }, ...s.rows];
      return { columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'no', label: 'Nomor' }, { key: 'desc', label: 'Keterangan' }, { key: 'debit', label: 'Debit', num: true, money: true }, { key: 'credit', label: 'Kredit', num: true, money: true }, { key: 'balance', label: 'Saldo', num: true, money: true }], rows, totals: { debit: s.debit, credit: s.credit, balance: s.close } };
    } },
    uang_muka: { title: 'Laporan Uang Muka Pelanggan', run: f => {
      const rows = DB.s.payments.filter(p => p.status !== 'batal' && inR(p.date, f) && (!f.customerId || p.customerId === f.customerId)).map(p => ({ p, left: Calc.unallocated(p) })).filter(x => x.left > 0 || x.p.kind !== 'Pembayaran')
        .map(({ p, left }) => ({ date: p.date, no: p.no, cust: Svc.custName(p.customerId), kind: p.kind, amount: p.amount, used: p.amount - left, left }));
      const credit = U.sum(DB.s.customers.filter(c => !f.customerId || c.id === f.customerId), c => Calc.customerCredit(c.id));
      return { columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'no', label: 'No. pembayaran' }, { key: 'cust', label: 'Pelanggan' }, { key: 'kind', label: 'Jenis' }, { key: 'amount', label: 'Nominal', num: true, money: true }, { key: 'used', label: 'Sudah dialokasikan', num: true, money: true }, { key: 'left', label: 'Sisa', num: true, money: true }], rows, totals: tot(rows, ['amount', 'used', 'left']),
        summary: [{ label: 'Saldo kredit pelanggan saat ini', value: U.rp(credit) }, { label: 'Total pengembalian dana', value: U.rp(U.sum(DB.s.refunds.filter(r => r.status !== 'batal' && (!f.customerId || r.customerId === f.customerId)), 'amount')) }] };
    } },
    laba_rugi: { title: 'Laporan Laba Rugi Sederhana', run: f => profitLoss(f) },
    pembelian: { title: 'Laporan Pembelian', run: f => {
      const rows = DB.s.purchases.filter(p => p.status === 'diterima' && inR(p.date, f) && Ops.inScope(p, f.sc)).sort(U.by('date', 1)).map(p => { const r = Ops.payable(p); return { date: p.date, no: p.no, sup: Ops.supName(p.supplierId), ref: p.supplierRef || '-', dpp: p.total - (p.taxAmount || 0), tax: p.taxAmount || 0, total: p.total, paid: r.paid, rest: r.outstanding }; });
      return { columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'no', label: 'No. pembelian' }, { key: 'sup', label: 'Pemasok' }, { key: 'ref', label: 'Nota pemasok' }, { key: 'dpp', label: 'Sebelum pajak', num: true, money: true }, { key: 'tax', label: 'PPN masukan', num: true, money: true }, { key: 'total', label: 'Total', num: true, money: true }, { key: 'paid', label: 'Dibayar', num: true, money: true }, { key: 'rest', label: 'Sisa utang', num: true, money: true }],
        rows, totals: tot(rows, ['dpp', 'tax', 'total', 'paid', 'rest']) };
    } },
    utang_usaha: { title: 'Laporan Utang Usaha (Pemasok)', run: f => {
      const T2 = f.to || T();
      const rows = Ops.payables().filter(r => r.outstanding > 0 && Ops.inScope(r.pu, f.sc)).map(r => ({ sup: Ops.supName(r.pu.supplierId), no: r.pu.no, date: r.pu.date, due: r.pu.dueDate, total: r.total, paid: r.paid, rest: r.outstanding, late: Math.max(0, U.diffDays(T2, r.pu.dueDate || r.pu.date)) }));
      return { columns: [{ key: 'sup', label: 'Pemasok' }, { key: 'no', label: 'No. pembelian' }, { key: 'date', label: 'Tanggal', date: true }, { key: 'due', label: 'Jatuh tempo', date: true }, { key: 'total', label: 'Total', num: true, money: true }, { key: 'paid', label: 'Dibayar', num: true, money: true }, { key: 'rest', label: 'Sisa utang', num: true, money: true }, { key: 'late', label: 'Terlambat (hari)', num: true }],
        rows, totals: tot(rows, ['total', 'paid', 'rest']) };
    } },
    persediaan: { title: 'Laporan Persediaan Barang', run: f => {
      const cost = Auth.can('cost.view');
      const rows = DB.s.products.filter(p => Ops.tracked(p) && (!f.categoryId || p.categoryId === f.categoryId)).map(p => { const ms = Ops.movesOf(p.id).filter(m => (!f.to || m.date <= f.to) && (!f.sc.b || (m.branchId || '') === f.sc.b));
        const inQ = U.sum(ms.filter(m => m.qty > 0 && (!f.from || m.date >= f.from)), 'qty'), outQ = -U.sum(ms.filter(m => m.qty < 0 && (!f.from || m.date >= f.from)), 'qty'), qty = U.sum(ms, 'qty');
        return { code: p.code, name: p.name, unit: p.unit, open: qty - inQ + outQ, in: inQ, out: outQ, qty, cost: Ops.avgCost(p.id), value: Math.max(0, qty) * Ops.avgCost(p.id) }; }).sort((a, b) => a.name.localeCompare(b.name));
      const columns = [{ key: 'code', label: 'Kode' }, { key: 'name', label: 'Barang' }, { key: 'unit', label: 'Satuan' }, { key: 'open', label: 'Stok awal', num: true }, { key: 'in', label: 'Masuk', num: true }, { key: 'out', label: 'Keluar', num: true }, { key: 'qty', label: 'Stok akhir', num: true }];
      if (cost) columns.push({ key: 'cost', label: 'Harga pokok', num: true, money: true }, { key: 'value', label: 'Nilai', num: true, money: true });
      return { columns, rows, totals: tot(rows, cost ? ['value'] : []), sub: 'Mutasi stok dalam periode' };
    } },
    koreksi: { title: 'Laporan Koreksi Transaksi', run: f => {
      const rows = [];
      DB.s.invoices.filter(i => i.status === 'batal').forEach(i => rows.push({ date: (i.cancelledAt || '').slice(0, 10), type: 'Pembatalan faktur', no: i.no, cust: Svc.custName(i.customerId), amount: i.total, by: i.cancelledBy, reason: i.cancelReason }));
      DB.s.payments.filter(p => p.status === 'batal').forEach(p => rows.push({ date: (p.cancelledAt || '').slice(0, 10), type: 'Koreksi pembayaran', no: p.no, cust: Svc.custName(p.customerId), amount: p.amount, by: p.cancelledBy, reason: p.cancelReason }));
      DB.s.creditNotes.forEach(c => rows.push({ date: c.date, type: 'Nota koreksi tagihan', no: c.no + ' → ' + c.targetNo, cust: Svc.custName(c.customerId), amount: c.amount, by: c.by, reason: c.reason }));
      DB.s.refunds.forEach(r => rows.push({ date: r.date, type: 'Pengembalian dana', no: r.no, cust: Svc.custName(r.customerId), amount: r.amount, by: r.by, reason: r.note || '-' }));
      DB.s.openingBalances.filter(o => o.status === 'batal').forEach(o => rows.push({ date: o.date, type: 'Pembatalan saldo awal', no: o.no, cust: Svc.custName(o.customerId), amount: o.amount, by: '-', reason: o.cancelReason }));
      DB.s.expenses.filter(x => x.status === 'batal').forEach(x => rows.push({ date: x.date, type: 'Pembatalan pengeluaran', no: x.no, cust: '-', amount: x.amount, by: x.by, reason: x.cancelReason }));
      const out = rows.filter(r => inR(r.date, f) && (!f.customerId || r.cust === Svc.custName(f.customerId))).sort(U.by('date', 1));
      return { columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'type', label: 'Jenis koreksi' }, { key: 'no', label: 'Nomor' }, { key: 'cust', label: 'Pelanggan' }, { key: 'amount', label: 'Nominal', num: true, money: true }, { key: 'by', label: 'Oleh' }, { key: 'reason', label: 'Alasan' }], rows: out, totals: tot(out, ['amount']) };
    } },
  };
  function profitLoss(f) {
    const invs = DB.s.invoices.filter(i => i.status === 'terbit' && inR(i.date, f));
    let dpp = 0, tax = 0, cogs = 0;
    invs.forEach(i => { const t = Calc.totals(i); dpp += t.dpp + t.extra; tax += t.tax; i.items.forEach(it => { const p = DB.get('products', it.productId); cogs += Math.round(U.num(it.qty) * ((p && p.cost) || 0)); }); });
    const cn = U.sum(DB.s.creditNotes.filter(c => c.status !== 'batal' && inR(c.date, f)), 'amount');
    const exps = DB.s.expenses.filter(x => x.status !== 'batal' && inR(x.date, f) && Ops.inScope(x, f.sc));
    const byCat = {}; exps.forEach(x => byCat[x.category] = (byCat[x.category] || 0) + x.amount);
    const opex = U.sum(exps, 'amount');
    const showCost = Auth.can('cost.view');
    const net = dpp - cn - (showCost ? cogs : 0) - opex;
    const rows = [
      { label: 'PENDAPATAN', value: null },
      { label: '   Penjualan barang & jasa (sebelum pajak)', value: dpp },
      { label: '   Dikurangi: nota koreksi tagihan', value: -cn },
      { label: 'Pendapatan bersih', value: dpp - cn },
      ...(showCost ? [{ label: '   Harga pokok (harga modal barang/jasa terjual)', value: -cogs }, { label: 'LABA KOTOR', value: dpp - cn - cogs }] : []),
      { label: 'BEBAN OPERASIONAL', value: null },
      ...Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: '   ' + k, value: -v })),
      { label: 'Total beban operasional', value: -opex },
      { label: 'LABA (RUGI) BERSIH', value: net },
      { label: 'Catatan: pajak keluaran (PPN) yang ditagih', value: tax },
    ].map(r => ({ label: r.label, value: r.value === null ? '' : r.value }));
    return { columns: [{ key: 'label', label: 'Keterangan' }, { key: 'value', label: 'Jumlah', num: true, money: true }], rows,
      summary: [{ label: 'Pendapatan bersih', value: U.rp(dpp - cn) }, ...(showCost ? [{ label: 'Laba kotor', value: U.rpS(dpp - cn - cogs) }] : []), { label: 'Beban operasional', value: U.rp(opex) }, { label: 'Laba bersih', value: U.rpS(net) }],
      sub: 'Basis akrual (tanggal faktur), belum termasuk PPh. Bukan laporan keuangan resmi.' + (showCost ? '' : ' Harga pokok tidak ditampilkan sesuai hak akses.') };
  }
  function salesReport(f, kind) {
    const rows = sales(f, kind), cost = Auth.can('cost.view');
    const columns = [{ key: 'code', label: 'Kode' }, { key: 'name', label: kind === 'barang' ? 'Barang' : 'Jasa' }, { key: 'cat', label: 'Kategori usaha' }, { key: 'qty', label: 'Jumlah', num: true }, { key: 'unit', label: 'Satuan' }, { key: 'sales', label: 'Nilai penjualan', num: true, money: true }];
    if (cost) columns.push({ key: 'cost', label: 'Harga modal', num: true, money: true }, { key: 'margin', label: 'Margin kotor', num: true, money: true });
    return { columns, rows, totals: tot(rows, cost ? ['sales', 'cost', 'margin'] : ['sales']), sub: 'Nilai sebelum pajak, setelah potongan baris' };
  }
  const LIST = [['harian', 'Penagihan harian'], ['bulanan', 'Penagihan bulanan'], ['tahunan', 'Penagihan tahunan'], ['penerimaan', 'Penerimaan pembayaran'], ['piutang_semua', 'Piutang seluruh pelanggan'],
    ['piutang_pelanggan', 'Piutang per pelanggan'], ['umur', 'Umur piutang'], ['lunas', 'Faktur lunas'], ['belum', 'Faktur belum lunas'], ['sebagian', 'Faktur dibayar sebagian'], ['batal', 'Faktur dibatalkan'],
    ['jual_barang', 'Penjualan barang'], ['jual_jasa', 'Penjualan jasa'], ['kontrak', 'Kontrak pelanggan'], ['pengeluaran', 'Pengeluaran operasional'], ['arus_kas', 'Arus kas sederhana'],
    ['per_rekening', 'Penerimaan per rekening bank'], ['rekening_koran', 'Rekening koran pelanggan'], ['uang_muka', 'Uang muka pelanggan'], ['koreksi', 'Koreksi transaksi'], ['laba_rugi', 'Laba rugi sederhana'], ['pembelian', 'Pembelian'], ['utang_usaha', 'Utang usaha (pemasok)'], ['persediaan', 'Persediaan barang']];

  function run(key, f) {
    const d = DEFS[key];
    f = { ...f, sc: f.sc || Ops.scope() };
    if (d.needCustomer && !f.customerId) throw new Error('Pilih pelanggan untuk laporan ini');
    const r = d.run(f);
    const scTxt = f.sc.b ? 'Cabang ' + Ops.brName(f.sc.b) : f.sc.c && Ops.companies().length > 1 ? Ops.coName(f.sc.c) : '';
    return { key, title: d.title, subtitle: subtitle(f, r.sub) + (scTxt ? ' · ' + scTxt : ''), companyId: f.sc.c && f.sc.c !== Ops.MAIN ? f.sc.c : '', ...r };
  }
  async function excel(r) {
    if (typeof XLSX === 'undefined') await Docs.loadScript('assets/vendor/xlsx.full.min.js');
    const co = DB.s.settings.company;
    const aoa = [[co.name], [r.title], [r.subtitle], [`Dicetak ${U.nowWita()} WITA`], [], r.columns.map(c => c.label)];
    r.rows.forEach(row => aoa.push(r.columns.map(c => { const v = row[c.key]; return v === '' ? '' : c.money || (c.num && typeof v === 'number') ? Number(v) || 0 : c.date ? U.d(v) : (v ?? ''); })));
    if (r.totals) aoa.push(r.columns.map((c, i) => i === 0 ? 'TOTAL' : r.totals[c.key] !== undefined ? r.totals[c.key] : ''));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = r.columns.map(c => ({ wch: c.money ? 18 : c.num ? 12 : c.date ? 12 : Math.max(14, Math.min(48, c.label.length + 6)) }));
    const range = XLSX.utils.decode_range(ws['!ref']);
    for (let R = 6; R <= range.e.r; R++) r.columns.forEach((c, C) => { const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })]; if (cell && c.money && typeof cell.v === 'number') cell.z = '"Rp"#,##0;-"Rp"#,##0'; });
    ws['!merges'] = [0, 1, 2, 3].map(i => ({ s: { r: i, c: 0 }, e: { r: i, c: Math.max(0, r.columns.length - 1) } }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, r.title.slice(0, 31));
    XLSX.writeFile(wb, `${r.title} ${U.today()}.xlsx`);
  }
  return { run, excel, LIST, DEFS };
})();

(() => {
  const e = U.esc;
  // ================= PENGELUARAN =================
  function expenseForm(x = {}, onSaved) {
    const cats = DB.s.expenseCategories || Seed.EXPENSE_CATS;
    U.modal({
      title: x.id ? `Ubah pengeluaran — ${x.no}` : 'Catat pengeluaran operasional', size: 'lg',
      body: `<form class="form-grid">
        <div class="field"><label>Tanggal</label><input class="input" type="date" name="date" value="${e(x.date || U.today())}"></div>
        <div class="field"><label>Kategori biaya</label><input class="input" name="category" list="ecat" value="${e(x.category || cats[0])}"><datalist id="ecat">${cats.map(c => `<option value="${e(c)}">`).join('')}</datalist></div>
        <div class="field full"><label>Uraian <span class="req">*</span></label><input class="input" name="desc" value="${e(x.desc)}"></div>
        <div class="field"><label>Nominal <span class="req">*</span></label><input class="input" name="amount" data-money value="${e(x.amount || 0)}"></div>
        <div class="field"><label>Metode</label><select class="input" name="method">${U.opt(['Tunai', 'Transfer', 'QRIS', 'Lainnya'], x.method || 'Tunai')}</select></div>
        <div class="field"><label>Sumber dana</label><select class="input" name="bankAccountId">${UI.bankOptions(x.bankAccountId)}</select></div>
        ${UI.scopeFields(x)}
        <div class="field"><label>Bukti (maks. 2 MB)</label><input class="input" type="file" id="att" accept="image/*,.pdf"></div>
        <div class="field full"><label>Catatan</label><input class="input" name="note" value="${e(x.note || '')}"></div></form>`,
      onOpen: (m) => { U.bindMoney(m); UI.bindScope(m); },
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: async (m) => {
        const d = U.formData(U.$('form', m)); const f = U.$('#att', m).files[0]; if (f) d.attachment = await U.fileToDataURL(f);
        Svc.saveExpense(d, x.id);
        if (d.category && !cats.includes(d.category)) DB.tx(st => { st.expenseCategories = [...cats, d.category]; });
        U.toast('Pengeluaran tersimpan', 'ok'); onSaved();
      } }],
    });
  }
  Pages.pengeluaran = {
    title: 'Pengeluaran', perm: 'expense.record',
    render(el, _, q) {
      const T = U.today(), ym = T.slice(0, 7);
      const valid = DB.s.expenses.filter(x => x.status !== 'batal');
      const month = U.sum(valid.filter(x => x.date.startsWith(ym)), 'amount');
      const year = U.sum(valid.filter(x => x.date.startsWith(T.slice(0, 4))), 'amount');
      const inMonth = U.sum(DB.s.payments.filter(p => p.status !== 'batal' && p.date.startsWith(ym)), 'amount');
      el.innerHTML = UI.head('Pengeluaran Operasional', 'Pencatatan biaya operasional perusahaan', '<button class="btn primary" id="add">+ Catat pengeluaran</button>') +
        `<div class="grid g3" style="margin-bottom:16px">${UI.kpi('Pengeluaran bulan ini', U.rp(month), U.BULAN[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4), 'danger')}${UI.kpi('Pengeluaran tahun ini', U.rp(year), '', 'warn')}${UI.kpi('Penerimaan − pengeluaran bulan ini', U.rpS(inMonth - month), 'Arus kas bersih sederhana', inMonth - month >= 0 ? 'ok' : 'danger')}</div><div id="dt"></div>`;
      const f = { c: '', from: '', to: '' };
      const cats = [...new Set(DB.s.expenses.map(x => x.category))].sort();
      const dt = UI.dataTable(U.$('#dt'), {
        toolbar: `<select class="input" id="fc"><option value="">Semua kategori</option>${U.opt(cats)}</select><input type="date" class="input" id="ff"><input type="date" class="input" id="ft">`,
        rows: () => DB.s.expenses.filter(x => Ops.inScope(x) && (!f.c || x.category === f.c) && (!f.from || x.date >= f.from) && (!f.to || x.date <= f.to)),
        search: x => `${x.no} ${x.category} ${x.desc} ${x.note}`, sort: 1, pageSize: 20,
        empty: 'Belum ada pengeluaran', emptyIcon: 'out', emptyAction: 'Catat pengeluaran', onEmptyAction: () => U.$('#add').click(),
        columns: [
          { label: 'Nomor', render: x => `<b>${e(x.no)}</b>`, sortVal: x => x.no },
          { label: 'Tanggal', render: x => U.d(x.date), sortVal: x => x.date + x.no },
          { label: 'Kategori', render: x => UI.pill(x.category, 'b-draf') },
          { label: 'Uraian', render: x => `${e(x.desc)}${x.note ? `<div class="small muted">${e(x.note)}</div>` : ''}` },
          { label: 'Metode', render: x => e(x.method) },
          { label: 'Nominal', num: true, render: x => `<b style="${x.status === 'batal' ? 'text-decoration:line-through' : ''}">${U.rp(x.amount)}</b>`, sortVal: x => x.amount },
          { label: 'Status', render: x => x.status === 'batal' ? Calc.badge('batal') : UI.pill('Valid', 'b-lunas') },
          { label: '', cls: 'act', render: x => `${x.attachment ? `<button class="btn sm" data-att="${x.id}">📎</button> ` : ''}${x.status !== 'batal' ? `<button class="btn sm" data-edit="${x.id}">Ubah</button>${Auth.can('trx.cancel') ? ` <button class="btn sm danger" data-cx="${x.id}">Batalkan</button>` : ''}` : ''}` },
        ],
        footer: rs => `<tr><td colspan="5">TOTAL VALID</td><td class="num">${U.rp(U.sum(rs.filter(x => x.status !== 'batal'), 'amount'))}</td><td colspan="2"></td></tr>`,
      });
      [['fc', 'c'], ['ff', 'from'], ['ft', 'to']].forEach(([i, k]) => { U.$('#' + i).onchange = (ev) => { f[k] = ev.target.value; dt.redraw(); }; });
      el.onclick = async (ev) => {
        const b = ev.target.closest('[data-edit],[data-cx],[data-att]'); if (!b) return;
        const x = DB.get('expenses', b.dataset.edit || b.dataset.cx || b.dataset.att);
        if (b.dataset.att) U.openAttachment(x.attachment);
        if (b.dataset.edit) expenseForm(x, () => App.render());
        if (b.dataset.cx) { const why = await UI.ask(`Alasan pembatalan ${e(x.no)}`); if (why) { Svc.cancelExpense(x.id, why); App.render(); } }
      };
      U.$('#add').onclick = () => expenseForm({}, () => App.render());
      if (q.baru) { history.replaceState(null, '', '#/pengeluaran'); expenseForm({}, () => App.render()); }
    },
  };

  // ================= LAPORAN =================
  Pages.laporan = {
    title: 'Laporan', perm: 'report.view',
    render(el, parts, q) {
      const key = q.r || 'bulanan';
      const T = U.today();
      const f = { from: q.from ?? `${T.slice(0, 4)}-01-01`, to: q.to ?? T, customerId: q.c || '', categoryId: q.k || '', status: q.s || '' };
      el.innerHTML = `${UI.head('Laporan & Rekapitulasi', 'Seluruh laporan dapat difilter dan diekspor ke PDF maupun Excel')}
        <div class="grid" style="grid-template-columns:260px minmax(0,1fr);align-items:start" id="lay">
          <div class="card"><div class="card-b" style="padding:8px">${Reports.LIST.map(([k, l], i) => `<a href="#" data-r="${k}" class="list-row" style="padding:7px 9px;border-radius:8px;${k === key ? 'background:var(--gold-soft);font-weight:700' : ''}"><span class="muted small" style="width:20px">${i + 1}</span><span class="grow">${l}</span></a>`).join('')}</div></div>
          <div><div class="card" style="padding:12px 14px;margin-bottom:12px"><div class="toolbar" style="margin:0">
            <div class="field"><label>Dari tanggal</label><input type="date" class="input" id="rf" value="${e(f.from)}"></div>
            <div class="field"><label>Sampai tanggal</label><input type="date" class="input" id="rt" value="${e(f.to)}"></div>
            <div class="field"><label>Pelanggan</label><select class="input" id="rc" style="max-width:230px">${UI.custOptions(f.customerId, false, 'Semua pelanggan')}</select></div>
            <div class="field"><label>Kategori usaha</label><select class="input" id="rk" style="max-width:200px">${U.opt(DB.s.categories, f.categoryId, 'id', 'name', 'Semua kategori')}</select></div>
            <div class="field"><label>Status pembayaran</label><select class="input" id="rs">${U.opt([{ v: '', l: 'Semua status' }, ...['belum', 'sebagian', 'lunas', 'lewat'].map(k => ({ v: k, l: Calc.STATUS[k][0] }))], f.status, 'v', 'l')}</select></div>
            <button class="btn primary" id="rgo">Tampilkan</button></div></div>
            <div id="rout"></div></div></div>`;
      if (innerWidth < 900) U.$('#lay').style.gridTemplateColumns = '1fr';
      const nav = (k) => { const p = new URLSearchParams({ r: k || key, from: U.$('#rf').value, to: U.$('#rt').value }); [['c', '#rc'], ['k', '#rk'], ['s', '#rs']].forEach(([n, s]) => { if (U.$(s).value) p.set(n, U.$(s).value); }); App.go('#/laporan?' + p); };
      U.$$('[data-r]', el).forEach(a => a.onclick = (ev) => { ev.preventDefault(); nav(a.dataset.r); });
      U.$('#rgo').onclick = () => nav();
      const out = U.$('#rout');
      let r;
      try { r = Reports.run(key, f); }
      catch (err) { out.innerHTML = `<div class="alert warn">${e(err.message)}</div>`; return; }
      out.innerHTML = `<div class="card"><div class="card-h"><div><h3>${e(r.title)}</h3><div class="small muted">${e(r.subtitle)}</div></div><div class="actions"><button class="btn sm" id="xpdf">PDF / Cetak</button><button class="btn sm gold" id="xxls">Excel</button></div></div>
        ${r.summary ? `<div class="card-b grid g4" style="padding-bottom:0">${r.summary.map(s => `<div class="summary-box"><div class="small muted">${e(s.label)}</div><div class="bold" style="font-size:16px">${e(s.value)}</div></div>`).join('')}</div>` : ''}
        <div class="table-wrap" style="margin-top:8px"><table class="tbl"><thead><tr>${r.columns.map(c => `<th class="${c.num ? 'num' : ''}">${e(c.label)}</th>`).join('')}</tr></thead><tbody>
        ${r.rows.map(row => `<tr>${r.columns.map(c => { const v = row[c.key]; return `<td class="${c.num ? 'num' : ''}">${c.money ? (v === '' || v == null ? '' : U.rpS(v)) : c.date ? U.d(v) : typeof v === 'number' ? U.fmtN(v) : e(v ?? '')}</td>`; }).join('')}</tr>`).join('') || `<tr><td colspan="${r.columns.length}" class="empty">Tidak ada data untuk filter ini</td></tr>`}</tbody>
        ${r.totals && r.rows.length ? `<tfoot><tr>${r.columns.map((c, i) => `<td class="${c.num ? 'num' : ''}">${i === 0 ? 'TOTAL' : r.totals[c.key] !== undefined ? (c.money ? U.rpS(r.totals[c.key]) : U.fmtN(r.totals[c.key])) : ''}</td>`).join('')}</tr></tfoot>` : ''}</table></div></div>`;
      U.$('#xpdf').onclick = () => Docs.report(r);
      U.$('#xxls').onclick = async () => { try { await Reports.excel(r); U.toast('File Excel diunduh', 'ok'); } catch (err) { U.toast(err.message, 'err'); } };
    },
  };
})();
