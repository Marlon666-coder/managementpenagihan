/* Mesin perhitungan: total faktur, alokasi pembayaran, piutang, umur piutang.
   Prinsip: saldo utang TIDAK disimpan sebagai angka bebas — selalu dihitung dari transaksi sah. */
'use strict';
const Calc = (() => {
  const s = () => DB.s;

  function lineCalc(it) {
    const qty = U.num(it.qty), price = U.toInt(it.price);
    const gross = Math.round(qty * price);
    const disc = it.discType === '%' ? Math.round(gross * U.num(it.disc) / 100) : U.toInt(it.disc);
    return { gross, disc: Math.min(disc, gross), net: gross - Math.min(disc, gross) };
  }
  // Total dokumen (faktur, penawaran, kontrak)
  function totals(doc) {
    const items = doc.items || [];
    const lines = items.map(lineCalc);
    const subtotal = U.sum(lines, 'net');
    const lineDisc = U.sum(lines, 'disc');
    const gdisc = doc.discType === '%' ? Math.round(subtotal * U.num(doc.disc) / 100) : U.toInt(doc.disc);
    const dpp = Math.max(0, subtotal - gdisc);
    const tax = Math.round(dpp * U.num(doc.taxRate) / 100);
    const extra = U.toInt(doc.extraFee);
    const total = dpp + tax + extra;
    return { lines, gross: U.sum(lines, 'gross'), lineDisc, subtotal, gdisc, discount: lineDisc + gdisc, dpp, tax, extra, total };
  }

  const validPayment = (p) => p && p.status !== 'batal';
  const allocsOf = (type, id) => s().allocations.filter(a => a.targetType === type && a.targetId === id && validPayment(DB.get('payments', a.paymentId)));
  const paidOf = (type, id, asOf) => U.sum(allocsOf(type, id).filter(a => !asOf || a.date <= asOf), 'amount');
  const creditNotesOf = (type, id) => U.sum(s().creditNotes.filter(c => c.targetType === type && c.targetId === id && c.status !== 'batal'), 'amount');

  // Item piutang = faktur terbit (bukan draf/batal) + saldo awal piutang
  function receivables(customerId, opts = {}) {
    const st = s(), out = [];
    st.invoices.forEach(i => {
      if (i.status !== 'terbit') return;
      if (customerId && i.customerId !== customerId) return;
      out.push(recInv(i, opts.asOf));
    });
    st.openingBalances.forEach(o => {
      if (o.status === 'batal') return;
      if (customerId && o.customerId !== customerId) return;
      out.push(recOB(o, opts.asOf));
    });
    return out.sort(U.by('dueDate'));
  }
  function recInv(i, asOf) {
    const total = i.total ?? totals(i).total;
    const paid = paidOf('INV', i.id, asOf), cn = creditNotesOf('INV', i.id);
    return { type: 'INV', id: i.id, no: i.no, date: i.date, dueDate: i.dueDate || i.date, customerId: i.customerId, total, paid, cn, outstanding: Math.max(0, total - paid - cn), ref: i };
  }
  function recOB(o, asOf) {
    const paid = paidOf('OB', o.id, asOf), cn = creditNotesOf('OB', o.id);
    return { type: 'OB', id: o.id, no: o.no + (o.oldInvoiceNo ? ` (${o.oldInvoiceNo})` : ''), date: o.date, dueDate: o.dueDate || o.date, customerId: o.customerId, total: o.amount, paid, cn, outstanding: Math.max(0, o.amount - paid - cn), ref: o };
  }

  // Status faktur dihitung otomatis
  function invoiceStatus(i, today = U.today()) {
    if (i.status === 'draf') return 'draf';
    if (i.status === 'batal') return 'batal';
    const r = recInv(i);
    if (r.outstanding <= 0) return 'lunas';
    if ((i.dueDate || i.date) < today) return 'lewat';
    if (r.paid + r.cn > 0) return 'sebagian';
    return 'belum';
  }
  const STATUS = {
    draf: ['Draf', 'b-draf'], belum: ['Belum lunas', 'b-belum'], sebagian: ['Dibayar sebagian', 'b-sebagian'],
    lunas: ['Lunas', 'b-lunas'], lewat: ['Lewat jatuh tempo', 'b-lewat'], batal: ['Dibatalkan', 'b-batal'],
  };
  const badge = (st, extra = '') => `<span class="badge ${STATUS[st][1]}">${STATUS[st][0]}${extra}</span>`;
  function invoiceBadge(i) {
    const st = invoiceStatus(i);
    if (st === 'draf' && (s().approvals || []).some(a => a.refId === i.id && a.status === 'menunggu')) return '<span class="badge b-belum">Menunggu persetujuan</span>';
    const extra = st === 'lewat' && recInv(i).paid > 0 ? ' · sebagian' : '';
    return badge(st, extra);
  }

  // Saldo kredit pelanggan (uang muka / kelebihan bayar) = pembayaran belum teralokasi − pengembalian dana
  function unallocated(p) { return p.amount - U.sum(s().allocations.filter(a => a.paymentId === p.id), 'amount'); }
  function customerCredit(cid) {
    const pays = s().payments.filter(p => p.customerId === cid && validPayment(p));
    const refunds = U.sum(s().refunds.filter(r => r.customerId === cid && r.status !== 'batal'), 'amount');
    return Math.max(0, U.sum(pays, unallocated) - refunds);
  }

  function customerSummary(cid) {
    const recs = receivables(cid);
    const totalTagihan = U.sum(recs, 'total');
    const totalBayar = U.sum(recs, 'paid');
    const totalKoreksi = U.sum(recs, 'cn');
    const saldo = U.sum(recs, 'outstanding');
    const credit = customerCredit(cid);
    const overdue = U.sum(recs.filter(r => r.outstanding > 0 && r.dueDate < U.today()), 'outstanding');
    return { recs, totalTagihan, totalBayar, totalKoreksi, saldo, credit, overdue, net: saldo - credit };
  }

  // Ringkasan piutang di faktur: saldo sebelumnya hanya informasi (tidak dicatat ulang)
  function invoiceDebtSummary(inv) {
    // multi perusahaan: ringkasan hanya utang pelanggan kepada perusahaan penerbit faktur ini
    const recs = receivables(inv.customerId).filter(r => !(r.type === 'INV' && r.id === inv.id) && (r.ref.companyId || '') === (inv.companyId || ''));
    const prev = U.sum(recs, 'outstanding');
    const total = inv.total ?? totals(inv).total;
    const paidThis = inv.status === 'terbit' ? paidOf('INV', inv.id) + creditNotesOf('INV', inv.id) : 0;
    const restThis = Math.max(0, total - paidThis);
    return { prev, newInv: total, obligation: prev + total, paidThis, restThis, totalRest: prev + restThis };
  }

  // Umur piutang
  const AGING = [
    { key: 'current', label: 'Belum jatuh tempo', ind: 'Normal', cls: 'b-lunas' },
    { key: 'd30', label: '1–30 hari', ind: 'Peringatan', cls: 'b-belum' },
    { key: 'd60', label: '31–60 hari', ind: 'Menunggak', cls: 'b-sebagian' },
    { key: 'd90', label: '61–90 hari', ind: 'Menunggak berat', cls: 'b-lewat' },
    { key: 'd90p', label: 'Lebih dari 90 hari', ind: 'Prioritas penagihan', cls: 'b-batal' },
  ];
  function agingBucket(dueDate, today = U.today()) {
    const late = U.diffDays(today, dueDate);
    if (late <= 0) return 'current';
    if (late <= 30) return 'd30';
    if (late <= 60) return 'd60';
    if (late <= 90) return 'd90';
    return 'd90p';
  }
  function agingTable(today = U.today()) {
    const rows = {};
    receivables(null).filter(r => r.outstanding > 0).forEach(r => {
      const b = agingBucket(r.dueDate, today);
      const row = rows[r.customerId] || (rows[r.customerId] = { customerId: r.customerId, current: 0, d30: 0, d60: 0, d90: 0, d90p: 0, total: 0, maxLate: 0 });
      row[b] += r.outstanding; row.total += r.outstanding;
      row.maxLate = Math.max(row.maxLate, U.diffDays(today, r.dueDate));
    });
    return Object.values(rows).sort((a, b) => b.total - a.total);
  }

  // Alokasi otomatis FIFO (jatuh tempo paling lama dulu)
  function autoAllocate(recs, amount) {
    let left = amount; const out = {};
    recs.filter(r => r.outstanding > 0).sort(U.by('dueDate')).forEach(r => {
      if (left <= 0) return;
      const a = Math.min(left, r.outstanding); out[r.type + ':' + r.id] = a; left -= a;
    });
    return out;
  }


  // Rekening koran pelanggan: debit = tagihan, kredit = pembayaran/koreksi. Saldo = utang bersih (piutang − saldo kredit)
  function statement(cid, from = '0000-01-01', to = '9999-12-31') {
    const st = s(), ev = [];
    st.invoices.filter(i => i.customerId === cid && i.status === 'terbit').forEach(i => ev.push({ date: i.date, no: i.no, desc: 'Faktur' + (i.period ? ' periode ' + i.period : ''), debit: i.total, credit: 0, link: '#/faktur/' + i.id }));
    st.openingBalances.filter(o => o.customerId === cid && o.status !== 'batal').forEach(o => ev.push({ date: o.date, no: o.no, desc: 'Saldo awal piutang' + (o.oldInvoiceNo ? ' (' + o.oldInvoiceNo + ')' : ''), debit: o.amount, credit: 0 }));
    st.payments.filter(p => p.customerId === cid && p.status !== 'batal').forEach(p => ev.push({ date: p.date, no: p.no, desc: 'Pembayaran ' + p.method + (p.kind !== 'Pembayaran' ? ' (' + p.kind.toLowerCase() + ')' : ''), debit: 0, credit: p.amount, link: '#/pembayaran/' + p.id }));
    st.creditNotes.filter(c => c.customerId === cid && c.status !== 'batal').forEach(c => ev.push({ date: c.date, no: c.no, desc: 'Nota koreksi ' + c.targetNo + ' — ' + c.reason, debit: 0, credit: c.amount }));
    st.refunds.filter(r => r.customerId === cid && r.status !== 'batal').forEach(r => ev.push({ date: r.date, no: r.no, desc: 'Pengembalian dana', debit: r.amount, credit: 0 }));
    ev.sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : (b.debit - a.debit)));
    let bal = 0; const opening = { debit: 0, credit: 0 }; const rows = [];
    ev.forEach(x => { bal += x.debit - x.credit; if (x.date < from) { opening.debit += x.debit; opening.credit += x.credit; } else if (x.date <= to) rows.push({ ...x, balance: bal }); });
    const open = opening.debit - opening.credit;
    return { open, rows, debit: U.sum(rows, 'debit'), credit: U.sum(rows, 'credit'), close: open + U.sum(rows, 'debit') - U.sum(rows, 'credit') };
  }

  return { statement, lineCalc, totals, receivables, recInv, recOB, paidOf, allocsOf, creditNotesOf, invoiceStatus, STATUS, badge, invoiceBadge,
    unallocated, customerCredit, customerSummary, invoiceDebtSummary, AGING, agingBucket, agingTable, autoAllocate, validPayment };
})();
