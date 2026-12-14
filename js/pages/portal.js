/* Portal pelanggan (mode online): pelanggan melihat tagihannya sendiri lewat tautan rahasia, tanpa login */
'use strict';
Pages.portal = {
  title: 'Portal Pelanggan',
  async render(el, q) {
    const e = U.esc;
    document.documentElement.dataset.theme = 'light';
    el.innerHTML = '<div class="empty" style="padding-top:20vh"><b>Memuat tagihan…</b></div>';
    if (typeof Cloud === 'undefined' || !Cloud.configured()) { el.innerHTML = '<div class="card" style="margin-top:40px"><div class="empty"><b>Portal belum tersedia</b>Aplikasi belum tersambung ke server online.</div></div>'; return; }
    let d;
    try { d = await Cloud.portal(q.t || ''); } catch (err) { el.innerHTML = `<div class="card" style="margin-top:40px"><div class="empty"><b>Tidak dapat memuat tagihan</b>${e(err.message)}</div></div>`; return; }
    if (!d) { el.innerHTML = '<div class="card" style="margin-top:40px"><div class="empty"><b>Tautan tidak berlaku</b>Tautan portal tidak ditemukan atau sudah diganti. Hubungi kami untuk tautan terbaru.</div></div>'; return; }
    const items = d.items.map(x => ({ ...x, rest: Math.max(0, x.total - x.paid) }));
    const open = items.filter(x => x.rest > 0);
    const owed = U.sum(open, 'rest'), T = U.today();
    const late = U.sum(open.filter(x => x.dueDate < T), 'rest');
    const co = d.company || {};
    const waText = `Halo ${co.name || ''}, saya ${d.customer.pic || d.customer.name} (${d.customer.code}). Saya ingin konfirmasi pembayaran tagihan.`;
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;margin:18px 0 16px"><div class="brand-mark"><div class="logo">${co.logo ? `<img src="${co.logo}" alt="">` : 'M'}</div><div style="color:var(--ink)">${e(co.name || '')}</div></div><span class="muted small" style="margin-left:auto">Per ${U.dLong(T)}</span></div>
      <section class="hero"><div class="hello">Halo, ${e(d.customer.pic || d.customer.name)}</div>
        <p class="sentence">${owed ? `Total tagihan Anda yang belum dibayar <b data-count="${owed}">${U.rp(owed)}</b> dari ${open.length} faktur.${late ? ` <span class="late">${U.rp(late)}</span> sudah lewat jatuh tempo.` : ''}` : '<span class="okc">Terima kasih, semua tagihan Anda sudah lunas.</span>'}</p>
        <div class="aging-legend"><span>${e(d.customer.name)} · ${e(d.customer.code)}</span></div></section>
      <div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Rincian tagihan</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Nomor faktur</th><th>Tanggal</th><th>Jatuh tempo</th><th class="num">Nilai</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Status</th></tr></thead><tbody>
        ${items.sort((a, b) => (b.rest - a.rest) || (a.dueDate > b.dueDate ? 1 : -1)).map(x => `<tr><td><b>${e(x.no)}</b>${x.period ? `<div class="small muted">${e(x.period)}</div>` : ''}</td><td>${U.d(x.date)}</td><td>${U.d(x.dueDate)}</td><td class="num">${U.rp(x.total)}</td><td class="num">${U.rp(x.paid)}</td><td class="num bold">${U.rp(x.rest)}</td>
          <td>${x.rest <= 0 ? Calc.badge('lunas') : x.dueDate < T ? Calc.badge('lewat') : x.paid > 0 ? Calc.badge('sebagian') : Calc.badge('belum')}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">Belum ada tagihan</td></tr>'}</tbody>
        <tfoot><tr><td colspan="3">TOTAL</td><td class="num">${U.rp(U.sum(items, 'total'))}</td><td class="num">${U.rp(U.sum(items, 'paid'))}</td><td class="num">${U.rp(owed)}</td><td></td></tr></tfoot></table></div></div>
      ${d.banks.length ? `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Pembayaran dapat ditransfer ke</h3></div><div class="card-b">${d.banks.map(b => `<div class="list-row"><div class="grow"><span class="t">${e(b.bank)} ${e(b.number)}</span><div class="s">a.n. ${e(b.holder)}</div></div></div>`).join('')}<p class="hint">Cantumkan nomor faktur pada berita transfer.</p></div></div>` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:30px">${co.whatsapp ? `<a class="btn gold" target="_blank" rel="noopener" href="https://wa.me/${U.waNumber(co.whatsapp)}?text=${encodeURIComponent(waText)}">Hubungi lewat WhatsApp</a>` : ''}${co.email ? `<a class="btn" href="mailto:${e(co.email)}">Kirim email</a>` : ''}${co.phone ? `<span class="muted small" style="align-self:center">Telp. ${e(co.phone)}</span>` : ''}</div>`;
    U.countUp(el);
  },
};
