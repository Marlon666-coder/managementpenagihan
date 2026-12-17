/* Persediaan barang: stok dihitung dari mutasi (pembelian masuk, faktur keluar, stok opname) */
'use strict';
(() => {
  const e = U.esc;
  const TYPE = { awal: 'Saldo awal', beli: 'Pembelian', jual: 'Penjualan', opname: 'Stok opname', batal_jual: 'Batal faktur', batal_beli: 'Batal pembelian' };
  const status = (p, q) => q < 0 ? ['Minus', 'b-lewat'] : q === 0 ? ['Habis', 'b-lewat'] : U.num(p.minStock) > 0 && q <= U.num(p.minStock) ? ['Menipis', 'b-belum'] : ['Aman', 'b-lunas'];
  const refLink = (m) => m.refType === 'INV' ? `#/faktur/${m.refId}` : m.refType === 'BLI' ? `#/pembelian/${m.refId}` : '#/persediaan?tab=opname';

  function card(p, branchId) {
    const showCost = Auth.can('cost.view');
    let run = 0;
    const ms = Ops.movesOf(p.id, branchId === '*' ? undefined : branchId).slice().sort((a, b) => a.date.localeCompare(b.date) || (a.at || '').localeCompare(b.at || ''));
    const rows = ms.map(m => { run += m.qty; return { m, run }; });
    U.modal({
      title: `Kartu stok — ${p.name}`, size: 'xl',
      body: `<div class="summary-box" style="margin-bottom:12px"><div class="r"><span>${e(p.code)} · ${e(p.unit || '')}</span><b>Stok akhir ${U.fmtN(run)} ${e(p.unit || '')}</b></div>${showCost ? `<div class="r"><span>Harga pokok rata-rata</span><b>${U.rp(Ops.avgCost(p.id))}</b></div>` : ''}</div>
        <div class="table-wrap" style="max-height:60vh"><table class="tbl"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Referensi</th>${Ops.multi() ? '<th>Cabang</th>' : ''}<th class="num">Masuk</th><th class="num">Keluar</th><th class="num">Saldo</th>${showCost ? '<th class="num">Harga pokok</th>' : ''}</tr></thead><tbody>
        ${rows.map(({ m, run: r }) => `<tr><td>${U.d(m.date)}</td><td>${TYPE[m.type] || m.type}</td><td><a href="${refLink(m)}">${e(m.refNo || '-')}</a>${m.note ? `<div class="small muted">${e(m.note)}</div>` : ''}</td>${Ops.multi() ? `<td>${e(Ops.brName(m.branchId))}</td>` : ''}
          <td class="num">${m.qty > 0 ? U.fmtN(m.qty) : ''}</td><td class="num">${m.qty < 0 ? U.fmtN(-m.qty) : ''}</td><td class="num bold">${U.fmtN(r)}</td>${showCost ? `<td class="num">${U.rp(m.cost)}</td>` : ''}</tr>`).join('') || '<tr><td colspan="8" class="muted">Belum ada mutasi stok</td></tr>'}</tbody></table></div>`,
    });
  }
  function adjustForm(kind, onSaved) {
    const prods = DB.s.products.filter(p => Ops.tracked(p) && p.status !== 'Nonaktif').sort(U.by('name', 1));
    const showCost = Auth.can('cost.view');
    U.modal({
      title: kind === 'awal' ? 'Saldo awal stok' : 'Stok opname (hitung fisik)', size: 'xl',
      body: `<form class="form-grid g3" id="af"><div class="field"><label>Tanggal</label><input class="input" type="date" name="date" value="${U.today()}" max="${U.today()}"></div>${UI.scopeFields({})}
          <div class="field full"><label>Keterangan</label><input class="input" name="note" placeholder="${kind === 'awal' ? 'Stok sebelum aplikasi dipakai' : 'mis. Stok opname akhir bulan'}"></div></form>
        <p class="hint">${kind === 'awal' ? 'Isi jumlah barang yang ada di gudang saat mulai memakai aplikasi beserta harga pokok per satuan.' : 'Isi jumlah fisik hasil hitung di gudang. Kosongkan barang yang tidak dihitung. Selisih dengan stok sistem dicatat sebagai penyesuaian.'}</p>
        <div class="table-wrap" style="max-height:52vh"><table class="tbl"><thead><tr><th>Barang</th><th class="num">Stok sistem</th><th style="width:140px">Jumlah fisik</th>${kind === 'awal' && showCost ? '<th style="width:170px">Harga pokok / satuan</th>' : ''}<th class="num">Selisih</th></tr></thead><tbody>
        ${prods.map(p => `<tr data-p="${p.id}"><td><b>${e(p.name)}</b><div class="small muted">${e(p.code)} · ${e(p.unit || '')}</div></td><td class="num" data-sys></td><td><input class="input num" type="number" step="any" min="0" data-c></td>
          ${kind === 'awal' && showCost ? `<td><input class="input num" data-cost value="${U.fmtN(p.cost || 0)}"></td>` : ''}<td class="num" data-diff></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Belum ada barang berstok. Tambahkan di Data Barang.</td></tr>'}</tbody></table></div>`,
      onOpen: (m) => {
        UI.bindScope(m);
        const br = () => { const b = U.$('[name=branchId]', m); return b ? b.value : ''; };
        const upd = () => U.$$('tr[data-p]', m).forEach(tr => {
          const sys = Ops.stockOf(tr.dataset.p, br()); U.$('[data-sys]', tr).textContent = U.fmtN(sys);
          const c = U.$('[data-c]', tr).value; const d = c === '' ? '' : Math.round((U.num(c) - sys) * 1000) / 1000;
          U.$('[data-diff]', tr).innerHTML = d === '' ? '' : `<b class="${d > 0 ? 'text-ok' : d < 0 ? 'text-danger' : 'muted'}">${d > 0 ? '+' : ''}${U.fmtN(d)}</b>`;
        });
        U.$$('[data-c]', m).forEach(i => i.oninput = upd);
        const b = U.$('[name=branchId]', m); if (b) b.addEventListener('change', upd);
        U.$$('[data-cost]', m).forEach(i => i.onblur = () => { i.value = U.fmtN(U.toInt(i.value)); });
        upd();
      },
      buttons: [{ label: 'Batal' }, { label: 'Simpan penyesuaian', cls: 'primary', onClick: (m) => {
        const d = U.formData(U.$('#af', m)); d.kind = kind;
        d.lines = U.$$('tr[data-p]', m).map(tr => ({ productId: tr.dataset.p, countQty: U.$('[data-c]', tr).value === '' ? '' : U.num(U.$('[data-c]', tr).value), cost: U.$('[data-cost]', tr) ? U.toInt(U.$('[data-cost]', tr).value) : 0 }));
        const a = Ops.saveAdjustment(d); U.toast(`Penyesuaian ${a.no} tersimpan`, 'ok'); onSaved();
      } }],
    });
  }

  Pages.persediaan = {
    title: 'Persediaan',
    render(el, _, q) {
      const tab = q.tab || 'stok', showCost = Auth.can('cost.view');
      const sc = Ops.scope(); let br = q.cabang ?? (sc.b || '*');
      const prods = DB.s.products.filter(p => Ops.tracked(p));
      const qty = (p) => br === '*' ? Ops.stockOf(p.id) : Ops.stockOf(p.id, br);
      const value = U.sum(prods, p => Math.max(0, qty(p)) * Ops.avgCost(p.id));
      const low = prods.filter(p => p.status !== 'Nonaktif' && status(p, qty(p))[0] !== 'Aman');
      el.innerHTML = `${UI.head('Persediaan Barang', 'Stok dihitung otomatis: masuk dari pembelian yang diterima, keluar saat faktur terbit, disesuaikan lewat stok opname', Auth.can('stock.manage') ? '<button class="btn" id="aw">Saldo awal stok</button><button class="btn primary" id="op">Stok opname</button>' : '')}
        <div class="grid g4 kpis">${UI.kpi('Barang berstok', String(prods.length), `${prods.filter(p => qty(p) > 0).length} tersedia`)}${showCost ? UI.kpi('Nilai persediaan', U.rp(value), 'harga pokok rata-rata') : ''}
          ${UI.kpi('Stok menipis', String(low.filter(p => qty(p) > 0).length), 'di bawah stok minimum', 'warn')}${UI.kpi('Stok habis / minus', String(low.filter(p => qty(p) <= 0).length), '', 'danger')}</div>
        <div class="tabs" style="margin-top:16px">${[['stok', 'Daftar stok'], ['mutasi', 'Mutasi stok'], ['opname', 'Riwayat penyesuaian']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div><div id="dt"></div>`;
      U.$$('[data-t]', el).forEach(b => b.onclick = () => App.go('#/persediaan?tab=' + b.dataset.t));
      const brSel = DB.s.branches.length ? `<select class="input" id="fb"><option value="*">Semua lokasi</option><option value="" ${br === '' ? 'selected' : ''}>Kantor pusat</option>${DB.s.branches.map(b => `<option value="${b.id}" ${br === b.id ? 'selected' : ''}>${e(b.name)}</option>`).join('')}</select>` : '';
      if (tab === 'stok') {
        const f = { st: q.st || '' };
        const dt = UI.dataTable(U.$('#dt'), {
          toolbar: `${brSel}<select class="input" id="fs">${U.opt([{ v: '', l: 'Semua status' }, { v: 'Aman', l: 'Aman' }, { v: 'Menipis', l: 'Menipis' }, { v: 'Habis', l: 'Habis' }, { v: 'Minus', l: 'Minus' }], f.st, 'v', 'l')}</select>`,
          rows: () => prods.filter(p => !f.st || status(p, qty(p))[0] === f.st), search: p => `${p.code} ${p.name} ${p.brand} ${p.model}`, sort: 1, dir: 1,
          empty: 'Belum ada barang berstok', emptyIcon: 'stack', emptyAction: 'Tambah barang', onEmptyAction: () => App.go('#/barang'),
          columns: [
            { label: 'Kode', render: p => `<b>${e(p.code)}</b>`, sortVal: p => p.code },
            { label: 'Barang', render: p => `${e(p.name)}${p.status === 'Nonaktif' ? ' ' + UI.pill('Nonaktif', 'b-draf') : ''}<div class="small muted">${e([p.brand, p.model].filter(Boolean).join(' · '))}</div>`, sortVal: p => p.name },
            { label: 'Stok', num: true, render: p => `<b>${U.fmtN(qty(p))}</b> <span class="muted small">${e(p.unit || '')}</span>`, sortVal: p => qty(p) },
            { label: 'Minimum', num: true, render: p => U.num(p.minStock) ? U.fmtN(p.minStock) : '-' },
            ...(showCost ? [{ label: 'Harga pokok', num: true, render: p => U.rp(Ops.avgCost(p.id)) }, { label: 'Nilai', num: true, render: p => U.rp(Math.max(0, qty(p)) * Ops.avgCost(p.id)), sortVal: p => qty(p) * Ops.avgCost(p.id) }] : []),
            { label: 'Status', render: p => { const [l, c] = status(p, qty(p)); return `<span class="badge ${c}">${l}</span>`; } },
            { label: '', cls: 'act', render: p => `<button class="btn sm" data-card="${p.id}">Kartu stok</button>` },
          ],
          footer: showCost ? (rs => `<tr><td colspan="5">TOTAL NILAI</td><td class="num">${U.rp(U.sum(rs, p => Math.max(0, qty(p)) * Ops.avgCost(p.id)))}</td><td colspan="2"></td></tr>`) : null,
          after: (b) => U.$$('[data-card]', b).forEach(x => x.onclick = () => card(DB.get('products', x.dataset.card), br)),
        });
        U.$('#fs').onchange = (ev) => { f.st = ev.target.value; dt.redraw(); };
      } else if (tab === 'mutasi') {
        UI.dataTable(U.$('#dt'), {
          toolbar: brSel, rows: () => DB.s.stockMoves.filter(m => br === '*' || (m.branchId || '') === br), search: m => `${m.refNo} ${(DB.get('products', m.productId) || {}).name} ${TYPE[m.type]}`, sort: 0, pageSize: 25,
          empty: 'Belum ada mutasi stok', emptyIcon: 'stack',
          columns: [{ label: 'Tanggal', render: m => U.d(m.date), sortVal: m => m.date + (m.at || '') }, { label: 'Barang', render: m => e((DB.get('products', m.productId) || {}).name || '-') }, { label: 'Jenis', render: m => TYPE[m.type] || m.type },
            { label: 'Referensi', render: m => `<a href="${refLink(m)}">${e(m.refNo || '-')}</a>` }, ...(Ops.multi() ? [{ label: 'Lokasi', render: m => e(Ops.brName(m.branchId)) }] : []),
            { label: 'Jumlah', num: true, render: m => `<b class="${m.qty > 0 ? 'text-ok' : 'text-danger'}">${m.qty > 0 ? '+' : ''}${U.fmtN(m.qty)}</b>` }, { label: 'Oleh', render: m => e(m.by || '') }],
        });
      } else {
        UI.dataTable(U.$('#dt'), {
          rows: () => DB.s.stockAdjustments.filter(a => Ops.inScope(a)), search: a => `${a.no} ${a.note}`, sort: 1, empty: 'Belum ada penyesuaian stok', emptyIcon: 'stack',
          columns: [{ label: 'Nomor', render: a => `<b>${e(a.no)}</b>`, sortVal: a => a.no }, { label: 'Tanggal', render: a => U.d(a.date), sortVal: a => a.date + a.no }, { label: 'Jenis', render: a => a.kind === 'awal' ? 'Saldo awal stok' : 'Stok opname' },
            { label: 'Rincian', render: a => a.lines.filter(l => l.diff).map(l => `${e((DB.get('products', l.productId) || {}).name || '-')} <b class="${l.diff > 0 ? 'text-ok' : 'text-danger'}">${l.diff > 0 ? '+' : ''}${U.fmtN(l.diff)}</b>`).join('<br>') },
            ...(showCost ? [{ label: 'Nilai selisih', num: true, render: a => U.rpS(U.sum(a.lines, l => Math.round(l.diff * l.cost))) }] : []), { label: 'Keterangan', render: a => `${e(a.note || '-')}<div class="small muted">${e(a.by)}</div>` }],
        });
      }
      const fb = U.$('#fb', el); if (fb) fb.onchange = () => App.go(`#/persediaan?tab=${tab}&cabang=${fb.value}`);
      const op = U.$('#op', el); if (op) op.onclick = () => adjustForm('opname', () => App.render());
      const aw = U.$('#aw', el); if (aw) aw.onclick = () => adjustForm('awal', () => App.render());
    },
  };
})();
