/* Dasbor utama */
'use strict';
Pages.dasbor = {
  title: 'Dasbor', perm: 'dashboard.view',
  render(el, _, q) {
    const T = U.today();
    const years = [...new Set(DB.s.invoices.filter(i => i.status === 'terbit').map(i => i.date.slice(0, 4)).concat(T.slice(0, 4)))].sort().reverse();
    const f = { year: q.year || '', month: q.month || '', from: q.from || '', to: q.to || '' };
    let from = '0000-01-01', to = '9999-12-31', label = 'semua periode';
    if (f.from || f.to) { from = f.from || from; to = f.to || to; label = `${f.from ? U.d(f.from) : 'awal'} s.d. ${f.to ? U.d(f.to) : 'sekarang'}`; }
    else if (f.year) { from = `${f.year}-${f.month || '01'}-01`; to = f.month ? U.addDays(U.addMonths(from, 1), -1) : `${f.year}-12-31`; label = f.month ? `${U.BULAN[+f.month - 1]} ${f.year}` : `tahun ${f.year}`; }
    const inP = (d) => d >= from && d <= to;
    const sc = Ops.scope(), ok = (x) => Ops.inScope(x, sc);

    const invs = DB.s.invoices.filter(i => i.status === 'terbit' && inP(i.date) && ok(i));
    const obs = DB.s.openingBalances.filter(o => o.status !== 'batal' && inP(o.date) && ok(o));
    const recs = invs.map(i => Calc.recInv(i)).concat(obs.map(o => Calc.recOB(o)));
    const pays = DB.s.payments.filter(p => p.status !== 'batal' && inP(p.date) && ok(p));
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
    const billM = months.map(m => U.sum(DB.s.invoices.filter(i => i.status === 'terbit' && i.date.startsWith(m) && ok(i)), 'total'));
    const payM = months.map(m => U.sum(DB.s.payments.filter(p => p.status !== 'batal' && p.date.startsWith(m) && ok(p)), 'amount'));

    const top = Calc.agingTable().slice(0, 6);
    const near = Calc.receivables(null).filter(r => r.outstanding > 0 && r.dueDate >= T && U.diffDays(r.dueDate, T) <= 14).sort(U.by('dueDate', 1)).slice(0, 7);
    const recent = [
      ...DB.s.invoices.filter(i => i.status !== 'draf').map(i => ({ at: i.issuedAt || i.createdAt, date: i.date, kind: 'Faktur', no: i.no, cust: i.customerId, amount: i.total, link: '#/faktur/' + i.id, st: Calc.invoiceBadge(i) })),
      ...DB.s.payments.map(p => ({ at: p.createdAt, date: p.date, kind: 'Pembayaran', no: p.no, cust: p.customerId, amount: p.amount, link: '#/pembayaran/' + p.id, st: p.status === 'batal' ? Calc.badge('batal') : UI.pill(p.method, 'b-lunas') })),
    ].sort((a, b) => (b.date + b.at > a.date + a.at ? 1 : -1)).slice(0, 8);

    const yOpt = U.opt([{ v: '', l: 'Semua tahun' }].concat(years.map(y => ({ v: y, l: y }))), f.year, 'v', 'l');
    const mOpt = U.opt([{ v: '', l: 'Semua bulan' }].concat(U.BULAN.map((b, i) => ({ v: String(i + 1).padStart(2, '0'), l: b }))), f.month, 'v', 'l');
    // Gambaran saat ini (tidak terpengaruh filter): siapa berutang berapa
    const allRec = Calc.receivables(null).filter(r => r.outstanding > 0);
    const owed = U.sum(allRec, 'outstanding');
    const aging = Calc.agingTable();
    const agT = Object.fromEntries(Calc.AGING.map(a => [a.key, U.sum(aging, a.key)]));
    const lateAll = owed - agT.current;
    const hour = +new Intl.DateTimeFormat('en-US', { timeZone: U.TZ, hour: 'numeric', hourCycle: 'h23' }).format(new Date());
    const greet = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';
    const first = (Auth.user().name || '').split(/\s+/).find(w => !/^(ir|dr|drs|h)\.?$/i.test(w)) || '';
    const AG_COL = ['#5fcf9f', '#e2c25b', '#7fb0ec', '#f2917c', '#c0566a'];
    const sentence = !owed ? `Tidak ada tagihan yang belum dibayar. <span class="okc">Semua faktur sudah lunas.</span>`
      : `Pelanggan masih berutang <b data-count="${owed}">${U.rp(owed)}</b> dari ${allRec.length} faktur. ${lateAll > 0 ? `<span class="late" data-count="${lateAll}">${U.rp(lateAll)}</span> di antaranya sudah lewat jatuh tempo.` : 'Belum ada yang lewat jatuh tempo.'}`;
    const can = (p) => Auth.can(p);
    const qa = [
      can('invoice.draft') && ['#/faktur/baru', 'inv', 'Buat faktur', 'Tagihan baru', true],
      can('payment.record') && ['#/pembayaran?baru=1', 'pay', 'Catat pembayaran', 'Uang yang masuk'],
      ['#/notifikasi', 'bell', 'Kirim pengingat', 'Jatuh tempo & tunggakan'],
      can('customer.add') ? ['#/pelanggan?baru=1', 'users', 'Tambah pelanggan', 'Data pelanggan baru'] : ['#/piutang', 'debt', 'Lihat piutang', 'Utang per pelanggan'],
    ].filter(Boolean);
    const setup = [...(DB.mode === 'folder' ? [[!!DB.s.settings.recoveryHash, 'Buat dan simpan kode pemulihan administrator', '#/pengguna']] : []), [!!DB.s.settings.company.address, 'Lengkapi identitas perusahaan, logo, tanda tangan dan stempel', '#/pengaturan'], [DB.s.bankAccounts.some(b => !b.cash), 'Tambahkan rekening bank perusahaan', '#/pengaturan?tab=bank'], [DB.s.products.length > 0, 'Masukkan daftar barang dan jasa beserta harganya (bisa lewat Impor Excel)', '#/impor'], [DB.s.customers.length > 0, 'Masukkan data pelanggan (bisa lewat Impor Excel)', '#/impor'], [DB.s.openingBalances.length > 0, 'Catat utang lama pelanggan di Saldo Awal Piutang, jika ada', '#/saldo-awal'], [DB.s.users.length > 1, 'Buat akun untuk direktur, keuangan dan operator', '#/pengguna']];
    const setupLeft = setup.filter(x => !x[0]).length;
    el.innerHTML = `
      <section class="hero" aria-label="Ringkasan utang pelanggan">
        <div class="hello">${greet}${first ? ', ' + U.esc(first) : ''}. Hari ini ${U.dLong(T)}.</div>
        <p class="sentence">${sentence}</p>
        ${owed ? `<div class="aging-strip" role="img" aria-label="Umur piutang">${Calc.AGING.map((a, i) => agT[a.key] ? `<div style="width:${agT[a.key] / owed * 100}%;background:${AG_COL[i]}" title="${a.label}: ${U.rp(agT[a.key])}"></div>` : '').join('')}</div>
        <div class="aging-legend">${Calc.AGING.map((a, i) => agT[a.key] ? `<span><i style="background:${AG_COL[i]}"></i>${a.label} <b>${U.short(agT[a.key])}</b></span>` : '').join('')}<a href="#/umur-piutang" style="color:#e2c25b;margin-left:auto">Rincian umur piutang</a></div>` : ''}
      </section>
      <div class="qa">${qa.map(([h, ic, t, sub, main]) => `<a href="${h}" class="${main ? 'main-act' : ''}">${icon(ic, 20)}<div>${t}<small>${sub}</small></div></a>`).join('')}</div>
      ${setupLeft && !DB.s.settings.hideSetup ? `<div class="card" style="margin-bottom:16px;border-left:4px solid var(--gold)"><div class="card-h"><h3>Langkah awal memakai aplikasi</h3>${Auth.can('settings.manage') ? '<button class="btn sm ghost" id="hide-setup" title="Daftar ini hanya panduan, boleh disembunyikan">Sembunyikan</button>' : ''}<span class="small muted" style="margin-left:auto">${setup.length - setupLeft} dari ${setup.length} selesai</span></div><div class="card-b" style="padding-top:4px">
        ${setup.map(([done, t, h]) => `<div class="list-row"><span aria-hidden="true">${done ? '✅' : '⬜'}</span><a class="grow" href="${h}" style="${done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${t}</a></div>`).join('')}</div></div>` : ''}
      <div class="card" style="margin-bottom:16px">
        <div class="card-h" style="flex-wrap:wrap"><h3>Rekap ${U.esc(label)}</h3>
          <div class="toolbar" style="margin:0 0 0 auto;align-items:center">
            <select class="input" id="f-year" aria-label="Tahun">${yOpt}</select><select class="input" id="f-month" aria-label="Bulan">${mOpt}</select>
            <input type="date" class="input" id="f-from" value="${U.esc(f.from)}" aria-label="Dari tanggal" title="Dari tanggal"><input type="date" class="input" id="f-to" value="${U.esc(f.to)}" aria-label="Sampai tanggal" title="Sampai tanggal">
            <button class="btn sm primary" id="f-go">Terapkan</button>${f.year || f.from || f.to ? '<button class="btn sm ghost" id="f-reset">Semua periode</button>' : '<span id="f-reset"></span>'}</div></div>
        <div class="ledger">
          ${[['Total tagihan', totalTagihan, `${invRecs.length} faktur terbit${obs.length ? ' + saldo awal' : ''}`, ''], ['Pembayaran diterima', diterima, `${pays.length} transaksi`, 'ok'], ['Total piutang', piutang, 'Belum dibayar', ''], ['Lewat jatuh tempo', lewat, piutang ? `${Math.round(lewat / piutang * 100)}% dari piutang` : 'Tidak ada', lewat ? 'danger' : ''],
            ['Pelanggan aktif', nCust, 'Terdaftar', '', 'n'], ['Faktur lunas', lunas, 'Selesai dibayar', 'ok', 'n'], ['Faktur belum dibayar', belum, 'Belum ada pembayaran', '', 'n'], ['Faktur dicicil', cicil, 'Dibayar sebagian', '', 'n']]
            .map(([l, v, sub, c, f]) => `<div><div class="lbl">${l}</div><div class="val ${c}" data-count="${v}" data-fmt="${f || 'rp'}">${f ? U.fmtN(v) : U.rp(v)}</div><div class="sub">${sub}</div></div>`).join('')}
        </div></div>
      <div class="grid g2">
        <div class="card"><div class="card-h"><h3>Grafik penagihan bulanan</h3><span class="muted small" style="margin-left:auto">${U.monthLabel(months[0])} – ${U.monthLabel(months[11])}</span></div><div class="card-b"><div class="chart-box"><canvas id="ch-bill"></canvas></div></div></div>
        <div class="card"><div class="card-h"><h3>Grafik penerimaan pembayaran</h3><span class="muted small" style="margin-left:auto">Total ${U.rp(U.sum(payM))}</span></div><div class="card-b"><div class="chart-box"><canvas id="ch-pay"></canvas></div></div></div>
      </div>
      <div class="grid g3" style="margin-top:16px">
        <div class="card"><div class="card-h"><h3>Pelanggan dengan utang terbesar</h3><a class="btn sm ghost" style="margin-left:auto" href="#/piutang">Lihat semua</a></div><div class="card-b" style="padding-top:4px">
          ${top.length ? top.map(r => { const c = DB.get('customers', r.customerId); return `<div class="list-row"><div class="avatar" style="width:34px;height:34px;font-size:12px">${U.initials(c.name)}</div><div class="grow"><a class="t" href="#/pelanggan/${c.id}">${U.esc(c.name)}</a><div class="s">${r.maxLate > 0 ? `<span class="text-danger">Terlambat hingga ${r.maxLate} hari</span>` : 'Belum jatuh tempo'}</div></div><div class="num bold">${U.rp(r.total)}</div></div>`; }).join('') : '<div class="empty"><b>Tidak ada piutang</b>Semua pelanggan sudah melunasi tagihannya.</div>'}</div></div>
        <div class="card"><div class="card-h"><h3>Faktur mendekati jatuh tempo</h3><span class="muted small" style="margin-left:auto">14 hari ke depan</span></div><div class="card-b" style="padding-top:4px">
          ${near.length ? near.map(r => { const dd = U.diffDays(r.dueDate, T); return `<div class="list-row"><div class="grow"><a class="t" href="${r.type === 'INV' ? '#/faktur/' + r.id : '#/saldo-awal'}">${U.esc(r.no)}</a><div class="s">${U.esc(Svc.custName(r.customerId))}</div></div><div style="text-align:right"><div class="num bold">${U.rp(r.outstanding)}</div><span class="badge ${dd <= 3 ? 'b-lewat' : 'b-belum'}">${dd === 0 ? 'Hari ini' : 'H-' + dd}</span></div></div>`; }).join('') : '<div class="empty">Tidak ada faktur yang mendekati jatuh tempo</div>'}</div></div>
        <div class="card"><div class="card-h"><h3>Transaksi terbaru</h3></div><div class="card-b" style="padding-top:4px">
          ${recent.map(r => `<div class="list-row"><div class="grow"><a class="t" href="${r.link}">${U.esc(r.no)}</a><div class="s">${r.kind} · ${U.d(r.date)} · ${U.esc(Svc.custName(r.cust))}</div></div><div style="text-align:right"><div class="num bold ${r.kind === 'Pembayaran' ? 'text-ok' : ''}">${r.kind === 'Pembayaran' ? '+' : ''}${U.rp(r.amount)}</div>${r.st}</div></div>`).join('') || '<div class="empty">Belum ada transaksi</div>'}</div></div>
      </div>`;

    U.countUp(el);
    const go = () => {
      const p = new URLSearchParams();
      const y = U.$('#f-year').value, m = U.$('#f-month').value, fr = U.$('#f-from').value, t = U.$('#f-to').value;
      if (fr || t) { if (fr) p.set('from', fr); if (t) p.set('to', t); } else { if (y) p.set('year', y); if (y && m) p.set('month', m); }
      App.go('#/dasbor' + (p.toString() ? '?' + p : ''));
    };
    const hs = U.$('#hide-setup'); if (hs) hs.onclick = () => { DB.tx(st => { st.settings.hideSetup = true; }); U.toast('Panduan disembunyikan'); App.render(); };
    U.$('#f-go').onclick = go;
    U.$('#f-reset').onclick = () => App.go('#/dasbor');

    const dark = document.documentElement.dataset.theme === 'dark';
    Chart.defaults.color = dark ? '#93a1b8' : '#64748b';
    Chart.defaults.borderColor = dark ? '#22304a' : '#e2e8f0';
    Chart.defaults.font.family = '"Plus Jakarta Sans", system-ui, sans-serif';
    const labels = months.map(U.monthLabel);
    const money = { callbacks: { label: (c) => `${c.dataset.label}: ${U.rp(c.raw)}` } };
    App.chart(U.$('#ch-bill'), { type: 'bar', data: { labels, datasets: [
      { label: 'Tagihan diterbitkan', data: billM, backgroundColor: dark ? '#7fb0ec' : '#0e2747', borderRadius: 6, maxBarThickness: 24 },
      { label: 'Pembayaran diterima', data: payM, backgroundColor: '#c9a227', borderRadius: 6, maxBarThickness: 24 }] },
      options: { maintainAspectRatio: false, animation: U.reduced() ? false : { duration: 900, easing: 'easeOutQuart', delay: (c) => c.type === 'data' && c.mode === 'default' ? c.dataIndex * 45 + c.datasetIndex * 120 : 0 }, plugins: { tooltip: money, legend: { position: 'bottom' } }, scales: { y: { min: 0, suggestedMax: 1000000, ticks: { callback: (v) => U.short(v) } }, x: { grid: { display: false } } } } });
    App.chart(U.$('#ch-pay'), { type: 'line', data: { labels, datasets: [{ label: 'Penerimaan', data: payM, borderColor: '#c9a227', backgroundColor: 'rgba(201,162,39,.15)', fill: true, tension: .3, cubicInterpolationMode: 'monotone', pointRadius: 3, pointBackgroundColor: '#0f2a4a' }] },
      options: { maintainAspectRatio: false, animation: U.reduced() ? false : { duration: 1200, easing: 'easeOutQuart' }, plugins: { tooltip: money, legend: { display: false } }, scales: { y: { min: 0, suggestedMax: 1000000, ticks: { callback: (v) => U.short(v) } }, x: { grid: { display: false } } } } });
  },
};
