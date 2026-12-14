/* Dasbor utama */
'use strict';
Pages.dasbor = {
  title: 'Dasbor', perm: 'dashboard.view',
  render(el, _, q) {
    const T = U.today();
    const years = [...new Set(DB.s.invoices.filter(i => i.status === 'terbit').map(i => i.date.slice(0, 4)).concat(T.slice(0, 4)))].sort().reverse();
    const f = { year: q.year || '', month: q.month || '', from: q.from || '', to: q.to || '' };
    let from = '0000-01-01', to = '9999-12-31', label = 'Semua periode';
    if (f.from || f.to) { from = f.from || from; to = f.to || to; label = `${f.from ? U.d(f.from) : 'awal'} s.d. ${f.to ? U.d(f.to) : 'sekarang'}`; }
    else if (f.year) { from = `${f.year}-${f.month || '01'}-01`; to = f.month ? U.addDays(U.addMonths(from, 1), -1) : `${f.year}-12-31`; label = f.month ? `${U.BULAN[+f.month - 1]} ${f.year}` : `Tahun ${f.year}`; }
    const inP = (d) => d >= from && d <= to;

    const invs = DB.s.invoices.filter(i => i.status === 'terbit' && inP(i.date));
    const obs = DB.s.openingBalances.filter(o => o.status !== 'batal' && inP(o.date));
    const recs = invs.map(i => Calc.recInv(i)).concat(obs.map(o => Calc.recOB(o)));
    const pays = DB.s.payments.filter(p => p.status !== 'batal' && inP(p.date));
    const totalTagihan = U.sum(recs, 'total');
    const diterima = U.sum(pays, 'amount');
    const piutang = U.sum(recs, 'outstanding');
    const lewat = U.sum(recs.filter(r => r.outstanding > 0 && r.dueDate < T), 'outstanding');
    const invRecs = recs.filter(r => r.type === 'INV');
    const lunas = invRecs.filter(r => r.outstanding <= 0).length;
    const cicil = invRecs.filter(r => r.outstanding > 0 && r.paid + r.cn > 0).length;
    const belum = invRecs.filter(r => r.outstanding > 0 && r.paid + r.cn === 0).length;
    const nCust = DB.s.customers.filter(c => c.status === 'Aktif').length;

    // Data grafik: 12 bulan
    let endM = (to === '9999-12-31' ? T : (to > T ? T : to)).slice(0, 7);
    if (f.year && !f.month && !f.from && !f.to) endM = `${f.year}-12` > T.slice(0, 7) ? T.slice(0, 7) : `${f.year}-12`;
    const months = []; for (let k = 11; k >= 0; k--) months.push(U.addMonths(endM + '-01', -k).slice(0, 7));
    const billM = months.map(m => U.sum(DB.s.invoices.filter(i => i.status === 'terbit' && i.date.startsWith(m)), 'total'));
    const payM = months.map(m => U.sum(DB.s.payments.filter(p => p.status !== 'batal' && p.date.startsWith(m)), 'amount'));

    const top = Calc.agingTable().slice(0, 6);
    const near = Calc.receivables(null).filter(r => r.outstanding > 0 && r.dueDate >= T && U.diffDays(r.dueDate, T) <= 14).sort(U.by('dueDate', 1)).slice(0, 7);
    const recent = [
      ...DB.s.invoices.filter(i => i.status !== 'draf').map(i => ({ at: i.issuedAt || i.createdAt, date: i.date, kind: 'Faktur', no: i.no, cust: i.customerId, amount: i.total, link: '#/faktur/' + i.id, st: Calc.invoiceBadge(i) })),
      ...DB.s.payments.map(p => ({ at: p.createdAt, date: p.date, kind: 'Pembayaran', no: p.no, cust: p.customerId, amount: p.amount, link: '#/pembayaran/' + p.id, st: p.status === 'batal' ? Calc.badge('batal') : UI.pill(p.method, 'b-lunas') })),
    ].sort((a, b) => (b.date + b.at > a.date + a.at ? 1 : -1)).slice(0, 8);

    const yOpt = U.opt([{ v: '', l: 'Semua tahun' }].concat(years.map(y => ({ v: y, l: y }))), f.year, 'v', 'l');
    const mOpt = U.opt([{ v: '', l: 'Semua bulan' }].concat(U.BULAN.map((b, i) => ({ v: String(i + 1).padStart(2, '0'), l: b }))), f.month, 'v', 'l');
    el.innerHTML = `${UI.head('Dasbor Penagihan', `Kondisi penagihan ${U.esc(DB.s.settings.company.name)} — <b>${U.esc(label)}</b>`,
      Auth.can('invoice.draft') ? `<a class="btn primary" href="#/faktur/baru">+ Faktur baru</a>${Auth.can('payment.record') ? '<a class="btn gold" href="#/pembayaran?baru=1">+ Catat pembayaran</a>' : ''}` : '')}
      ${!DB.s.customers.length || !DB.s.products.length || !DB.s.settings.company.address || !DB.s.bankAccounts.some(b => !b.cash) || (DB.mode === 'folder' && !DB.s.settings.recoveryHash) ? `<div class="card" style="margin-bottom:16px;border-left:4px solid var(--gold)"><div class="card-b"><h3 style="margin:0 0 8px">Langkah awal memakai aplikasi</h3>
        ${[...(DB.mode === 'folder' ? [[!!DB.s.settings.recoveryHash, 'Buat & simpan kode pemulihan administrator', '#/pengguna']] : []), [!!DB.s.settings.company.address, 'Lengkapi identitas perusahaan, logo, tanda tangan & stempel', '#/pengaturan'], [DB.s.bankAccounts.some(b => !b.cash), 'Tambahkan rekening bank perusahaan', '#/pengaturan?tab=bank'], [DB.s.products.length > 0, 'Masukkan daftar barang & jasa beserta harganya (bisa lewat Impor Excel)', '#/impor'], [DB.s.customers.length > 0, 'Masukkan data pelanggan (bisa lewat Impor Excel)', '#/impor'], [DB.s.openingBalances.length > 0, 'Catat utang lama pelanggan di Saldo Awal Piutang (jika ada)', '#/saldo-awal'], [DB.s.users.length > 1, 'Buat akun untuk direktur, keuangan & operator', '#/pengguna']]
          .map(([done, t, h]) => `<div class="list-row"><span>${done ? '✅' : '⬜'}</span><a class="grow" href="${h}" style="${done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${t}</a></div>`).join('')}</div></div>` : ''}
      <div class="card" style="padding:12px 14px;margin-bottom:16px"><div class="toolbar" style="margin:0">
        <div class="field"><label>Tahun</label><select class="input" id="f-year">${yOpt}</select></div>
        <div class="field"><label>Bulan</label><select class="input" id="f-month">${mOpt}</select></div>
        <div class="field"><label>Dari tanggal</label><input type="date" class="input" id="f-from" value="${U.esc(f.from)}"></div>
        <div class="field"><label>Sampai tanggal</label><input type="date" class="input" id="f-to" value="${U.esc(f.to)}"></div>
        <button class="btn primary" id="f-go">Terapkan</button><button class="btn ghost" id="f-reset">Atur ulang</button></div></div>
      <div class="grid g4">
        ${UI.kpi('Total tagihan', U.rp(totalTagihan), `${invRecs.length} faktur terbit${obs.length ? ' + saldo awal' : ''}`, '')}
        ${UI.kpi('Pembayaran diterima', U.rp(diterima), `${pays.length} transaksi pembayaran`, 'ok')}
        ${UI.kpi('Total piutang', U.rp(piutang), 'Sisa tagihan belum dibayar', 'gold')}
        ${UI.kpi('Lewat jatuh tempo', U.rp(lewat), piutang ? `${Math.round(lewat / piutang * 100)}% dari total piutang` : '-', 'danger')}
        ${UI.kpi('Total pelanggan', U.fmtN(nCust), 'Pelanggan aktif', 'info')}
        ${UI.kpi('Faktur lunas', U.fmtN(lunas), '', 'ok')}
        ${UI.kpi('Faktur belum lunas', U.fmtN(belum), 'Belum ada pembayaran', 'warn')}
        ${UI.kpi('Faktur dicicil', U.fmtN(cicil), 'Dibayar sebagian', 'info')}
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card"><div class="card-h"><h3>Grafik penagihan bulanan</h3><span class="muted small" style="margin-left:auto">${U.monthLabel(months[0])} – ${U.monthLabel(months[11])}</span></div><div class="card-b"><div class="chart-box"><canvas id="ch-bill"></canvas></div></div></div>
        <div class="card"><div class="card-h"><h3>Grafik penerimaan pembayaran</h3><span class="muted small" style="margin-left:auto">Total ${U.rp(U.sum(payM))}</span></div><div class="card-b"><div class="chart-box"><canvas id="ch-pay"></canvas></div></div></div>
      </div>
      <div class="grid g3" style="margin-top:16px">
        <div class="card"><div class="card-h"><h3>Pelanggan dengan utang terbesar</h3><a class="btn sm ghost" style="margin-left:auto" href="#/piutang">Semua →</a></div><div class="card-b" style="padding-top:4px">
          ${top.length ? top.map(r => { const c = DB.get('customers', r.customerId); return `<div class="list-row"><div class="avatar" style="width:34px;height:34px;font-size:12px">${U.initials(c.name)}</div><div class="grow"><a class="t" href="#/pelanggan/${c.id}">${U.esc(c.name)}</a><div class="s">${r.maxLate > 0 ? `<span class="text-danger">Terlambat hingga ${r.maxLate} hari</span>` : 'Belum jatuh tempo'}</div></div><div class="num bold">${U.rp(r.total)}</div></div>`; }).join('') : '<div class="empty">Tidak ada piutang 🎉</div>'}</div></div>
        <div class="card"><div class="card-h"><h3>Faktur mendekati jatuh tempo</h3><span class="muted small" style="margin-left:auto">14 hari ke depan</span></div><div class="card-b" style="padding-top:4px">
          ${near.length ? near.map(r => { const dd = U.diffDays(r.dueDate, T); return `<div class="list-row"><div class="grow"><a class="t" href="${r.type === 'INV' ? '#/faktur/' + r.id : '#/saldo-awal'}">${U.esc(r.no)}</a><div class="s">${U.esc(Svc.custName(r.customerId))}</div></div><div style="text-align:right"><div class="num bold">${U.rp(r.outstanding)}</div><span class="badge ${dd <= 3 ? 'b-lewat' : 'b-belum'}">${dd === 0 ? 'Hari ini' : 'H-' + dd}</span></div></div>`; }).join('') : '<div class="empty">Tidak ada faktur yang mendekati jatuh tempo</div>'}</div></div>
        <div class="card"><div class="card-h"><h3>Transaksi terbaru</h3></div><div class="card-b" style="padding-top:4px">
          ${recent.map(r => `<div class="list-row"><div class="grow"><a class="t" href="${r.link}">${U.esc(r.no)}</a><div class="s">${r.kind} · ${U.d(r.date)} · ${U.esc(Svc.custName(r.cust))}</div></div><div style="text-align:right"><div class="num bold ${r.kind === 'Pembayaran' ? 'text-ok' : ''}">${r.kind === 'Pembayaran' ? '+' : ''}${U.rp(r.amount)}</div>${r.st}</div></div>`).join('') || '<div class="empty">Belum ada transaksi</div>'}</div></div>
      </div>`;

    const go = () => {
      const p = new URLSearchParams();
      const y = U.$('#f-year').value, m = U.$('#f-month').value, fr = U.$('#f-from').value, t = U.$('#f-to').value;
      if (fr || t) { if (fr) p.set('from', fr); if (t) p.set('to', t); } else { if (y) p.set('year', y); if (y && m) p.set('month', m); }
      App.go('#/dasbor' + (p.toString() ? '?' + p : ''));
    };
    U.$('#f-go').onclick = go;
    U.$('#f-reset').onclick = () => App.go('#/dasbor');

    const dark = document.documentElement.dataset.theme === 'dark';
    Chart.defaults.color = dark ? '#93a1b8' : '#64748b';
    Chart.defaults.borderColor = dark ? '#22304a' : '#e2e8f0';
    Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
    const labels = months.map(U.monthLabel);
    const money = { callbacks: { label: (c) => `${c.dataset.label}: ${U.rp(c.raw)}` } };
    App.chart(U.$('#ch-bill'), { type: 'bar', data: { labels, datasets: [
      { label: 'Tagihan diterbitkan', data: billM, backgroundColor: dark ? '#3b6ea5' : '#0f2a4a', borderRadius: 5, maxBarThickness: 26 },
      { label: 'Pembayaran diterima', data: payM, backgroundColor: '#c9a227', borderRadius: 5, maxBarThickness: 26 }] },
      options: { maintainAspectRatio: false, plugins: { tooltip: money, legend: { position: 'bottom' } }, scales: { y: { min: 0, suggestedMax: 1000000, ticks: { callback: (v) => U.short(v) } }, x: { grid: { display: false } } } } });
    App.chart(U.$('#ch-pay'), { type: 'line', data: { labels, datasets: [{ label: 'Penerimaan', data: payM, borderColor: '#c9a227', backgroundColor: 'rgba(201,162,39,.15)', fill: true, tension: .35, pointRadius: 3, pointBackgroundColor: '#0f2a4a' }] },
      options: { maintainAspectRatio: false, plugins: { tooltip: money, legend: { display: false } }, scales: { y: { min: 0, suggestedMax: 1000000, ticks: { callback: (v) => U.short(v) } }, x: { grid: { display: false } } } } });
  },
};
