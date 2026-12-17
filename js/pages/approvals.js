/* Persetujuan direktur: antrean permintaan penerbitan faktur besar dan pembatalan transaksi */
'use strict';
(() => {
  const e = U.esc;
  const ST = { menunggu: ['Menunggu', 'b-belum'], disetujui: ['Disetujui', 'b-lunas'], ditolak: ['Ditolak', 'b-lewat'], ditarik: ['Ditarik', 'b-draf'] };
  const badge = (a) => UI.pill(ST[a.status][0], ST[a.status][1]);
  const refLink = (a) => a.kind === 'batal_bayar' ? `#/pembayaran/${a.refId}` : `#/faktur/${a.refId}`;
  const wd = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: U.TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)); // tanggal WITA
  const pendingCount = () => (DB.s.settings.approval || {}).enabled || DB.s.approvals.length ? DB.s.approvals.filter(a => a.status === 'menunggu').length : 0;

  // Kotak status persetujuan di halaman faktur/pembayaran
  function box(refId) {
    const list = DB.s.approvals.filter(a => a.refId === refId).sort(U.by('requestedAt', -1));
    const a = list[0];
    if (!a) return '';
    const me = Auth.user();
    if (a.status === 'menunggu') {
      const acts = [];
      if (Svc.isApprover()) acts.push(`<button class="btn sm primary" data-ap="ok" data-id="${a.id}">${a.kind === 'terbit' ? 'Setujui & terbitkan' : 'Setujui pembatalan'}</button>`, `<button class="btn sm danger" data-ap="no" data-id="${a.id}">Tolak</button>`);
      if (a.requestedBy === me.username) acts.push(`<button class="btn sm" data-ap="wd" data-id="${a.id}">Tarik permintaan</button>`);
      return `<div class="alert warn approval-box"><div><b>Menunggu persetujuan direktur</b> — ${e(Svc.AP_KIND[a.kind])}<div class="small">Diajukan ${e(a.requestedName || a.requestedBy)}, ${U.fmtDT(a.requestedAt)} · ${e(a.reasons.join('; '))}${a.note ? ` · “${e(a.note)}”` : ''}</div></div>
        ${acts.length ? `<div class="ap-acts">${acts.join('')}</div>` : ''}</div>`;
    }
    if (a.status === 'ditolak') return `<div class="alert danger"><b>Permintaan ${e(Svc.AP_KIND[a.kind].toLowerCase())} ditolak</b> oleh ${e(a.decidedName || a.decidedBy)}, ${U.fmtDT(a.decidedAt)}.${a.decisionNote ? ` Alasan: ${e(a.decisionNote)}` : ''}</div>`;
    if (a.status === 'disetujui') return `<div class="alert info">${e(Svc.AP_KIND[a.kind])} disetujui oleh ${e(a.decidedName || a.decidedBy)}, ${U.fmtDT(a.decidedAt)}.</div>`;
    return '';
  }
  async function act(kind, id) {
    try {
      if (kind === 'ok') {
        const a = DB.get('approvals', id);
        const msg = a.kind === 'terbit' ? `Setujui dan terbitkan faktur <b>${e(a.refNo)}</b> senilai <b>${U.rp(a.amount)}</b>? Faktur yang terbit tidak dapat diubah.` : `Setujui ${e(Svc.AP_KIND[a.kind].toLowerCase())} <b>${e(a.refNo)}</b>? Alasan pengaju: ${e(a.note)}`;
        if (!(await U.confirm(msg, 'Setujui', 'Setujui'))) return;
        const r = Svc.decideApproval(id, true);
        U.toast(r.kind === 'terbit' ? `Disetujui — faktur ${r.refNo} terbit` : 'Disetujui — transaksi dibatalkan', 'ok');
      }
      if (kind === 'no') { const why = await UI.ask('Alasan penolakan (akan dilihat pengaju)'); if (!why) return; Svc.decideApproval(id, false, why); U.toast('Permintaan ditolak'); }
      if (kind === 'wd') { if (!(await U.confirm('Tarik permintaan persetujuan ini?'))) return; Svc.withdrawApproval(id); U.toast('Permintaan ditarik'); }
      App.render();
    } catch (err) { U.toast(err.message, 'err'); }
  }
  function bind(el) { U.$$('[data-ap]', el).forEach(b => b.onclick = (ev) => { ev.stopPropagation(); act(b.dataset.ap, b.dataset.id); }); }

  // Notifikasi untuk direktur (antrean) dan pengaju (keputusan 14 hari terakhir)
  function notifs() {
    const out = [], me = Auth.user(); if (!me) return out;
    if (Svc.isApprover()) DB.s.approvals.filter(a => a.status === 'menunggu').forEach(a => out.push({ key: 'AP:' + a.id, cat: 'Persetujuan', stage: 'Menunggu', title: 'Perlu persetujuan Anda', level: 'warn', date: wd(a.requestedAt),
      msg: `${Svc.AP_KIND[a.kind]} ${a.refNo} — ${Svc.custName(a.customerId)} · ${U.rp(a.amount)} (diajukan ${a.requestedName || a.requestedBy})`, link: '#/persetujuan' }));
    const lim = U.addDays(U.today(), -14);
    DB.s.approvals.filter(a => a.requestedBy === me.username && (a.status === 'disetujui' || a.status === 'ditolak') && a.decidedAt && wd(a.decidedAt) >= lim && a.decidedBy !== me.username).forEach(a => out.push({
      key: 'APD:' + a.id, cat: 'Persetujuan', stage: ST[a.status][0], title: a.status === 'disetujui' ? 'Permintaan disetujui' : 'Permintaan ditolak', level: a.status === 'disetujui' ? 'ok' : 'danger', date: wd(a.decidedAt),
      msg: `${Svc.AP_KIND[a.kind]} ${a.refNo} oleh ${a.decidedName || a.decidedBy}${a.decisionNote ? ' — ' + a.decisionNote : ''}`, link: refLink(a) }));
    return out;
  }

  Pages.persetujuan = {
    title: 'Persetujuan',
    pending: pendingCount,
    render(el, _, q) {
      const cfg = DB.s.settings.approval || {};
      let tab = q.tab || 'menunggu';
      const draw = () => {
        const all = DB.s.approvals.slice().sort(U.by('requestedAt', -1));
        const list = all.filter(a => tab === 'semua' || a.status === tab);
        const rule = cfg.enabled ? `Faktur ${U.toInt(cfg.invoiceLimit) > 0 ? `senilai ≥ <b>${U.rp(cfg.invoiceLimit)}</b>` : ''}${U.toInt(cfg.invoiceLimit) > 0 && cfg.discountPct !== '' ? ' atau ' : ''}${cfg.discountPct !== '' ? `berdiskon > <b>${U.num(cfg.discountPct)}%</b>` : ''}${cfg.cancel ? ', serta pembatalan faktur & pembayaran,' : ''} harus disetujui direktur.`
          : 'Persetujuan direktur belum diaktifkan.';
        el.innerHTML = `${UI.head('Persetujuan Direktur', `${all.filter(a => a.status === 'menunggu').length} permintaan menunggu`, Auth.can('settings.manage') ? '<a class="btn" href="#/pengaturan?tab=persetujuan">Atur batas persetujuan</a>' : '')}
          <div class="alert ${cfg.enabled ? 'info' : 'warn'}">${rule} ${Svc.isApprover() ? 'Anda memegang hak persetujuan — permintaan disetujui di sini atau langsung di halaman dokumennya.' : 'Permintaan Anda akan diproses oleh direktur.'}</div>
          <div class="tabs">${[['menunggu', 'Menunggu'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak'], ['semua', 'Semua']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'active' : ''}">${l} (${all.filter(a => k === 'semua' || a.status === k).length})</button>`).join('')}</div>
          <div class="card">${list.length ? list.map(a => `<div class="ap-row">
              <div class="grow"><div><a href="${refLink(a)}" class="bold">${e(a.refNo)}</a> ${badge(a)} <span class="small muted">${e(Svc.AP_KIND[a.kind])}</span></div>
                <div class="small">${e(Svc.custName(a.customerId))} · <b>${U.rp(a.amount)}</b></div>
                <div class="small muted">Diajukan ${e(a.requestedName || a.requestedBy)} · ${U.fmtDT(a.requestedAt)} · ${e(a.reasons.join('; '))}${a.note ? ` · “${e(a.note)}”` : ''}</div>
                ${a.decidedAt && a.status !== 'menunggu' ? `<div class="small muted">${ST[a.status][0]} ${e(a.decidedName || a.decidedBy)} · ${U.fmtDT(a.decidedAt)}${a.decisionNote ? ` · ${e(a.decisionNote)}` : ''}</div>` : ''}</div>
              <div class="ap-acts">${a.status === 'menunggu' ? `${Svc.isApprover() ? `<button class="btn sm primary" data-ap="ok" data-id="${a.id}">Setujui</button><button class="btn sm danger" data-ap="no" data-id="${a.id}">Tolak</button>` : ''}${a.requestedBy === Auth.user().username ? `<button class="btn sm" data-ap="wd" data-id="${a.id}">Tarik</button>` : ''}` : ''}<a class="btn sm" href="${refLink(a)}">Lihat</a></div></div>`).join('')
            : `<div class="empty"><div class="ill">${icon('rcpt', 28)}</div><b>${tab === 'menunggu' ? 'Tidak ada permintaan yang menunggu' : 'Belum ada data'}</b></div>`}</div>`;
        U.$$('[data-t]', el).forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });
        bind(el);
      };
      draw();
    },
  };
  Pages._approval = { box, bind, notifs, pendingCount };
})();
