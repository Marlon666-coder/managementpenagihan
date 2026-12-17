/* Data master: pelanggan, barang, jasa, kontrak */
'use strict';
(() => {
  const e = U.esc;
  const TERMS = ['Tunai', '7 hari', '14 hari', '30 hari', '45 hari', '60 hari'];
  const UNITS = ['unit', 'paket', 'bulan', 'tahun', 'meter', 'jasa', 'titik', 'kunjungan', 'set', 'buah', 'lot'];

  // ================= PELANGGAN =================
  function customerForm(c = {}, onSaved) {
    const termOther = c.term && !TERMS.includes(c.term);
    U.modal({
      title: c.id ? `Ubah pelanggan — ${c.code}` : 'Tambah pelanggan', size: 'lg',
      body: `<form class="form-grid">
        <div class="field"><label>Kode pelanggan</label><input class="input" value="${e(c.code || 'Otomatis (PLG-xxxxx)')}" readonly></div>
        <div class="field"><label>Jenis pelanggan <span class="req">*</span></label><select class="input" name="type">${U.opt(['Pemerintah', 'Swasta', 'Perorangan'], c.type || 'Swasta')}</select></div>
        <div class="field full"><label>Nama pelanggan <span class="req">*</span></label><input class="input" name="name" value="${e(c.name)}" placeholder="Nama perorangan atau perusahaan" required></div>
        <div class="field"><label>Nama instansi</label><input class="input" name="institution" value="${e(c.institution)}"></div>
        <div class="field"><label>Nama penanggung jawab</label><input class="input" name="pic" value="${e(c.pic)}"></div>
        <div class="field full"><label>Alamat</label><textarea class="input" name="address" rows="2">${e(c.address)}</textarea></div>
        <div class="field"><label>Kabupaten/Kota</label><input class="input" name="city" value="${e(c.city || '')}"></div>
        <div class="field"><label>Nomor telepon</label><input class="input" name="phone" value="${e(c.phone)}" inputmode="tel"></div>
        <div class="field"><label>Nomor WhatsApp</label><input class="input" name="wa" value="${e(c.wa)}" inputmode="tel" placeholder="08xx"></div>
        <div class="field"><label>Email</label><input class="input" name="email" type="email" value="${e(c.email)}"><label class="check small" style="margin-top:6px"><input type="checkbox" name="noEmail" ${c.noEmail ? 'checked' : ''}> Jangan kirim pengingat email otomatis</label></div>
        <div class="field"><label>NPWP <span class="hint">(opsional)</span></label><input class="input" name="npwp" value="${e(c.npwp)}"></div>
        <div class="field"><label>NIK <span class="hint">(opsional)</span></label><input class="input" name="nik" value="${e(c.nik)}" maxlength="16"></div>
        <div class="field"><label>Batas kredit (Rp)</label><input class="input" name="creditLimit" data-money value="${e(c.creditLimit || 0)}"></div>
        <div class="field"><label>Termin pembayaran</label><div style="display:flex;gap:6px"><select class="input" id="term-sel">${U.opt([...TERMS, 'Lainnya'], termOther ? 'Lainnya' : (c.term || '30 hari'))}</select>
          <input class="input ${termOther ? '' : 'hidden'}" id="term-other" placeholder="mis. 90 hari" value="${termOther ? e(c.term) : ''}"></div></div>
        <div class="field"><label>Status pelanggan</label><select class="input" name="status">${U.opt(['Aktif', 'Nonaktif'], c.status || 'Aktif')}</select></div>
        <div class="field full"><label>Catatan</label><textarea class="input" name="notes" rows="2">${e(c.notes)}</textarea></div></form>`,
      onOpen: (m) => { U.bindMoney(m); const s = U.$('#term-sel', m); s.onchange = () => U.$('#term-other', m).classList.toggle('hidden', s.value !== 'Lainnya'); },
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => {
        const d = U.formData(U.$('form', m));
        d.term = U.$('#term-sel', m).value === 'Lainnya' ? U.$('#term-other', m).value.trim() : U.$('#term-sel', m).value;
        if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) throw new Error('Format email tidak valid');
        if (d.nik && !/^\d{16}$/.test(d.nik)) throw new Error('NIK harus 16 digit angka');
        const saved = Svc.saveCustomer(d, c.id); U.toast('Data pelanggan tersimpan', 'ok'); onSaved && onSaved(saved);
      } }],
    });
  }
  Pages._customerForm = customerForm;

  Pages.pelanggan = {
    title: 'Data Pelanggan',
    render(el, parts, q) {
      if (parts[0]) return profile(el, parts[0]);
      const can = Auth.can('customer.add');
      el.innerHTML = UI.head('Data Pelanggan', 'Identitas pelanggan pemerintah, swasta dan perorangan', can ? '<button class="btn primary" id="add">+ Tambah pelanggan</button>' : '') + '<div id="dt"></div>';
      let typeF = '', statF = '';
      const dt = UI.dataTable(U.$('#dt'), {
        toolbar: `<select class="input" id="ft"><option value="">Semua jenis</option>${U.opt(['Pemerintah', 'Swasta', 'Perorangan'])}</select><select class="input" id="fs"><option value="">Semua status</option>${U.opt(['Aktif', 'Nonaktif'])}</select>`,
        rows: () => DB.s.customers.filter(c => (!typeF || c.type === typeF) && (!statF || c.status === statF)).map(c => ({ ...c, _bal: Calc.customerSummary(c.id) })),
        search: (c) => `${c.code} ${c.name} ${c.institution} ${c.pic} ${c.city} ${c.phone} ${c.wa} ${c.email}`, placeholder: 'Cari kode, nama, instansi, kontak…',
        sort: 0, dir: 1, rowHref: c => '#/pelanggan/' + c.id, empty: 'Belum ada pelanggan', emptyHint: 'Tambahkan pelanggan satu per satu, atau impor sekaligus dari Excel.', emptyIcon: 'users', emptyAction: can ? 'Tambah pelanggan' : '', onEmptyAction: () => U.$('#add').click(),
        columns: [
          { label: 'Kode', render: c => `<span class="bold">${e(c.code)}</span>`, sortVal: c => c.code },
          { label: 'Nama pelanggan', cls: 'wide', render: c => `<a class="bold" href="#/pelanggan/${c.id}">${e(c.name)}</a><div class="small muted">${e(c.pic || '')}</div>`, sortVal: c => c.name },
          { label: 'Jenis', render: c => UI.pill(c.type, c.type === 'Pemerintah' ? 'b-sebagian' : c.type === 'Swasta' ? 'b-gold' : 'b-draf'), sortVal: c => c.type },
          { label: 'Kab/Kota', render: c => e(c.city || '-') },
          { label: 'Kontak', render: c => `${e(c.phone || '-')}<div class="small muted">${e(c.email || '')}</div>` },
          { label: 'Termin', render: c => e(c.term || '-') },
          { label: 'Saldo utang', num: true, render: c => `<b class="${c._bal.overdue ? 'text-danger' : ''}">${U.rp(c._bal.saldo)}</b>${c._bal.credit ? `<div class="small text-ok">Kredit ${U.rp(c._bal.credit)}</div>` : ''}`, sortVal: c => c._bal.saldo },
          { label: 'Status', render: c => c.status === 'Aktif' ? UI.pill('Aktif', 'b-lunas') : UI.pill('Nonaktif', 'b-batal') },
          { label: '', cls: 'act', render: c => `<a class="btn sm" href="#/pelanggan/${c.id}">Profil</a>${can ? ` <button class="btn sm" data-edit="${c.id}">Ubah</button>` : ''}` },
        ],
      });
      U.$('#ft').onchange = (ev) => { typeF = ev.target.value; dt.redraw(); };
      U.$('#fs').onchange = (ev) => { statF = ev.target.value; dt.redraw(); };
      el.onclick = (ev) => { const b = ev.target.closest('[data-edit]'); if (b) customerForm(DB.get('customers', b.dataset.edit), () => dt.redraw()); };
      const add = U.$('#add'); if (add) add.onclick = () => customerForm({}, (c) => App.go('#/pelanggan/' + c.id));
      if (q.baru && add) { history.replaceState(null, '', '#/pelanggan'); add.click(); }
    },
  };

  function profile(el, id) {
    const c = DB.get('customers', id);
    if (!c) { el.innerHTML = '<div class="card"><div class="empty">Pelanggan tidak ditemukan</div></div>'; return; }
    const S = Calc.customerSummary(id);
    const T = U.today();
    const invs = DB.s.invoices.filter(i => i.customerId === id).sort(U.by('date'));
    const pays = DB.s.payments.filter(p => p.customerId === id).sort(U.by('date'));
    const kontrak = DB.s.contracts.filter(k => k.customerId === id);
    const used = c.creditLimit ? Math.round(S.saldo / c.creditLimit * 100) : 0;
    const waText = `Yth. ${c.pic || c.name},\n\nKami informasikan total sisa tagihan Bapak/Ibu di ${DB.s.settings.company.name} sebesar ${U.rp(S.saldo)}${S.overdue ? `, di antaranya ${U.rp(S.overdue)} telah melewati jatuh tempo` : ''}.\n\nRincian:\n${S.recs.filter(r => r.outstanding > 0).map(r => `• ${r.no} — sisa ${U.rp(r.outstanding)} (jatuh tempo ${U.d(r.dueDate)})`).join('\n')}\n\nMohon dapat segera diselesaikan. Terima kasih.`;
    el.innerHTML = `${UI.head(c.name, `${e(c.code)} · ${e(c.type)} · ${e(c.institution && c.institution !== '-' ? c.institution : '')} ${c.status !== 'Aktif' ? UI.pill('Nonaktif', 'b-batal') : ''}`,
      `<a class="btn" href="#/pelanggan">← Kembali</a>${Auth.can('customer.add') ? '<button class="btn" id="edit">Ubah data</button>' : ''}
       ${c.wa && S.saldo > 0 ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${U.waNumber(c.wa)}?text=${encodeURIComponent(waText)}">Kirim pengingat WA</a>` : ''}
       <button class="btn" id="stmt">Rekening koran</button>
       ${DB.mode === 'cloud' && Auth.can('customer.add') ? '<button class="btn" id="portal">Tautan portal</button>' : ''}
       ${Auth.can('invoice.draft') ? `<a class="btn primary" href="#/faktur/baru?pelanggan=${id}">+ Faktur</a>` : ''}${Auth.can('payment.record') ? `<a class="btn gold" href="#/pembayaran?baru=1&pelanggan=${id}">+ Pembayaran</a>` : ''}`)}
      <div class="grid g4">
        ${UI.kpi('Total tagihan', U.rp(S.totalTagihan), `${S.recs.length} faktur/piutang`)}
        ${UI.kpi('Total pembayaran', U.rp(S.totalBayar), S.totalKoreksi ? `Koreksi ${U.rp(S.totalKoreksi)}` : '', 'ok')}
        ${UI.kpi('Saldo utang', U.rp(S.saldo), S.overdue ? `<span class="text-danger">${U.rp(S.overdue)} lewat jatuh tempo</span>` : 'Tidak ada tunggakan', 'gold')}
        ${UI.kpi('Saldo kredit / uang muka', U.rp(S.credit), c.creditLimit ? `Batas kredit ${U.rp(c.creditLimit)} (terpakai ${used}%)` : '', used > 100 ? 'danger' : 'info')}
      </div>
      ${used > 100 ? `<div class="alert danger" style="margin-top:12px">Saldo utang melebihi batas kredit pelanggan (${U.rp(c.creditLimit)}).</div>` : ''}
      <div class="card" style="margin-top:16px"><div class="card-b">
        <div class="tabs"><button class="active" data-t="piutang">Faktur & piutang</button><button data-t="faktur">Riwayat faktur (${invs.length})</button><button data-t="bayar">Riwayat pembayaran (${pays.length})</button><button data-t="koran">Rekening koran</button><button data-t="kontrak">Kontrak (${kontrak.length})</button><button data-t="info">Identitas</button></div>
        <div id="tab"></div></div></div>`;
    const tabs = {
      piutang: () => {
        const open = S.recs.filter(r => r.outstanding > 0 || r.paid > 0);
        return `<div class="table-wrap"><table class="tbl"><thead><tr><th>Nomor faktur</th><th>Tanggal</th><th>Jatuh tempo</th><th class="num">Nilai faktur</th><th class="num">Dibayar</th><th class="num">Sisa utang</th><th>Umur</th></tr></thead><tbody>
          ${open.map(r => { const late = U.diffDays(T, r.dueDate); return `<tr><td>${r.type === 'INV' ? `<a class="bold" href="#/faktur/${r.id}">${e(r.no)}</a>` : `<b>${e(r.no)}</b> ${UI.pill('Saldo awal', 'b-draf')}`}</td><td>${U.d(r.date)}</td><td>${U.d(r.dueDate)}</td><td class="num">${U.rp(r.total)}</td><td class="num">${U.rp(r.paid + r.cn)}</td><td class="num bold">${U.rp(r.outstanding)}</td>
            <td>${r.outstanding <= 0 ? Calc.badge('lunas') : late > 0 ? `<span class="badge ${Calc.AGING.find(a => a.key === Calc.agingBucket(r.dueDate)).cls}">${late} hari</span>` : '<span class="badge b-lunas">Belum jatuh tempo</span>'}</td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">Tidak ada faktur</td></tr>'}
          </tbody><tfoot><tr><td colspan="3">TOTAL</td><td class="num">${U.rp(U.sum(open, 'total'))}</td><td class="num">${U.rp(U.sum(open, r => r.paid + r.cn))}</td><td class="num">${U.rp(S.saldo)}</td><td></td></tr></tfoot></table></div>
          ${S.credit ? `<div class="alert info" style="margin-top:12px">Pelanggan memiliki saldo kredit (uang muka/kelebihan bayar) ${U.rp(S.credit)}. ${Auth.can('payment.record') ? `<a href="#/pembayaran?kredit=${id}">Gunakan saldo kredit →</a>` : ''}</div>` : ''}`;
      },
      faktur: () => `<div class="table-wrap"><table class="tbl"><thead><tr><th>Nomor</th><th>Tanggal</th><th>Periode</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>
        ${invs.map(i => `<tr><td><a class="bold" href="#/faktur/${i.id}">${e(i.no || i.draftNo)}</a></td><td>${U.d(i.date)}</td><td>${e(i.period || '-')}</td><td class="num">${U.rp(i.total)}</td><td>${Calc.invoiceBadge(i)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Belum ada faktur</td></tr>'}</tbody></table></div>`,
      bayar: () => `<div class="table-wrap"><table class="tbl"><thead><tr><th>Nomor</th><th>Tanggal</th><th>Metode</th><th>Jenis</th><th class="num">Nominal</th><th>Status</th></tr></thead><tbody>
        ${pays.map(p => `<tr><td><a class="bold" href="#/pembayaran/${p.id}">${e(p.no)}</a></td><td>${U.d(p.date)}</td><td>${e(p.method)}</td><td>${e(p.kind)}</td><td class="num">${U.rp(p.amount)}</td><td>${p.status === 'batal' ? Calc.badge('batal') : UI.pill('Valid', 'b-lunas')}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Belum ada pembayaran</td></tr>'}</tbody></table></div>`,
      koran: () => { const s = Calc.statement(id); return `<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Nomor</th><th>Keterangan</th><th class="num">Debit (tagihan)</th><th class="num">Kredit (bayar)</th><th class="num">Saldo</th></tr></thead><tbody>
        ${s.rows.map(r => `<tr><td>${U.d(r.date)}</td><td>${r.link ? `<a href="${r.link}">${e(r.no)}</a>` : e(r.no)}</td><td>${e(r.desc)}</td><td class="num">${r.debit ? U.rp(r.debit) : ''}</td><td class="num">${r.credit ? U.rp(r.credit) : ''}</td><td class="num bold">${U.rpS(r.balance)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Belum ada transaksi</td></tr>'}</tbody>
        <tfoot><tr><td colspan="3">SALDO AKHIR</td><td class="num">${U.rp(s.debit)}</td><td class="num">${U.rp(s.credit)}</td><td class="num">${U.rpS(s.close)}</td></tr></tfoot></table></div><p class="hint">Saldo positif = utang pelanggan; negatif = saldo kredit pelanggan.</p>`; },
      kontrak: () => `<div class="table-wrap"><table class="tbl"><thead><tr><th>Nomor</th><th>Judul</th><th>Periode</th><th class="num">Nilai</th><th>Status</th></tr></thead><tbody>
        ${kontrak.map(k => `<tr><td><a class="bold" href="#/kontrak?lihat=${k.id}">${e(k.no)}</a></td><td>${e(k.title)}<div class="small muted">${e(k.spkNo || '')}</div></td><td>${U.d(k.start)} – ${U.d(k.end)}</td><td class="num">${U.rp(k.value)}</td><td>${contractBadge(k)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Belum ada kontrak</td></tr>'}</tbody></table></div>`,
      info: () => `<div class="form-grid">${[['Kode', c.code], ['Jenis', c.type], ['Nama', c.name], ['Instansi', c.institution], ['Penanggung jawab', c.pic], ['Alamat', c.address], ['Kabupaten/Kota', c.city], ['Telepon', c.phone], ['WhatsApp', c.wa], ['Email', c.email], ['NPWP', c.npwp], ['NIK', c.nik], ['Batas kredit', U.rp(c.creditLimit)], ['Termin', c.term], ['Status', c.status], ['Catatan', c.notes]].map(([k, v]) => `<div><div class="small muted">${k}</div><div class="bold">${e(v || '-')}</div></div>`).join('')}</div>`,
    };
    const show = (t) => { U.$$('.tabs button', el).forEach(b => b.classList.toggle('active', b.dataset.t === t)); U.$('#tab').innerHTML = tabs[t](); };
    U.$$('.tabs button', el).forEach(b => b.onclick = () => show(b.dataset.t));
    show('piutang');
    const ed = U.$('#edit'); if (ed) ed.onclick = () => customerForm(c, () => App.render());
    U.$('#stmt').onclick = () => Pages._statementDoc(id);
    const pb = U.$('#portal'); if (pb) pb.onclick = () => {
      const show = () => {
        const cc = DB.get('customers', id);
        const url = `${location.href.split('#')[0]}#/portal?t=${cc.portalToken}`;
        U.modal({ title: 'Tautan portal pelanggan', size: 'sm', body: `<p style="margin-top:0">Pelanggan dapat melihat seluruh tagihan dan sisa utangnya lewat tautan ini tanpa login. Jangan bagikan ke pihak lain.</p>
          <div class="field"><input class="input" readonly value="${e(url)}" id="pu"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" type="button" id="pcopy">Salin</button>${cc.wa ? `<a class="btn gold" target="_blank" rel="noopener" href="https://wa.me/${U.waNumber(cc.wa)}?text=${encodeURIComponent(`Yth. ${cc.pic || cc.name}, berikut tautan untuk melihat tagihan Anda di ${DB.s.settings.company.name}: ${url}`)}">Kirim lewat WhatsApp</a>` : ''}<button class="btn danger" type="button" id="prenew">Ganti tautan (cabut yang lama)</button></div>`,
          onOpen: (m) => { U.$('#pcopy', m).onclick = () => navigator.clipboard.writeText(url).then(() => U.toast('Tautan disalin', 'ok')); U.$('#prenew', m).onclick = () => { m.remove(); gen(); }; } });
      };
      const gen = () => { Svc.saveCustomer({ ...DB.get('customers', id), portalToken: Crypto.randomSecret() + Crypto.randomSecret().slice(0, 8) }, id); show(); };
      if (DB.get('customers', id).portalToken) show(); else gen();
    };
  }

  // ================= BARANG & JASA =================
  function productForm(p, kind, onSaved) {
    const showCost = Auth.can('cost.view');
    U.modal({
      title: p.id ? `Ubah ${kind} — ${p.code}` : `Tambah ${kind}`, size: 'lg',
      body: `<form class="form-grid">
        <div class="field"><label>Kode ${kind}</label><input class="input" name="code" value="${e(p.code || '')}" placeholder="Kosongkan untuk kode otomatis"></div>
        <div class="field"><label>Kategori</label><select class="input" name="kind">${U.opt([{ v: 'barang', l: 'Barang' }, { v: 'jasa', l: 'Jasa' }], p.kind || kind, 'v', 'l')}</select></div>
        <div class="field full"><label>Nama ${kind} <span class="req">*</span></label><input class="input" name="name" value="${e(p.name)}" required></div>
        <div class="field full"><label>Kategori usaha</label><select class="input" name="categoryId">${U.opt(DB.s.categories, p.categoryId, 'id', 'name', '— Pilih kategori usaha —')}</select></div>
        <div class="field"><label>Merek</label><input class="input" name="brand" value="${e(p.brand)}"></div>
        <div class="field"><label>Tipe/Model</label><input class="input" name="model" value="${e(p.model)}"></div>
        <div class="field"><label>Satuan</label><input class="input" name="unit" list="units" value="${e(p.unit || (kind === 'jasa' ? 'jasa' : 'unit'))}"><datalist id="units">${UNITS.map(u => `<option value="${u}">`).join('')}</datalist></div>
        <div class="field"><label>Pajak</label><select class="input" name="taxId">${UI.taxOptions(p.taxId)}</select></div>
        ${showCost ? `<div class="field"><label>Harga modal (internal)</label><input class="input" name="cost" data-money value="${e(p.cost || 0)}"></div>` : ''}
        <div class="field"><label>Harga jual <span class="req">*</span></label><input class="input" name="price" data-money value="${e(p.price || 0)}"></div>
        <div class="field full"><label>Deskripsi</label><textarea class="input" name="desc" rows="2">${e(p.desc)}</textarea></div>
        <div class="field"><label>Status</label><select class="input" name="status">${U.opt(['Aktif', 'Nonaktif'], p.status || 'Aktif')}</select></div>
        ${(p.kind || kind) === 'barang' ? `<div class="field"><label>Stok minimum (peringatan)</label><input class="input" name="minStock" type="number" min="0" step="any" value="${e(p.minStock ?? '')}" placeholder="mis. 5"></div>
        <div class="field full"><label class="check"><input type="checkbox" name="trackStock" ${p.trackStock === false ? '' : 'checked'}> Hitung stok barang ini (masuk dari pembelian, keluar saat faktur terbit)</label></div>` : ''}</form>`,
      onOpen: (m) => U.bindMoney(m),
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { const d = U.formData(U.$('form', m)); if (!showCost) delete d.cost; if ('minStock' in d) d.minStock = d.minStock === '' ? '' : U.num(d.minStock); if (U.$('[name=trackStock]', m)) d.trackStock = !!U.$('[name=trackStock]', m).checked; Svc.saveProduct(d, p.id); U.toast('Tersimpan', 'ok'); onSaved(); } }],
    });
  }
  const productPage = (kind) => ({
    title: kind === 'barang' ? 'Data Barang' : 'Data Jasa',
    render(el) {
      const can = Auth.can('master.edit'), cost = Auth.can('cost.view');
      el.innerHTML = UI.head(this.title, kind === 'barang' ? 'Daftar barang dan harga' : 'Daftar layanan dan tarif', can ? `<button class="btn primary" id="add">+ Tambah ${kind}</button>` : '') + '<div id="dt"></div>';
      let catF = '';
      const cat = (id) => (DB.s.categories.find(c => c.id === id) || {}).name || '-';
      const dt = UI.dataTable(U.$('#dt'), {
        toolbar: `<select class="input" id="fc"><option value="">Semua kategori usaha</option>${U.opt(DB.s.categories, '', 'id', 'name')}</select>`,
        rows: () => DB.s.products.filter(p => p.kind === kind && (!catF || p.categoryId === catF)),
        search: p => `${p.code} ${p.name} ${p.brand} ${p.model} ${cat(p.categoryId)}`, sort: 0, dir: 1, pageSize: 20,
        empty: `Belum ada data ${kind}`, emptyHint: 'Masukkan daftar beserta harga jualnya agar bisa dipilih saat membuat faktur.', emptyIcon: kind === 'barang' ? 'box' : 'tool', emptyAction: can ? `Tambah ${kind}` : '', onEmptyAction: () => U.$('#add').click(),
        columns: [
          { label: 'Kode', render: p => `<b>${e(p.code)}</b>`, sortVal: p => p.code },
          { label: `Nama ${kind}`, render: p => `<b>${e(p.name)}</b>${p.desc ? `<div class="small muted">${e(p.desc)}</div>` : ''}`, sortVal: p => p.name },
          { label: 'Kategori usaha', render: p => `<span class="small">${e(cat(p.categoryId))}</span>` },
          { label: 'Merek / Tipe', render: p => e([p.brand, p.model].filter(Boolean).join(' / ') || '-') },
          { label: 'Satuan', render: p => e(p.unit) },
          ...(cost ? [{ label: 'Harga modal', num: true, render: p => U.rp(p.cost), sortVal: p => p.cost }] : []),
          { label: 'Harga jual', num: true, render: p => `<b>${U.rp(p.price)}</b>${cost && p.cost ? `<div class="small muted">Margin ${Math.round((p.price - p.cost) / p.price * 100)}%</div>` : ''}`, sortVal: p => p.price },
          { label: 'Pajak', render: p => e((DB.s.settings.taxes.find(t => t.id === p.taxId) || {}).name || '-') },
          { label: 'Status', render: p => p.status === 'Aktif' ? UI.pill('Aktif', 'b-lunas') : UI.pill('Nonaktif', 'b-batal') },
          { label: '', cls: 'act', render: p => can ? `<button class="btn sm" data-edit="${p.id}">Ubah</button>` : '' },
        ],
      });
      U.$('#fc').onchange = (ev) => { catF = ev.target.value; dt.redraw(); };
      el.onclick = (ev) => { const b = ev.target.closest('[data-edit]'); if (b) productForm(DB.get('products', b.dataset.edit), kind, dt.redraw); };
      const add = U.$('#add'); if (add) add.onclick = () => productForm({}, kind, dt.redraw);
    },
  });
  Pages.barang = productPage('barang');
  Pages.jasa = productPage('jasa');

  // ================= KONTRAK =================
  function contractBadge(k) {
    if (k.status === 'Dibatalkan') return UI.pill('Dibatalkan', 'b-batal');
    if (k.status === 'Selesai' || (k.end && k.end < U.today())) return UI.pill('Berakhir', 'b-draf');
    const left = k.end ? U.diffDays(k.end, U.today()) : 999;
    return left <= 30 ? UI.pill(`Berakhir ${left} hari lagi`, 'b-lewat') : UI.pill('Aktif', 'b-lunas');
  }
  Pages._contractBadge = contractBadge;
  function contractForm(k = {}, onSaved) {
    let ed;
    U.modal({
      title: k.id ? `Ubah kontrak — ${k.no}` : 'Tambah kontrak', size: 'xl',
      body: `<form class="form-grid g3">
        <div class="field"><label>Nomor kontrak</label><input class="input" value="${e(k.no || DB.previewNo('KTR', k.start || U.today()) + ' (otomatis)')}" readonly></div>
        <div class="field" style="grid-column:span 2"><label>Pelanggan <span class="req">*</span></label><select class="input" name="customerId">${UI.custOptions(k.customerId)}</select></div>
        <div class="field" style="grid-column:span 2"><label>Judul / pekerjaan <span class="req">*</span></label><input class="input" name="title" value="${e(k.title)}"></div>
        <div class="field"><label>No. SPK / kontrak pelanggan</label><input class="input" name="spkNo" value="${e(k.spkNo)}"></div>
        <div class="field"><label>Tanggal mulai</label><input class="input" type="date" name="start" value="${e(k.start || U.today())}"></div>
        <div class="field"><label>Tanggal berakhir</label><input class="input" type="date" name="end" value="${e(k.end || U.addDays(U.addMonths(U.today(), 12), -1))}"></div>
        <div class="field"><label>Status</label><select class="input" name="status">${U.opt(['Aktif', 'Selesai', 'Dibatalkan'], k.status || 'Aktif')}</select></div>
        <div class="field full"><label>Rincian kontrak</label><div id="items"></div></div>
        <div class="field full"><label>Catatan</label><textarea class="input" name="notes" rows="2">${e(k.notes)}</textarea></div>
        <div class="field full"><label>Lampiran kontrak (PDF/gambar, maks. 2 MB)</label><input class="input" type="file" id="att" accept=".pdf,image/*">${k.attachment ? `<span class="hint">Lampiran saat ini: ${e(k.attachment.name)}</span>` : ''}</div></form>`,
      onOpen: (m) => { ed = UI.itemsEditor(U.$('#items', m), k, { noExtra: true, noGlobalDisc: true }); },
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: async (m) => {
        const d = { ...U.formData(U.$('form', m)), ...ed.value() };
        const f = U.$('#att', m).files[0]; if (f) d.attachment = await U.fileToDataURL(f);
        const s = Svc.saveContract(d, k.id); U.toast('Kontrak tersimpan', 'ok'); onSaved && onSaved(s);
      } }],
    });
  }
  function contractDetail(k) {
    const invs = DB.s.invoices.filter(i => i.contractId === k.id).sort(U.by('date'));
    const recs = DB.s.recurring.filter(r => r.contractId === k.id);
    U.modal({
      title: `Kontrak ${k.no}`, size: 'lg',
      body: `<div class="form-grid">${[['Pelanggan', Svc.custName(k.customerId)], ['Judul', k.title], ['No. SPK', k.spkNo || '-'], ['Periode', `${U.d(k.start)} s.d. ${U.d(k.end)}`], ['Nilai kontrak', U.rp(k.value)], ['Catatan', k.notes || '-']].map(([a, b]) => `<div><div class="small muted">${a}</div><div class="bold">${e(b)}</div></div>`).join('')}
        <div><div class="small muted">Status</div>${contractBadge(k)}</div>${k.attachment ? `<div><div class="small muted">Lampiran</div><button class="btn sm" id="att">Lihat ${e(k.attachment.name)}</button></div>` : ''}</div>
        <h4 style="margin:18px 0 6px">Penagihan berkala</h4>${recs.length ? recs.map(r => `<div class="list-row"><div class="grow"><a class="t" href="#/berkala?lihat=${r.id}">${e(r.name)}</a><div class="s">${e(r.period)} · ${U.rp(r.amount)} + pajak</div></div>${r.active ? UI.pill('Aktif', 'b-lunas') : UI.pill('Nonaktif', 'b-batal')}</div>`).join('') : `<p class="muted">Belum ada jadwal penagihan berkala. ${Auth.can('master.edit') ? `<a href="#/berkala?kontrak=${k.id}">Buat jadwal →</a>` : ''}</p>`}
        <h4 style="margin:18px 0 6px">Faktur terkait (${invs.length})</h4><div class="table-wrap"><table class="tbl"><tbody>${invs.map(i => `<tr><td><a href="#/faktur/${i.id}">${e(i.no || i.draftNo)}</a></td><td>${U.d(i.date)}</td><td>${e(i.period || '')}</td><td class="num">${U.rp(i.total)}</td><td>${Calc.invoiceBadge(i)}</td></tr>`).join('') || '<tr><td class="empty">Belum ada faktur</td></tr>'}</tbody></table></div>`,
      onOpen: (m) => { const a = U.$('#att', m); if (a) a.onclick = () => U.openAttachment(k.attachment); },
      buttons: [{ label: 'Tutup' }, ...(Auth.can('master.edit') ? [{ label: 'Ubah kontrak', cls: 'primary', onClick: () => { setTimeout(() => contractForm(k, () => App.render()), 0); } }] : [])],
    });
  }
  Pages.kontrak = {
    title: 'Data Kontrak',
    render(el, _, q) {
      const can = Auth.can('master.edit');
      el.innerHTML = UI.head('Data Kontrak', 'Kontrak dan SPK pelanggan', can ? '<button class="btn primary" id="add">+ Tambah kontrak</button>' : '') + '<div id="dt"></div>';
      const dt = UI.dataTable(U.$('#dt'), {
        empty: 'Belum ada kontrak', emptyHint: 'Catat kontrak/SPK pelanggan untuk penagihan berkala.', emptyIcon: 'file', emptyAction: can ? 'Tambah kontrak' : '', onEmptyAction: () => U.$('#add').click(),
        rows: () => DB.s.contracts.slice(), search: k => `${k.no} ${k.title} ${k.spkNo} ${Svc.custName(k.customerId)}`, sort: 3, dir: 1,
        columns: [
          { label: 'Nomor', render: k => `<a class="bold" href="#" data-view="${k.id}">${e(k.no)}</a>`, sortVal: k => k.no },
          { label: 'Pelanggan', render: k => `<a href="#/pelanggan/${k.customerId}">${e(Svc.custName(k.customerId))}</a>` },
          { label: 'Pekerjaan', render: k => `${e(k.title)}<div class="small muted">${e(k.spkNo || '')}</div>` },
          { label: 'Berakhir', render: k => `${U.d(k.start)} –<br>${U.d(k.end)}`, sortVal: k => k.end },
          { label: 'Nilai', num: true, render: k => U.rp(k.value), sortVal: k => k.value },
          { label: 'Faktur', num: true, render: k => DB.s.invoices.filter(i => i.contractId === k.id && i.status === 'terbit').length },
          { label: 'Status', render: contractBadge },
          { label: '', cls: 'act', render: k => `<button class="btn sm" data-view="${k.id}">Detail</button>${can ? ` <button class="btn sm" data-edit="${k.id}">Ubah</button>` : ''}` },
        ],
      });
      el.onclick = (ev) => {
        const v = ev.target.closest('[data-view]'); if (v) { ev.preventDefault(); contractDetail(DB.get('contracts', v.dataset.view)); }
        const b = ev.target.closest('[data-edit]'); if (b) contractForm(DB.get('contracts', b.dataset.edit), dt.redraw);
      };
      const add = U.$('#add'); if (add) add.onclick = () => contractForm({}, dt.redraw);
      if (q.lihat && DB.get('contracts', q.lihat)) contractDetail(DB.get('contracts', q.lihat));
    },
  };
})();
