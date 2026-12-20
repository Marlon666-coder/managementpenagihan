/* Dokumen cetak: faktur, kwitansi, surat penawaran, surat penagihan, laporan. A4, bisa dicetak / diunduh PDF / dibagikan */
'use strict';
const Docs = (() => {
  const e = U.esc;
  const loaded = {};
  function loadScript(src, win = window) {
    const key = src + (win === window ? '' : '#f');
    if (win === window && loaded[key]) return loaded[key];
    const p = new Promise((res, rej) => { const s = win.document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Gagal memuat ' + src)); win.document.head.appendChild(s); });
    if (win === window) loaded[key] = p;
    return p;
  }

  // Hash verifikasi sederhana (FNV-1a) untuk kode QR
  function vhash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36).toUpperCase(); }
  // Kode verifikasi = SHA-256 dengan kunci rahasia perusahaan (tersimpan di database) → tidak bisa dipalsukan tanpa database
  const verifyCode = (no, total, date, cust = '') => { const sec = DB.s && DB.s.settings.verifySecret; return sec ? Crypto.sha256(`${sec}|${no}|${total}|${date}|${cust}`).slice(0, 10).toUpperCase() : vhash(`${no}|${total}|${date}|METHA`); };
  const verifyURL = (no, total, date, cust = '') => `${location.href.split('#')[0]}#/verifikasi?no=${encodeURIComponent(no)}&t=${total}&d=${date}&c=${encodeURIComponent(cust)}&h=${verifyCode(no, total, date, cust)}`;
  function qrSVG(text, cell = 2) {
    if (typeof qrcode === 'undefined') return '';
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return `<img class="qrimg" alt="Kode QR verifikasi" src="${q.createDataURL(4, 0)}">`;
  }

  const css = (c) => `
  @page{size:A4;margin:0}
  *{box-sizing:border-box}
  body{margin:0;background:#e5e7eb;font-family:"Plus Jakarta Sans","Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums;color:#1e293b;font-size:11.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .page{width:210mm;min-height:297mm;margin:12px auto;background:#fff;padding:13mm 14mm 12mm;position:relative;overflow:hidden;display:flex;flex-direction:column}
  .page.land{width:297mm;min-height:210mm}
  @media print{body{background:#fff}.page{margin:0;box-shadow:none;page-break-after:always}}
  .kop{display:flex;gap:14px;align-items:center;padding-bottom:10px;border-bottom:3px solid ${c.primary};position:relative}
  .kop:after{content:"";position:absolute;left:0;right:0;bottom:-6px;height:1.5px;background:${c.accent}}
  .logo{width:96px;height:64px;display:flex;align-items:center;justify-content:center;flex:none}
  .logo img{max-width:100%;max-height:100%;object-fit:contain}
  .co h1{margin:0;font-size:20px;color:${c.primary};letter-spacing:.5px}
  .co .tag{color:${c.accent};font-weight:700;font-size:10.5px;letter-spacing:1px;text-transform:uppercase}
  .co .ad{color:#475569;font-size:10px;line-height:1.45;margin-top:2px}
  .doc-title{margin-left:auto;text-align:right}
  .co{flex:1;min-width:0}
  .doc-title{flex:none;max-width:52%}
  .doc-title h2{margin:0;font-size:19px;color:${c.primary};letter-spacing:1.2px;white-space:nowrap}
  .doc-title .no{font-weight:700;color:${c.accent};font-size:11px;margin-top:2px}
  .sec{margin-top:16px}
  .two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  .box{border:1px solid #e2e8f0;border-radius:8px;padding:9px 11px}
  .box h4{margin:0 0 5px;font-size:9.5px;letter-spacing:1px;text-transform:uppercase;color:${c.accent}}
  .box .big{font-size:13px;font-weight:700;color:${c.primary}}
  .box .di{margin:3px 0 2px}
  .kv{display:grid;grid-template-columns:auto 1fr;gap:2px 10px}
  .kv span:nth-child(odd){color:#64748b}
  table.it{width:100%;border-collapse:collapse;margin-top:14px}
  .it th{background:${c.primary};color:#fff;font-size:9.5px;text-transform:uppercase;letter-spacing:.6px;padding:7px 8px;text-align:left}
  .it th:first-child{border-radius:6px 0 0 0}.it th:last-child{border-radius:0 6px 0 0}
  .it td{padding:7px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top;overflow-wrap:anywhere}
  .it.compact th,.it.compact td{padding:5px 5px;font-size:10px}
  .it tr{page-break-inside:avoid}
  .it tbody tr:nth-child(even) td{background:#f8fafc}
  .it tfoot td{font-weight:700;background:#f1f5f9;border-top:2px solid ${c.primary}}
  .r{text-align:right;white-space:nowrap}.c{text-align:center}
  .sum{width:100%;border-collapse:collapse}
  .sum td{padding:4px 8px}
  .sum .tot td{background:${c.primary};color:#fff;font-weight:800;font-size:13px;padding:8px}
  .sum .acc td{color:${c.primary};font-weight:700}
  .terb{background:#fbf6e6;border-left:4px solid ${c.accent};padding:8px 11px;border-radius:6px;font-style:italic}
  .terb b{font-style:normal;display:block;font-size:9.5px;letter-spacing:1px;text-transform:uppercase;color:${c.accent}}
  .debt{border:1.5px solid ${c.accent};border-radius:8px;overflow:hidden}
  .debt .h{background:${c.accent};color:${c.primary};font-weight:800;padding:5px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase}
  .debt table{width:100%;border-collapse:collapse}.debt td{padding:4px 10px}
  .debt .grand td{background:${c.primary};color:#fff;font-weight:800;font-size:12.5px;padding:7px 10px}
  .sign{display:flex;justify-content:space-between;align-items:flex-end;margin-top:18px;page-break-inside:avoid}
  .sig{text-align:center;min-width:200px;position:relative}
  .sig .space{height:70px;position:relative;display:flex;align-items:center;justify-content:center}
  .sig .space img.ttd{max-height:64px;max-width:170px;position:relative;z-index:2}
  .sig .space img.stp{position:absolute;max-height:80px;opacity:.85;left:10px;z-index:1}
  .sig .nm{font-weight:700;text-decoration:underline;color:${c.primary}}
  .qr{display:flex;gap:9px;align-items:center;font-size:9.5px;color:#64748b;max-width:270px}
  .qr .qrimg{width:78px;height:78px;flex:none;image-rendering:pixelated}
  .foot{margin-top:auto;padding-top:14px}
  .foot .band{background:${c.primary};color:#fff;border-radius:8px;padding:9px 14px;display:flex;justify-content:space-between;gap:10px;font-size:10px;align-items:center}
  .foot .band b{color:${c.accent};font-size:11.5px}
  .foot .legal{font-size:8.5px;color:#94a3b8;text-align:center;margin-top:5px}
  .wm{position:absolute;top:42%;left:50%;transform:translate(-50%,-50%) rotate(-24deg);font-size:96px;font-weight:900;letter-spacing:8px;opacity:.07;color:${c.primary};pointer-events:none;white-space:nowrap}
  .wm.lunas{color:#15803d;opacity:.1}.wm.batal{color:#b91c1c;opacity:.12}
  .letter p{margin:0 0 8px;line-height:1.6}
  .muted{color:#64748b}.small{font-size:10px}.b{font-weight:700}
  .status{display:inline-block;padding:2px 8px;border-radius:99px;font-weight:700;font-size:9.5px;background:#f1f5f9;color:${c.primary}}
  .rk{width:100%;border-collapse:collapse;font-size:10.5px;margin-top:12px}
  .rk th{background:${c.primary};color:#fff;padding:6px 7px;text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.5px}
  .rk td{padding:5px 7px;border-bottom:1px solid #e2e8f0}
  .rk tfoot td{font-weight:700;background:#f1f5f9}
  .rhead{display:flex;justify-content:space-between;align-items:flex-end;margin-top:14px}
  .rhead h2{margin:0;color:${c.primary};font-size:16px}
  `;

  // Identitas perusahaan untuk dokumen yang sedang dibuat (multi perusahaan & cabang)
  let CUR = null;
  const CO = () => (typeof Ops !== 'undefined' ? Ops.companyOf(CUR) : DB.s.settings.company);
  function kop(title, no) {
    const co = CO();
    const logo = co.logo || co.main !== false ? `<img src="${co.logo || U.DEFAULT_LOGO.replace('-sm', '')}" alt="">` : `<div style="width:64px;height:64px;border-radius:12px;background:var(--p,#0f2a4a);color:#c9a227;display:grid;place-items:center;font:800 26px sans-serif">${e((co.code || co.name || 'M').charAt(0))}</div>`;
    return `<div class="kop"><div class="logo">${logo}</div>
      <div class="co"><h1>${e(co.name)}</h1><div class="tag">${e(co.tagline || '')}</div>
      <div class="ad">${e(co.address)}<br>${[co.phone ? 'Telp. ' + e(co.phone) : '', co.whatsapp ? 'WA ' + e(co.whatsapp) : '', e(co.email || ''), e(co.website || '')].filter(Boolean).join(' · ')}${co.npwp || co.nib ? '<br>' : ''}${co.npwp ? 'NPWP ' + e(co.npwp) : ''}${co.nib ? ' · NIB ' + e(co.nib) : ''}${co.branch ? `<br><b>Cabang ${e(co.branch.name)}</b>${co.branch.address ? ': ' + e(co.branch.address) : ''}${co.branch.phone ? ' · Telp. ' + e(co.branch.phone) : ''}` : ''}</div></div>
      ${title ? `<div class="doc-title"><h2>${e(title)}</h2>${no ? `<div class="no">${e(no)}</div>` : ''}</div>` : ''}</div>`;
  }
  function signBlock(date, who, left = '') {
    const co = CO();
    const name = who ? who.name : co.director, title = who ? who.title : (co.directorTitle || 'Direktur');
    return `<div class="sign"><div>${left}</div><div class="sig">${e(co.city || 'Balikpapan')}, ${U.dLong(date)}<br>Hormat kami,<br><b>${e(co.name)}</b>
      <div class="space">${co.stamp ? `<img class="stp" src="${co.stamp}" alt="">` : ''}${co.signature && !who?.noSign ? `<img class="ttd" src="${co.signature}" alt="">` : ''}</div>
      <div class="nm">${e(name)}</div><div class="muted">${e(title)}</div></div></div>`;
  }
  function footer(extra = '') {
    const co = CO();
    return `<div class="foot"><div class="band"><div><b>Terima kasih atas kepercayaan Anda.</b><br>Pertanyaan terkait dokumen ini: ${e(co.phone)} · ${e(co.email)}</div><div class="r">${e(co.website)}</div></div>
      ${extra ? `<div class="legal">${extra}</div>` : ''}</div>`;
  }
  const bankInfo = () => {
    const cid = (CUR && CUR.companyId) || '';
    const all = DB.s.bankAccounts.filter(b => b.active && !b.cash), own = all.filter(b => (b.companyId || '') === cid);
    const list = own.length ? own : (cid ? [] : all);
    return list.length ? `<div class="box"><h4>Informasi Pembayaran</h4>${list.map(b => `<div><b>${e(b.bank)}</b> · ${e(b.number)}<br><span class="muted">a.n. ${e(b.holder)}${b.branch ? ' — ' + e(b.branch) : ''}</span></div>`).join('<div style="height:4px"></div>')}</div>` : '';
  };
  const wrap = (title, pages, land) => `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${e(title)}</title><link rel="stylesheet" href="css/doc-fonts.css"><style>${css(DB.s.settings.docColor)}</style></head><body>${pages.map(p => `<div class="page${land ? ' land' : ''}">${p}</div>`).join('')}</body></html>`;

  // ---------- Faktur ----------
  function invoiceHTML(inv) {
    CUR = inv;
    const c = DB.get('customers', inv.customerId) || {};
    const t = Calc.totals(inv);
    const st = Calc.invoiceStatus(inv);
    const rec = inv.status === 'terbit' ? Calc.recInv(inv) : { paid: 0, cn: 0, outstanding: t.total };
    const ds = Calc.invoiceDebtSummary(inv);
    const no = inv.no || inv.draftNo;
    const rows = inv.items.map((it, i) => {
      const l = t.lines[i];
      return `<tr><td class="c">${i + 1}</td><td><b>${e(it.desc)}</b></td><td class="c">${U.fmtN(it.qty)}</td><td>${e(it.unit)}</td><td class="r">${U.rp(it.price)}</td><td class="r">${l.disc ? U.rp(l.disc) + (it.discType === '%' ? `<br><span class="muted small">(${it.disc}%)</span>` : '') : '-'}</td><td class="r"><b>${U.rp(l.net)}</b></td></tr>`;
    }).join('');
    const wm = st === 'draf' ? '<div class="wm">DRAF</div>' : st === 'batal' ? '<div class="wm batal">DIBATALKAN</div>' : st === 'lunas' ? '<div class="wm lunas">LUNAS</div>' : '';
    const qr = inv.no ? `<div class="qr">${qrSVG(verifyURL(inv.no, t.total, inv.date, c.name || ''))}<div><b>Kode verifikasi: ${verifyCode(inv.no, t.total, inv.date, c.name || '')}</b><br>Pindai kode QR untuk memeriksa keaslian faktur ini.</div></div>` : '';
    const tax = DB.s.settings.taxes.find(x => x.id === inv.taxId);
    return `${wm}${kop('FAKTUR PENAGIHAN', no)}
      <div class="sec two">
        <div class="box"><h4>Ditagihkan kepada Yth.</h4><div class="big">${e(c.name)}</div>
          ${c.institution && c.institution !== '-' && c.institution !== c.name ? `<div>${e(c.institution)}</div>` : ''}
          ${c.pic ? `<div>u.p. ${e(c.pic)}</div>` : ''}
          <div class="di">di&nbsp;&nbsp;<b>${e(inv.place || c.city || 'Tempat')}</b></div>
          ${c.address ? `<div class="muted">${e(c.address)}${c.city && !(c.address || '').includes(c.city) ? ', ' + e(c.city) : ''}</div>` : ''}
          ${c.npwp ? `<div class="muted">NPWP ${e(c.npwp)}</div>` : ''}</div>
        <div class="box"><h4>Informasi faktur</h4><div class="kv">
          <span>Nomor faktur</span><b>${e(no)}</b>
          <span>Tanggal faktur</span><span>${U.dLong(inv.date)}</span>
          <span>Jatuh tempo</span><b>${U.dLong(inv.dueDate)}</b>
          ${inv.contractNo ? `<span>No. kontrak/SPK</span><span>${e(inv.contractNo)}</span>` : ''}
          ${inv.orderNo ? `<span>No. pesanan</span><span>${e(inv.orderNo)}</span>` : ''}
          ${inv.bastNo ? `<span>No. BAST</span><span>${e(inv.bastNo)}</span>` : ''}
          ${inv.period ? `<span>Periode</span><b>${e(inv.period)}</b>` : ''}
          <span>Status</span><span><span class="status">${Calc.STATUS[st][0]}</span></span></div></div>
      </div>
      <table class="it"><thead><tr><th class="c" style="width:28px">No</th><th>Uraian barang / jasa</th><th class="c">Jumlah</th><th>Satuan</th><th class="r">Harga satuan</th><th class="r">Potongan</th><th class="r">Total</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="sec two" style="grid-template-columns:1.15fr 1fr;align-items:start">
        <div style="display:flex;flex-direction:column;gap:10px">
          <div class="terb"><b>Terbilang</b>${e(U.terbilang(t.total))}</div>
          ${bankInfo()}
          ${inv.notes ? `<div class="box"><h4>Catatan</h4>${e(inv.notes).replace(/\n/g, '<br>')}</div>` : ''}
        </div>
        <div>
          <table class="sum">
            <tr><td>Subtotal</td><td class="r">${U.rp(t.gross)}</td></tr>
            ${t.discount ? `<tr><td>Potongan harga</td><td class="r">- ${U.rp(t.discount)}</td></tr>` : ''}
            ${t.discount ? `<tr><td>Dasar pengenaan pajak</td><td class="r">${U.rp(t.dpp)}</td></tr>` : ''}
            ${t.tax ? `<tr><td>${e(tax ? tax.name : 'Pajak ' + inv.taxRate + '%')}</td><td class="r">${U.rp(t.tax)}</td></tr>` : ''}
            ${t.extra ? `<tr><td>${e(inv.extraLabel || 'Biaya tambahan')}</td><td class="r">${U.rp(t.extra)}</td></tr>` : ''}
            <tr class="tot"><td>TOTAL FAKTUR</td><td class="r">${U.rp(t.total)}</td></tr>
            <tr><td>Pembayaran diterima</td><td class="r">${U.rp(rec.paid)}</td></tr>
            ${rec.cn ? `<tr><td>Koreksi tagihan</td><td class="r">${U.rp(rec.cn)}</td></tr>` : ''}
            <tr class="acc"><td>Sisa tagihan faktur</td><td class="r">${U.rp(st === 'batal' ? 0 : rec.outstanding)}</td></tr>
          </table>
          ${st !== 'batal' ? `<div class="debt" style="margin-top:10px"><div class="h">Ringkasan piutang pelanggan</div><table>
            <tr><td>Saldo utang sebelumnya</td><td class="r">${U.rp(ds.prev)}</td></tr>
            <tr><td>Faktur ini</td><td class="r">${U.rp(ds.newInv)}</td></tr>
            <tr><td><b>Total kewajiban</b></td><td class="r"><b>${U.rp(ds.obligation)}</b></td></tr>
            <tr><td>Pembayaran faktur ini</td><td class="r">${U.rp(ds.paidThis)}</td></tr>
            <tr><td>Sisa tagihan faktur ini</td><td class="r">${U.rp(ds.restThis)}</td></tr>
            <tr class="grand"><td>TOTAL SISA UTANG PELANGGAN</td><td class="r">${U.rp(ds.totalRest)}</td></tr></table></div>` : ''}
        </div>
      </div>
      ${signBlock(inv.date, null, qr)}
      ${footer('Dokumen ini adalah faktur penagihan komersial dan bukan merupakan Faktur Pajak resmi. Dicetak ' + U.nowWita() + ' WITA.')}`;
  }

  // ---------- Kwitansi ----------
  function receiptHTML(p) {
    CUR = p;
    const c = DB.get('customers', p.customerId) || {};
    const k = DB.s.receipts.find(r => r.paymentId === p.id);
    const allocs = DB.s.allocations.filter(a => a.paymentId === p.id);
    const refs = allocs.map(a => { const t = a.targetType === 'INV' ? DB.get('invoices', a.targetId) : DB.get('openingBalances', a.targetId); return t ? `${t.no}${a.targetType === 'OB' && t.oldInvoiceNo ? ' (' + t.oldInvoiceNo + ')' : ''}: ${U.rp(a.amount)}` : ''; }).filter(Boolean);
    const left = p.amount - U.sum(allocs, 'amount');
    const bank = DB.get('bankAccounts', p.bankAccountId);
    const purpose = refs.length ? `Pembayaran ${refs.length > 1 ? 'faktur' : (allocs[0].targetType === 'OB' ? 'piutang' : 'faktur')} ${refs.map(r => r.split(':')[0]).join(', ')}${left > 0 ? ` dan saldo kredit (uang muka/kelebihan bayar) ${U.rp(left)}` : ''}` : `Uang muka / titipan pembayaran`;
    const wm = p.status === 'batal' ? '<div class="wm batal">DIBATALKAN</div>' : '';
    const no = k ? k.no : '-';
    return `${wm}${kop('KWITANSI', no)}
      <div class="sec box" style="padding:16px 18px;border:1.5px solid ${DB.s.settings.docColor.accent}">
        <div class="kv" style="grid-template-columns:170px 1fr;gap:9px 12px;font-size:12.5px">
          <span>Nomor kwitansi</span><b>${e(no)}</b>
          <span>Telah diterima dari</span><b style="font-size:14px">${e(c.name)}</b>
          <span>Uang sejumlah</span><div class="terb" style="font-size:12.5px">${e(U.terbilang(p.amount))}</div>
          <span>Untuk pembayaran</span><span>${e(purpose)}${p.note ? `<br><span class="muted">${e(p.note)}</span>` : ''}</span>
          <span>Referensi faktur</span><span>${refs.length ? refs.map(e).join('<br>') : '-'}</span>
          <span>Tanggal pembayaran</span><span>${U.dLong(p.date)}</span>
          <span>Metode pembayaran</span><span>${e(p.method)}${bank && !bank.cash ? ` — ${e(bank.bank)} ${e(bank.number)}` : ''}${p.ref ? ` · Ref. ${e(p.ref)}` : ''}</span>
          <span>No. pembayaran</span><span>${e(p.no)}</span>
        </div>
      </div>
      ${signBlock(p.date, null, `<div style="background:${DB.s.settings.docColor.primary};color:#fff;padding:12px 22px;border-radius:10px;font-size:20px;font-weight:800;display:inline-block;border-left:6px solid ${DB.s.settings.docColor.accent}">${U.rp(p.amount)}</div>
        <div class="muted small" style="margin-top:6px">Diterima oleh: ${e(p.receivedBy || '-')}</div>
        ${k ? `<div class="qr" style="margin-top:10px">${qrSVG(verifyURL(k.no, p.amount, p.date, c.name || ''))}<div>Kode verifikasi: <b>${verifyCode(k.no, p.amount, p.date, c.name || '')}</b></div></div>` : ''}`)}
      ${footer('Kwitansi ini sah sebagai bukti penerimaan pembayaran. Dicetak ' + U.nowWita() + ' WITA.')}`;
  }

  // ---------- Surat penawaran ----------
  function quotationHTML(q) {
    CUR = q;
    const c = DB.get('customers', q.customerId) || {};
    const t = Calc.totals(q);
    const tax = DB.s.settings.taxes.find(x => x.id === q.taxId);
    const rows = q.items.map((it, i) => `<tr><td class="c">${i + 1}</td><td><b>${e(it.desc)}</b></td><td class="c">${U.fmtN(it.qty)}</td><td>${e(it.unit)}</td><td class="r">${U.rp(it.price)}</td><td class="r">${t.lines[i].disc ? U.rp(t.lines[i].disc) : '-'}</td><td class="r"><b>${U.rp(t.lines[i].net)}</b></td></tr>`).join('');
    return `${kop('SURAT PENAWARAN HARGA', q.no)}
      <div class="sec letter two" style="grid-template-columns:1fr auto">
        <div><p>Kepada Yth.<br><b>${e(c.pic || c.name)}</b><br>${e(c.name)}<br>${e(c.address || '')}</p></div>
        <div class="kv" style="align-self:start"><span>Nomor</span><b>${e(q.no)}</b><span>Tanggal</span><span>${U.dLong(q.date)}</span><span>Berlaku s.d.</span><b>${U.dLong(q.validUntil)}</b><span>Perihal</span><span>${e(q.subject || 'Penawaran Harga')}</span></div>
      </div>
      <div class="letter"><p>Dengan hormat,</p><p>Bersama surat ini, ${e(CO().name)} bermaksud mengajukan penawaran harga untuk kebutuhan ${e(c.name)} dengan rincian sebagai berikut:</p></div>
      <table class="it"><thead><tr><th class="c">No</th><th>Uraian</th><th class="c">Jumlah</th><th>Satuan</th><th class="r">Harga satuan</th><th class="r">Potongan</th><th class="r">Total</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="sec two" style="grid-template-columns:1.15fr 1fr;align-items:start">
        <div style="display:flex;flex-direction:column;gap:10px"><div class="terb"><b>Terbilang</b>${e(U.terbilang(t.total))}</div>
        <div class="box"><h4>Syarat & ketentuan</h4>${e(q.notes || '-').replace(/\n/g, '<br>')}<br>Penawaran berlaku sampai ${U.dLong(q.validUntil)}.</div></div>
        <table class="sum"><tr><td>Subtotal</td><td class="r">${U.rp(t.gross)}</td></tr>${t.discount ? `<tr><td>Potongan harga</td><td class="r">- ${U.rp(t.discount)}</td></tr>` : ''}
          ${t.tax ? `<tr><td>${e(tax ? tax.name : 'Pajak')}</td><td class="r">${U.rp(t.tax)}</td></tr>` : ''}${t.extra ? `<tr><td>${e(q.extraLabel || 'Biaya tambahan')}</td><td class="r">${U.rp(t.extra)}</td></tr>` : ''}
          <tr class="tot"><td>TOTAL PENAWARAN</td><td class="r">${U.rp(t.total)}</td></tr></table>
      </div>
      <div class="letter sec"><p>Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.</p></div>
      ${signBlock(q.date)}${footer()}`;
  }

  // ---------- Surat penagihan ----------
  function dunningHTML(sp) {
    CUR = sp;
    const c = DB.get('customers', sp.customerId) || {};
    const rows = sp.items.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${e(r.no)}</td><td>${U.d(r.date)}</td><td>${U.d(r.dueDate)}</td><td class="r">${U.rp(r.total)}</td><td class="r">${U.rp(r.paid)}</td><td class="r"><b>${U.rp(r.outstanding)}</b></td><td class="c">${r.late > 0 ? r.late + ' hari' : '-'}</td></tr>`).join('');
    const tone = { 'Surat Penagihan I': 'Kami ingin mengingatkan bahwa berdasarkan catatan kami, masih terdapat tagihan yang belum diselesaikan', 'Surat Penagihan II': 'Menindaklanjuti surat penagihan kami sebelumnya, hingga saat ini kami belum menerima pelunasan atas tagihan', 'Surat Penagihan III': 'Merupakan pemberitahuan terakhir, bersama ini kami sampaikan kembali bahwa masih terdapat tunggakan' }[sp.level] || 'Bersama ini kami sampaikan rincian tagihan';
    return `${kop('SURAT PENAGIHAN', sp.no)}
      <div class="sec letter two" style="grid-template-columns:1fr auto">
        <div><p>Kepada Yth.<br><b>${e(c.pic || c.name)}</b><br>${e(c.name)}<br>${e(c.address || '')}</p></div>
        <div class="kv" style="align-self:start"><span>Nomor</span><b>${e(sp.no)}</b><span>Tanggal</span><span>${U.dLong(sp.date)}</span><span>Perihal</span><b>${e(sp.level)}</b></div>
      </div>
      <div class="letter"><p>Dengan hormat,</p><p>${tone} oleh ${e(c.name)} dengan rincian sebagai berikut:</p></div>
      <table class="it compact"><thead><tr><th class="c">No</th><th>No. faktur</th><th>Tanggal</th><th>Jatuh tempo</th><th class="r">Nilai</th><th class="r">Dibayar</th><th class="r">Sisa</th><th class="c">Terlambat</th></tr></thead><tbody>${rows}</tbody>
        <tfoot><tr><td colspan="6" class="r">TOTAL TUNGGAKAN</td><td class="r">${U.rp(sp.total)}</td><td></td></tr></tfoot></table>
      <div class="sec terb"><b>Terbilang</b>${e(U.terbilang(sp.total))}</div>
      <div class="letter sec"><p>Kami mohon agar tagihan tersebut dapat diselesaikan paling lambat tanggal <b>${U.dLong(sp.deadline)}</b> melalui rekening berikut:</p></div>
      ${bankInfo()}
      ${sp.note ? `<div class="letter sec"><p>${e(sp.note)}</p></div>` : ''}
      <div class="letter sec"><p>Apabila pembayaran telah dilakukan, mohon abaikan surat ini dan kirimkan bukti pembayaran kepada kami. Atas perhatian dan kerja samanya kami ucapkan terima kasih.</p></div>
      ${signBlock(sp.date)}${footer()}`;
  }

  // ---------- Laporan generik ----------
  function reportHTML(r) {
    CUR = r.companyId ? { companyId: r.companyId } : null;
    const head = r.columns.map(c => `<th class="${c.num ? 'r' : ''}">${e(c.label)}</th>`).join('');
    const cell = (c, row) => { const v = row[c.key]; return `<td class="${c.num ? 'r' : ''}">${c.money ? (v === '' || v == null ? '' : U.rpS(v)) : c.date ? U.d(v) : e(v ?? '')}</td>`; };
    const body = r.rows.map(row => `<tr>${r.columns.map(c => cell(c, row)).join('')}</tr>`).join('') || `<tr><td colspan="${r.columns.length}" style="text-align:center;padding:20px" class="muted">Tidak ada data</td></tr>`;
    const foot = r.totals ? `<tfoot><tr>${r.columns.map((c, i) => `<td class="${c.num ? 'r' : ''}">${i === 0 ? 'TOTAL' : r.totals[c.key] !== undefined ? (c.money ? U.rpS(r.totals[c.key]) : U.fmtN(r.totals[c.key])) : ''}</td>`).join('')}</tr></tfoot>` : '';
    return `${kop('')}<div class="rhead"><div><h2>${e(r.title)}</h2><div class="muted">${e(r.subtitle || '')}</div></div><div class="muted small r">Dicetak: ${U.nowWita()} WITA<br>Oleh: ${e(Auth.user()?.name || '-')}</div></div>
      ${r.summary ? `<div class="sec two" style="grid-template-columns:repeat(${Math.min(4, r.summary.length)},1fr)">${r.summary.map(s => `<div class="box"><h4>${e(s.label)}</h4><div class="big">${e(s.value)}</div></div>`).join('')}</div>` : ''}
      <table class="rk"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table>
      <div class="foot"><div class="legal">${e(CO().name)} — ${e(r.title)}</div></div>`;
  }

  // ---------- Pratinjau, cetak, unduh PDF, bagikan ----------
  function preview(title, bodyHTML, opts = {}) {
    const html = wrap(title, [bodyHTML], opts.landscape);
    const share = opts.share;
    const m = U.modal({
      title: 'Pratinjau — ' + title, size: 'xl', sticky: true,
      body: `<div class="toolbar" style="margin-bottom:10px">
          <button class="btn primary" data-a="print" type="button">🖨️ Cetak</button>
          <button class="btn gold" data-a="pdf" type="button">⬇️ Unduh PDF</button>
          ${share ? `<button class="btn" data-a="wa" type="button">WhatsApp</button><button class="btn" data-a="mail" type="button">Email</button>` : ''}
          ${share && navigator.canShare ? `<button class="btn" data-a="share" type="button">Bagikan berkas PDF</button>` : ''}
          <span class="hint" style="margin-left:auto">Ukuran kertas A4</span></div>
        <iframe class="doc-frame" title="Pratinjau dokumen" style="width:100%;height:72vh;border:1px solid var(--border);border-radius:10px;background:#e5e7eb"></iframe>`,
      buttons: [{ label: 'Tutup' }],
      onOpen: (el) => {
        const fr = U.$('.doc-frame', el); fr.srcdoc = html;
        const fname = (opts.filename || title).replace(/[^\w\-. ]+/g, '_') + '.pdf';
        U.$$('[data-a]', el).forEach(b => b.onclick = async () => {
          const a = b.dataset.a;
          if (a === 'print') { fr.contentWindow.focus(); fr.contentWindow.print(); }
          if (a === 'pdf' || a === 'share') {
            b.disabled = true; const old = b.textContent; b.textContent = 'Menyiapkan…';
            try {
              const blob = await makePDF(fr, opts.landscape);
              if (a === 'pdf') { U.download(fname, blob); U.toast('PDF berhasil diunduh', 'ok'); }
              else { const file = new File([blob], fname, { type: 'application/pdf' }); if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title, text: share.text }); else U.download(fname, blob); }
            } catch (err) { if (err.name !== 'AbortError') U.toast('Gagal membuat PDF: ' + err.message, 'err'); }
            b.disabled = false; b.textContent = old;
          }
          if (a === 'wa') window.open(`https://wa.me/${U.waNumber(share.wa)}?text=${encodeURIComponent(share.text)}`, '_blank', 'noopener');
          if (a === 'mail') location.href = `mailto:${encodeURIComponent(share.email || '')}?subject=${encodeURIComponent(share.subject || title)}&body=${encodeURIComponent(share.text)}`;
        });
      },
    });
    return m;
  }
  async function makePDF(frame, landscape) {
    const w = frame.contentWindow, doc = frame.contentDocument;
    if (!w.html2pdf) await loadScript('assets/vendor/html2pdf.bundle.min.js', w);
    await doc.fonts?.ready;
    const pages = Array.from(doc.querySelectorAll('.page'));
    const root = doc.createElement('div');
    pages.forEach(p => { const c = p.cloneNode(true); c.style.margin = '0'; c.style.minHeight = landscape ? '209mm' : '296mm'; root.appendChild(c); });
    const holder = doc.createElement('div');
    holder.style.cssText = 'position:absolute;left:-10000px;top:0;width:' + (landscape ? '297mm' : '210mm');
    holder.appendChild(root); doc.body.appendChild(holder);
    try {
      return await w.html2pdf().set({ margin: 0, image: { type: 'jpeg', quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: landscape ? 'landscape' : 'portrait' }, pagebreak: { mode: ['css', 'legacy'], avoid: 'tr' } }).from(root).outputPdf('blob');
    } finally { holder.remove(); }
  }

  // ---------- API dokumen ----------
  function invoice(inv) {
    const c = DB.get('customers', inv.customerId) || {};
    const t = Calc.totals(inv), r = inv.status === 'terbit' ? Calc.recInv(inv) : { outstanding: t.total };
    const text = `Yth. ${c.pic || c.name},\n\nBersama ini kami sampaikan faktur ${inv.no || ''} tanggal ${U.d(inv.date)} sebesar ${U.rp(t.total)}, jatuh tempo ${U.d(inv.dueDate)}. Sisa tagihan: ${U.rp(r.outstanding)}.\n\nTotal sisa utang Bapak/Ibu saat ini ${U.rp(Calc.customerSummary(inv.customerId).saldo)}.\n\nPembayaran dapat ditransfer ke:\n${DB.s.bankAccounts.filter(b => b.active && !b.cash).map(b => `${b.bank} ${b.number} a.n. ${b.holder}`).join('\n')}\n\nTerima kasih.\n${DB.s.settings.company.name}`;
    return preview(`Faktur ${inv.no || inv.draftNo}`, invoiceHTML(inv), { filename: `Faktur ${(inv.no || inv.draftNo).replace(/\//g, '-')}`, share: { wa: c.wa, email: c.email, subject: `Faktur ${inv.no} — ${DB.s.settings.company.name}`, text } });
  }
  function receipt(p) {
    const c = DB.get('customers', p.customerId) || {};
    const k = DB.s.receipts.find(r => r.paymentId === p.id);
    const text = `Yth. ${c.pic || c.name},\n\nTerima kasih, pembayaran sebesar ${U.rp(p.amount)} pada ${U.d(p.date)} telah kami terima (kwitansi ${k ? k.no : p.no}).\nSisa utang Bapak/Ibu saat ini: ${U.rp(Calc.customerSummary(p.customerId).saldo)}.\n\n${DB.s.settings.company.name}`;
    return preview(`Kwitansi ${k ? k.no : p.no}`, receiptHTML(p), { filename: `Kwitansi ${(k ? k.no : p.no).replace(/\//g, '-')}`, share: { wa: c.wa, email: c.email, subject: `Kwitansi pembayaran — ${DB.s.settings.company.name}`, text } });
  }
  function quotation(q) {
    const c = DB.get('customers', q.customerId) || {};
    const text = `Yth. ${c.pic || c.name},\n\nBersama ini kami sampaikan surat penawaran harga ${q.no} senilai ${U.rp(q.total)}, berlaku sampai ${U.d(q.validUntil)}.\n\nTerima kasih.\n${DB.s.settings.company.name}`;
    return preview(`Penawaran ${q.no}`, quotationHTML(q), { filename: `Penawaran ${q.no.replace(/\//g, '-')}`, share: { wa: c.wa, email: c.email, subject: `Surat Penawaran Harga ${q.no}`, text } });
  }
  function dunning(sp) {
    const c = DB.get('customers', sp.customerId) || {};
    const text = `Yth. ${c.pic || c.name},\n\n${sp.level} (${sp.no}): masih terdapat tagihan yang belum diselesaikan sebesar ${U.rp(sp.total)} untuk ${sp.items.length} faktur. Mohon diselesaikan paling lambat ${U.d(sp.deadline)}.\n\nTerima kasih.\n${DB.s.settings.company.name}`;
    return preview(`Surat Penagihan ${sp.no}`, dunningHTML(sp), { filename: `Surat Penagihan ${sp.no.replace(/\//g, '-')}`, share: { wa: c.wa, email: c.email, subject: `${sp.level} — ${DB.s.settings.company.name}`, text } });
  }
  // ---------- Bukti pembelian / pesanan pembelian ----------
  function purchaseHTML(pu) {
    CUR = pu;
    const s = DB.s.suppliers.find(x => x.id === pu.supplierId) || {};
    const t = Calc.totals(pu), no = pu.no || pu.draftNo;
    const rows = pu.items.map((it, i) => `<tr><td class="c">${i + 1}</td><td><b>${e(it.desc)}</b></td><td class="c">${U.fmtN(it.qty)}</td><td>${e(it.unit)}</td><td class="r">${U.rp(it.price)}</td><td class="r">${t.lines[i].disc ? U.rp(t.lines[i].disc) : '-'}</td><td class="r"><b>${U.rp(t.lines[i].net)}</b></td></tr>`).join('');
    const r = pu.status === 'diterima' ? Ops.payable(pu) : null;
    const wm = pu.status === 'draf' ? '<div class="wm">DRAF</div>' : pu.status === 'batal' ? '<div class="wm batal">DIBATALKAN</div>' : r && r.outstanding <= 0 ? '<div class="wm lunas">LUNAS</div>' : '';
    return `${wm}${kop(pu.status === 'draf' ? 'PESANAN PEMBELIAN' : 'BUKTI PEMBELIAN', no)}
      <div class="sec two"><div class="box"><h4>Pemasok</h4><div class="big">${e(s.name || '-')}</div>${s.pic ? `<div>u.p. ${e(s.pic)}</div>` : ''}<div class="muted">${e(s.address || '')}${s.city ? ', ' + e(s.city) : ''}</div>${s.phone ? `<div class="muted">Telp. ${e(s.phone)}</div>` : ''}${s.npwp ? `<div class="muted">NPWP ${e(s.npwp)}</div>` : ''}</div>
        <div class="box"><h4>Informasi pembelian</h4><div class="kv"><span>Nomor</span><b>${e(no)}</b><span>Tanggal</span><span>${U.dLong(pu.date)}</span><span>Jatuh tempo bayar</span><b>${pu.dueDate ? U.dLong(pu.dueDate) : '-'}</b>${pu.supplierRef ? `<span>No. nota pemasok</span><span>${e(pu.supplierRef)}</span>` : ''}</div></div></div>
      <table class="it"><thead><tr><th class="c" style="width:28px">No</th><th>Uraian barang / jasa</th><th class="c">Jumlah</th><th>Satuan</th><th class="r">Harga satuan</th><th class="r">Potongan</th><th class="r">Total</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="sec two" style="grid-template-columns:1.15fr 1fr;align-items:start">
        <div style="display:flex;flex-direction:column;gap:10px"><div class="terb"><b>Terbilang</b>${e(U.terbilang(pu.total))}</div>${pu.note ? `<div class="box"><h4>Catatan</h4>${e(pu.note)}</div>` : ''}</div>
        <div><table class="sum"><tr><td>Subtotal</td><td class="r">${U.rp(t.gross)}</td></tr>${t.discount ? `<tr><td>Potongan harga</td><td class="r">- ${U.rp(t.discount)}</td></tr>` : ''}${t.tax ? `<tr><td>PPN (${U.num(pu.taxRate)}%)</td><td class="r">${U.rp(t.tax)}</td></tr>` : ''}${t.extra ? `<tr><td>${e(pu.extraLabel || 'Biaya tambahan')}</td><td class="r">${U.rp(t.extra)}</td></tr>` : ''}
          <tr class="tot"><td>TOTAL PEMBELIAN</td><td class="r">${U.rp(pu.total)}</td></tr>${r ? `<tr><td>Sudah dibayar</td><td class="r">${U.rp(r.paid)}</td></tr><tr class="acc"><td>Sisa utang</td><td class="r">${U.rp(r.outstanding)}</td></tr>` : ''}</table></div></div>
      ${signBlock(pu.date, null, `<div class="muted">Pemasok,</div><div style="height:70px"></div><div class="nm">${e(s.pic || s.name || '')}</div>`)}`;
  }
  const purchase = (pu) => preview(`Pembelian ${pu.no || pu.draftNo}`, purchaseHTML(pu), { filename: `Pembelian ${(pu.no || pu.draftNo).replace(/\//g, '-')}` });
  const report = (r) => preview(r.title, reportHTML(r), { filename: r.title + ' ' + U.today(), landscape: r.columns.length > 7 });

  return { invoice, receipt, quotation, dunning, report, purchase, invoiceHTML, verifyCode, verifyURL, loadScript, qrSVG };
})();
