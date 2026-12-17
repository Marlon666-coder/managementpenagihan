/* Piutang pelanggan, saldo awal, umur piutang, surat penagihan, rekening koran */
'use strict';
(() => {
  const e = U.esc;

  Pages._statementDoc = (cid) => {
    U.modal({
      title: 'Rekening koran pelanggan', size: 'sm',
      body: `<div class="form-grid"><div class="field"><label>Dari tanggal</label><input class="input" type="date" id="sf" value="${U.today().slice(0, 4)}-01-01"></div><div class="field"><label>Sampai tanggal</label><input class="input" type="date" id="st" value="${U.today()}"></div></div>`,
      buttons: [{ label: 'Batal' }, { label: 'Tampilkan', cls: 'primary', onClick: (m) => {
        const from = U.$('#sf', m).value || '0000-01-01', to = U.$('#st', m).value || U.today();
        const s = Calc.statement(cid, from, to); const c = DB.get('customers', cid);
        setTimeout(() => Docs.report({ title: 'Rekening Koran Pelanggan', subtitle: `${c.name} (${c.code}) · Periode ${U.d(from)} s.d. ${U.d(to)}`,
          summary: [{ label: 'Saldo awal periode', value: U.rpS(s.open) }, { label: 'Total tagihan', value: U.rp(s.debit) }, { label: 'Total pembayaran/koreksi', value: U.rp(s.credit) }, { label: 'Saldo akhir', value: U.rpS(s.close) }],
          columns: [{ key: 'date', label: 'Tanggal', date: true }, { key: 'no', label: 'Nomor' }, { key: 'desc', label: 'Keterangan' }, { key: 'debit', label: 'Debit', num: true, money: true }, { key: 'credit', label: 'Kredit', num: true, money: true }, { key: 'balance', label: 'Saldo', num: true, money: true }],
          rows: [{ date: from, no: '', desc: 'Saldo awal periode', debit: 0, credit: 0, balance: s.open }, ...s.rows], totals: { debit: s.debit, credit: s.credit, balance: s.close } }), 0);
      } }],
    });
  };

  // ================= PIUTANG PELANGGAN =================
  Pages.piutang = {
    title: 'Piutang Pelanggan',
    render(el) {
      const T = U.today();
      const rows = DB.s.customers.map(c => ({ c, S: Calc.customerSummary(c.id) })).filter(x => x.S.totalTagihan > 0 || x.S.credit > 0);
      const tot = { tag: U.sum(rows, x => x.S.totalTagihan), bayar: U.sum(rows, x => x.S.totalBayar + x.S.totalKoreksi), saldo: U.sum(rows, x => x.S.saldo), od: U.sum(rows, x => x.S.overdue), cr: U.sum(rows, x => x.S.credit) };
      el.innerHTML = `${UI.head('Piutang Pelanggan', 'Seluruh kewajiban pelanggan — dihitung dari faktur, saldo awal, pembayaran dan koreksi yang sah', '<button class="btn" id="pdf">Cetak laporan</button>')}
        <div class="grid g4" style="margin-bottom:16px">${UI.kpi('Total tagihan', U.rp(tot.tag))}${UI.kpi('Total dibayar', U.rp(tot.bayar), '', 'ok')}${UI.kpi('Total piutang', U.rp(tot.saldo), `${rows.filter(x => x.S.saldo > 0).length} pelanggan berutang`, 'gold')}${UI.kpi('Lewat jatuh tempo', U.rp(tot.od), '', 'danger')}</div>
        <div class="tabs"><button class="active" data-t="cust">Per pelanggan</button><button data-t="inv">Per faktur</button></div><div id="tab"></div>`;
      const tabs = {
        cust: (box) => UI.dataTable(box, {
          rows: () => rows, search: x => `${x.c.code} ${x.c.name}`, sort: 4, pageSize: 25,
          columns: [
            { label: 'Pelanggan', render: x => `<a class="bold" href="#/pelanggan/${x.c.id}">${e(x.c.name)}</a><div class="small muted">${e(x.c.code)} · ${e(x.c.type)}</div>`, sortVal: x => x.c.name },
            { label: 'Faktur terbuka', num: true, render: x => x.S.recs.filter(r => r.outstanding > 0).length },
            { label: 'Total tagihan', num: true, render: x => U.rp(x.S.totalTagihan), sortVal: x => x.S.totalTagihan },
            { label: 'Dibayar', num: true, render: x => U.rp(x.S.totalBayar + x.S.totalKoreksi), sortVal: x => x.S.totalBayar },
            { label: 'Sisa utang', num: true, render: x => `<b>${U.rp(x.S.saldo)}</b>`, sortVal: x => x.S.saldo },
            { label: 'Lewat jatuh tempo', num: true, render: x => x.S.overdue ? `<span class="text-danger bold">${U.rp(x.S.overdue)}</span>` : '-', sortVal: x => x.S.overdue },
            { label: 'Saldo kredit', num: true, render: x => x.S.credit ? `<span class="text-ok">${U.rp(x.S.credit)}</span>` : '-', sortVal: x => x.S.credit },
            { label: 'Batas kredit', render: x => { if (!x.c.creditLimit) return '-'; const p = Math.round(x.S.saldo / x.c.creditLimit * 100); return `<div style="min-width:90px"><div style="height:6px;background:var(--border);border-radius:9px;overflow:hidden"><div style="height:100%;width:${Math.min(100, p)}%;background:${p > 100 ? 'var(--danger)' : p > 75 ? '#eab308' : 'var(--ok)'}"></div></div><span class="small muted">${p}% dari ${U.short(x.c.creditLimit)}</span></div>`; } },
            { label: '', cls: 'act', render: x => `<button class="btn sm" data-rk="${x.c.id}">Rekening koran</button>` },
          ],
          footer: () => `<tr><td colspan="2">TOTAL</td><td class="num">${U.rp(tot.tag)}</td><td class="num">${U.rp(tot.bayar)}</td><td class="num">${U.rp(tot.saldo)}</td><td class="num">${U.rp(tot.od)}</td><td class="num">${U.rp(tot.cr)}</td><td colspan="2"></td></tr>`,
        }),
        inv: (box) => UI.dataTable(box, {
          rows: () => Calc.receivables(null).filter(r => r.outstanding > 0), search: r => `${r.no} ${Svc.custName(r.customerId)}`, sort: 3, dir: 1, pageSize: 25,
          columns: [
            { label: 'Nomor', render: r => r.type === 'INV' ? `<a class="bold" href="#/faktur/${r.id}">${e(r.no)}</a>` : `<b>${e(r.no)}</b> ${UI.pill('Saldo awal', 'b-draf')}`, sortVal: r => r.no },
            { label: 'Pelanggan', render: r => `<a href="#/pelanggan/${r.customerId}">${e(Svc.custName(r.customerId))}</a>`, sortVal: r => Svc.custName(r.customerId) },
            { label: 'Tanggal', render: r => U.d(r.date), sortVal: r => r.date },
            { label: 'Jatuh tempo', render: r => U.d(r.dueDate), sortVal: r => r.dueDate },
            { label: 'Nilai', num: true, render: r => U.rp(r.total), sortVal: r => r.total },
            { label: 'Dibayar', num: true, render: r => U.rp(r.paid + r.cn) },
            { label: 'Sisa', num: true, render: r => `<b>${U.rp(r.outstanding)}</b>`, sortVal: r => r.outstanding },
            { label: 'Umur', render: r => { const late = U.diffDays(T, r.dueDate); const a = Calc.AGING.find(x => x.key === Calc.agingBucket(r.dueDate)); return `<span class="badge ${a.cls}">${late > 0 ? late + ' hari' : 'Belum jatuh tempo'}</span>`; }, sortVal: r => U.diffDays(T, r.dueDate) },
          ],
          footer: (rs) => `<tr><td colspan="4">TOTAL</td><td class="num">${U.rp(U.sum(rs, 'total'))}</td><td class="num">${U.rp(U.sum(rs, r => r.paid + r.cn))}</td><td class="num">${U.rp(U.sum(rs, 'outstanding'))}</td><td></td></tr>`,
        }),
      };
      const show = (t) => { U.$$('.tabs button', el).forEach(b => b.classList.toggle('active', b.dataset.t === t)); tabs[t](U.$('#tab')); };
      U.$$('.tabs button', el).forEach(b => b.onclick = () => show(b.dataset.t));
      show('cust');
      el.onclick = (ev) => { const b = ev.target.closest('[data-rk]'); if (b) Pages._statementDoc(b.dataset.rk); };
      U.$('#pdf').onclick = () => Docs.report(Reports.run('piutang_semua', {}));
    },
  };

  // ================= SALDO AWAL PIUTANG =================
  function obForm(o = {}, onSaved) {
    U.modal({
      title: o.id ? `Ubah saldo awal — ${o.no}` : 'Tambah saldo awal piutang', size: 'lg',
      body: `<p class="muted" style="margin-top:0">Untuk utang pelanggan sebelum aplikasi digunakan, tanpa membuat ulang faktur lama. Saldo awal langsung masuk buku piutang dan dapat dibayar bertahap.</p>
        <form class="form-grid">
        <div class="field full"><label>Pelanggan <span class="req">*</span></label><select class="input" name="customerId">${UI.custOptions(o.customerId)}</select></div>
        <div class="field"><label>Tanggal saldo awal</label><input class="input" type="date" name="date" value="${e(o.date || U.today())}"></div>
        <div class="field"><label>Nomor faktur lama</label><input class="input" name="oldInvoiceNo" value="${e(o.oldInvoiceNo || '')}"></div>
        ${UI.scopeFields(o)}
        <div class="field"><label>Nominal utang <span class="req">*</span></label><input class="input" name="amount" data-money value="${e(o.amount || 0)}"></div>
        <div class="field"><label>Jatuh tempo</label><input class="input" type="date" name="dueDate" value="${e(o.dueDate || '')}"></div>
        <div class="field full"><label>Keterangan asal utang</label><textarea class="input" name="note">${e(o.note || '')}</textarea></div>
        <div class="field full"><label>Lampiran bukti transaksi sebelumnya (maks. 2 MB)</label><input class="input" type="file" id="att" accept="image/*,.pdf">${o.attachment ? `<span class="hint">Saat ini: ${e(o.attachment.name)}</span>` : ''}</div></form>`,
      onOpen: (m) => { U.bindMoney(m); UI.bindScope(m); },
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: async (m) => { const d = U.formData(U.$('form', m)); if (!d.dueDate) d.dueDate = d.date; const f = U.$('#att', m).files[0]; if (f) d.attachment = await U.fileToDataURL(f); Svc.saveOpeningBalance(d, o.id); U.toast('Saldo awal tersimpan', 'ok'); onSaved(); } }],
    });
  }
  Pages['saldo-awal'] = {
    title: 'Saldo Awal Piutang',
    render(el) {
      const can = Auth.can('invoice.issue');
      el.innerHTML = UI.head('Saldo Awal Piutang', 'Pencatatan utang pelanggan sebelum aplikasi digunakan', can ? '<button class="btn primary" id="add">+ Tambah saldo awal</button>' : '') + '<div id="dt"></div>';
      const dt = UI.dataTable(U.$('#dt'), {
        rows: () => DB.s.openingBalances.map(o => ({ o, r: Calc.recOB(o) })), search: x => `${x.o.no} ${x.o.oldInvoiceNo} ${Svc.custName(x.o.customerId)} ${x.o.note}`, sort: 1,
        columns: [
          { label: 'Nomor', render: x => `<b>${e(x.o.no)}</b><div class="small muted">Faktur lama: ${e(x.o.oldInvoiceNo || '-')}</div>`, sortVal: x => x.o.no },
          { label: 'Tanggal', render: x => U.d(x.o.date), sortVal: x => x.o.date },
          { label: 'Pelanggan', render: x => `<a href="#/pelanggan/${x.o.customerId}">${e(Svc.custName(x.o.customerId))}</a>` },
          { label: 'Keterangan', render: x => `<span class="small">${e(x.o.note || '-')}</span>` },
          { label: 'Jatuh tempo', render: x => U.d(x.o.dueDate) },
          { label: 'Nominal', num: true, render: x => U.rp(x.o.amount), sortVal: x => x.o.amount },
          { label: 'Dibayar', num: true, render: x => U.rp(x.r.paid + x.r.cn) },
          { label: 'Sisa', num: true, render: x => x.o.status === 'batal' ? '-' : `<b>${U.rp(x.r.outstanding)}</b>` },
          { label: 'Status', render: x => x.o.status === 'batal' ? Calc.badge('batal') : x.r.outstanding <= 0 ? Calc.badge('lunas') : x.r.paid ? Calc.badge('sebagian') : Calc.badge(x.o.dueDate < U.today() ? 'lewat' : 'belum') },
          { label: '', cls: 'act', render: x => `${x.o.attachment ? `<button class="btn sm" data-att="${x.o.id}">📎</button> ` : ''}${x.o.status !== 'batal' && can ? `<button class="btn sm" data-edit="${x.o.id}">Ubah</button> ` : ''}${x.o.status !== 'batal' && x.r.outstanding > 0 && Auth.can('payment.record') ? `<a class="btn sm gold" href="#/pembayaran?baru=1&pelanggan=${x.o.customerId}">Bayar</a> ` : ''}${x.o.status !== 'batal' && Auth.can('trx.cancel') ? `<button class="btn sm danger" data-cx="${x.o.id}">Batalkan</button>` : ''}` },
        ],
        footer: rs => { const v = rs.filter(x => x.o.status !== 'batal'); return `<tr><td colspan="5">TOTAL</td><td class="num">${U.rp(U.sum(v, x => x.o.amount))}</td><td class="num">${U.rp(U.sum(v, x => x.r.paid + x.r.cn))}</td><td class="num">${U.rp(U.sum(v, x => x.r.outstanding))}</td><td colspan="2"></td></tr>`; },
      });
      el.onclick = async (ev) => {
        const b = ev.target.closest('[data-edit],[data-cx],[data-att]'); if (!b) return;
        const o = DB.get('openingBalances', b.dataset.edit || b.dataset.cx || b.dataset.att);
        if (b.dataset.att) U.openAttachment(o.attachment);
        if (b.dataset.edit) obForm(o, dt.redraw);
        if (b.dataset.cx) { const why = await UI.ask(`Alasan pembatalan saldo awal ${e(o.no)}`); if (why) { try { Svc.cancelOpeningBalance(o.id, why); dt.redraw(); U.toast('Saldo awal dibatalkan'); } catch (err) { U.toast(err.message, 'err'); } } }
      };
      const add = U.$('#add'); if (add) add.onclick = () => obForm({}, dt.redraw);
    },
  };

  // ================= UMUR PIUTANG =================
  Pages['umur-piutang'] = {
    title: 'Umur Piutang',
    render(el, _, q) {
      const asOf = q.per || U.today();
      const tbl = Calc.agingTable(asOf);
      const tot = { current: 0, d30: 0, d60: 0, d90: 0, d90p: 0, total: 0 };
      tbl.forEach(r => Object.keys(tot).forEach(k => tot[k] += r[k]));
      el.innerHTML = `${UI.head('Umur Piutang', 'Monitoring keterlambatan pembayaran berdasarkan tanggal jatuh tempo setiap faktur yang belum lunas', `<input type="date" class="input" id="per" value="${asOf}" style="width:auto"><button class="btn" id="pdf">Cetak laporan</button>`)}
        <div class="grid" style="grid-template-columns:repeat(5,minmax(0,1fr));margin-bottom:16px">${Calc.AGING.map(a => `<div class="card kpi"><div class="lbl">${a.label}</div><div class="val" style="font-size:18px">${U.rp(tot[a.key])}</div><div class="sub"><span class="badge ${a.cls}">${a.ind}</span> ${tot.total ? Math.round(tot[a.key] / tot.total * 100) : 0}%</div></div>`).join('')}</div>
        <div class="card"><div class="card-b"><div style="display:flex;height:14px;border-radius:99px;overflow:hidden;background:var(--border)">${Calc.AGING.map((a, i) => `<div title="${a.label}" style="width:${tot.total ? tot[a.key] / tot.total * 100 : 0}%;background:${['#16a34a', '#eab308', '#3b82f6', '#ef4444', '#334155'][i]}"></div>`).join('')}</div></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Pelanggan</th>${Calc.AGING.map(a => `<th class="num">${a.label}</th>`).join('')}<th class="num">Total</th><th>Indikator</th><th></th></tr></thead><tbody>
          ${tbl.map(r => { const c = DB.get('customers', r.customerId); const worst = [...Calc.AGING].reverse().find(a => r[a.key] > 0); return `<tr><td><a class="bold" href="#/pelanggan/${c.id}">${e(c.name)}</a><div class="small muted">Terlambat maks. ${Math.max(0, r.maxLate)} hari</div></td>${Calc.AGING.map(a => `<td class="num">${r[a.key] ? U.rp(r[a.key]) : '-'}</td>`).join('')}<td class="num bold">${U.rp(r.total)}</td><td><span class="badge ${worst.cls}">${worst.ind}</span></td>
            <td class="act">${worst.key !== 'current' && Auth.can('invoice.draft') ? `<a class="btn sm" href="#/surat-penagihan?baru=${c.id}">Surat penagihan</a>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">Tidak ada piutang</td></tr>'}</tbody>
          <tfoot><tr><td>TOTAL</td>${Calc.AGING.map(a => `<td class="num">${U.rp(tot[a.key])}</td>`).join('')}<td class="num">${U.rp(tot.total)}</td><td colspan="2"></td></tr></tfoot></table></div></div>`;
      U.$('#per').onchange = (ev) => App.go('#/umur-piutang?per=' + ev.target.value);
      U.$('#pdf').onclick = () => Docs.report(Reports.run('umur', { asOf }));
    },
  };

  // ================= SURAT PENAGIHAN =================
  function dunningForm(cid, onSaved) {
    const suggest = (id) => { const n = DB.s.dunning.filter(d => d.customerId === id && U.diffDays(U.today(), d.date) <= 60).length; return ['Surat Penagihan I', 'Surat Penagihan II', 'Surat Penagihan III'][Math.min(2, n)]; };
    U.modal({
      title: 'Buat surat penagihan tunggakan', size: 'lg',
      body: `<form class="form-grid"><div class="field full"><label>Pelanggan <span class="req">*</span></label><select class="input" name="customerId" id="dc">${UI.custOptions(cid)}</select></div>
        <div class="field"><label>Tanggal surat</label><input class="input" type="date" name="date" value="${U.today()}"></div>
        <div class="field"><label>Tingkat surat</label><select class="input" name="level" id="dl">${U.opt(['Surat Penagihan I', 'Surat Penagihan II', 'Surat Penagihan III'], cid ? suggest(cid) : 'Surat Penagihan I')}</select></div>
        <div class="field"><label>Batas waktu pembayaran</label><input class="input" type="date" name="deadline" value="${U.addDays(U.today(), 7)}"></div>
        <div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="onlyOverdue" checked> Hanya faktur yang lewat jatuh tempo</label></div>
        <div class="field full"><label>Catatan tambahan</label><textarea class="input" name="note"></textarea></div></form><div id="dprev"></div>`,
      onOpen: (m) => {
        const dc = U.$('#dc', m);
        const prev = () => { const rs = Calc.receivables(dc.value).filter(r => r.outstanding > 0); U.$('#dprev', m).innerHTML = dc.value ? `<div class="alert info" style="margin-top:12px">${rs.length} faktur terbuka · total ${U.rp(U.sum(rs, 'outstanding'))} · lewat jatuh tempo ${U.rp(U.sum(rs.filter(r => r.dueDate < U.today()), 'outstanding'))}</div>` : ''; };
        dc.onchange = () => { U.$('#dl', m).value = suggest(dc.value); prev(); }; prev();
      },
      buttons: [{ label: 'Batal' }, { label: 'Buat surat', cls: 'primary', onClick: (m) => { const sp = Svc.createDunning(U.formData(U.$('form', m))); U.toast(`Surat ${sp.no} dibuat`, 'ok'); onSaved(); setTimeout(() => Docs.dunning(sp), 0); } }],
    });
  }
  Pages['surat-penagihan'] = {
    title: 'Surat Penagihan',
    render(el, _, q) {
      const can = Auth.can('invoice.draft');
      el.innerHTML = UI.head('Surat Penagihan', 'Pembuatan surat penagihan tunggakan (SP I, II, III)', can ? '<button class="btn primary" id="add">+ Buat surat penagihan</button>' : '') + '<div id="dt"></div>';
      const dt = UI.dataTable(U.$('#dt'), {
        rows: () => DB.s.dunning.slice(), search: s => `${s.no} ${Svc.custName(s.customerId)} ${s.level}`, sort: 1,
        columns: [
          { label: 'Nomor', render: s => `<b>${e(s.no)}</b>` , sortVal: s => s.no },
          { label: 'Tanggal', render: s => U.d(s.date), sortVal: s => s.date + s.no },
          { label: 'Pelanggan', render: s => `<a href="#/pelanggan/${s.customerId}">${e(Svc.custName(s.customerId))}</a>` },
          { label: 'Tingkat', render: s => UI.pill(s.level, s.level.endsWith('III') ? 'b-batal' : s.level.endsWith('II') ? 'b-lewat' : 'b-belum') },
          { label: 'Faktur', num: true, render: s => s.items.length },
          { label: 'Total tunggakan', num: true, render: s => `<b>${U.rp(s.total)}</b>` },
          { label: 'Batas bayar', render: s => U.d(s.deadline) },
          { label: 'Sisa utang kini', num: true, render: s => U.rp(Calc.customerSummary(s.customerId).saldo) },
          { label: '', cls: 'act', render: s => `<button class="btn sm primary" data-pdf="${s.id}">Cetak / kirim</button>` },
        ],
        empty: 'Belum ada surat penagihan',
      });
      el.onclick = (ev) => { const b = ev.target.closest('[data-pdf]'); if (b) Docs.dunning(DB.get('dunning', b.dataset.pdf)); };
      const add = U.$('#add'); if (add) add.onclick = () => dunningForm('', dt.redraw);
      if (q.baru && can) { dunningForm(q.baru, dt.redraw); history.replaceState(null, '', '#/surat-penagihan'); }
    },
  };
})();
