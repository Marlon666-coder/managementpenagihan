/* Impor data dari Excel: pelanggan, barang & jasa, saldo awal piutang */
'use strict';
(() => {
  const e = U.esc;
  const SHEETS = {
    Pelanggan: {
      perm: 'customer.add', label: 'Pelanggan',
      cols: ['Kode (kosongkan = otomatis)', 'Nama Pelanggan*', 'Jenis* (Pemerintah/Swasta/Perorangan)', 'Nama Instansi', 'Penanggung Jawab', 'Alamat', 'Kabupaten/Kota', 'Telepon', 'WhatsApp', 'Email', 'NPWP', 'NIK', 'Batas Kredit', 'Termin (Tunai/7 hari/14 hari/30 hari)', 'Status (Aktif/Nonaktif)', 'Catatan'],
      keys: ['code', 'name', 'type', 'institution', 'pic', 'address', 'city', 'phone', 'wa', 'email', 'npwp', 'nik', 'creditLimit', 'term', 'status', 'notes'],
      example: ['', 'CONTOH - PT Maju Bersama', 'Swasta', 'PT Maju Bersama', 'Budi Hartono', 'Jl. Contoh No. 1', 'Balikpapan', '0542-123456', '081200000000', 'keuangan@contoh.co.id', '', '', 50000000, '30 hari', 'Aktif', ''],
    },
    Barang_Jasa: {
      perm: 'master.edit', label: 'Barang & jasa',
      cols: ['Kode (kosongkan = otomatis)', 'Nama Barang/Jasa*', 'Jenis* (Barang/Jasa)', 'Kategori Usaha', 'Merek', 'Tipe/Model', 'Satuan', 'Harga Modal', 'Harga Jual*', 'Pajak (Tanpa Pajak/PPN 11%/PPN 12%)', 'Deskripsi', 'Status (Aktif/Nonaktif)'],
      keys: ['code', 'name', 'kind', 'category', 'brand', 'model', 'unit', 'cost', 'price', 'tax', 'desc', 'status'],
      example: ['', 'CONTOH - Kamera CCTV 4MP', 'Barang', 'Penjualan perangkat CCTV', 'Hikvision', 'DS-2CD1143', 'unit', 520000, 750000, 'PPN 11%', '', 'Aktif'],
    },
    Saldo_Awal: {
      perm: 'invoice.issue', label: 'Saldo awal piutang',
      cols: ['Nama atau Kode Pelanggan*', 'Tanggal* (DD/MM/YYYY)', 'Nomor Faktur Lama', 'Nominal Utang*', 'Jatuh Tempo (DD/MM/YYYY)', 'Keterangan Asal Utang'],
      keys: ['customer', 'date', 'oldInvoiceNo', 'amount', 'dueDate', 'note'],
      example: ['CONTOH - PT Maju Bersama', '01/12/2026', 'INV-LAMA/2026/001', 12500000, '31/12/2026', 'Sisa tagihan sebelum aplikasi digunakan'],
    },
  };

  async function xlsx() { if (typeof XLSX === 'undefined') await Docs.loadScript('assets/vendor/xlsx.full.min.js'); return XLSX; }
  const norm = (s) => String(s ?? '').trim();
  const low = (s) => norm(s).toLowerCase();
  const isExample = (row) => Object.values(row).some(v => /^contoh\b/i.test(norm(v)));
  function toDate(v) {
    if (v instanceof Date && !isNaN(v)) return new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (typeof v === 'number' && v > 20000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 10); }
    const s = norm(v); let m;
    if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return s;
    return '';
  }

  async function downloadTemplate() {
    const X = await xlsx();
    const wb = X.utils.book_new();
    const guide = [['PETUNJUK IMPOR DATA — ' + DB.s.settings.company.name], [],
      ['1. Isi sheet Pelanggan, Barang_Jasa dan/atau Saldo_Awal. Sheet yang tidak dipakai boleh dibiarkan kosong.'],
      ['2. Kolom bertanda * wajib diisi. Baris yang diawali "CONTOH" otomatis dilewati — boleh dihapus.'],
      ['3. Tanggal ditulis DD/MM/YYYY, contoh 31/12/2026. Nominal ditulis angka tanpa titik, contoh 12500000.'],
      ['4. Saldo_Awal merujuk pelanggan berdasarkan nama atau kode — pelanggan baru di sheet Pelanggan boleh langsung dipakai.'],
      ['5. Data yang sudah ada (nama/kode sama) dilewati, kecuali Anda mencentang "Perbarui data yang sudah ada".'],
      ['6. Unggah berkas di menu Impor Excel, periksa pratinjau, lalu klik Impor.'], [],
      ['Kategori usaha yang tersedia:'], ...DB.s.categories.map(c => ['   ' + c.name]), [],
      ['Pilihan pajak:'], ...DB.s.settings.taxes.map(t => ['   ' + t.name])];
    const g = X.utils.aoa_to_sheet(guide); g['!cols'] = [{ wch: 110 }];
    X.utils.book_append_sheet(wb, g, 'Petunjuk');
    Object.entries(SHEETS).forEach(([name, d]) => {
      const ws = X.utils.aoa_to_sheet([d.cols, d.example]);
      ws['!cols'] = d.cols.map(c => ({ wch: Math.max(14, Math.min(40, c.length + 2)) }));
      X.utils.book_append_sheet(wb, ws, name);
    });
    X.writeFile(wb, 'template-impor-metha.xlsx');
  }

  // Baca berkas → baris per sheet (berdasarkan urutan kolom template)
  async function parse(file) {
    const X = await xlsx();
    const wb = X.read(await file.arrayBuffer(), { cellDates: true });
    const out = {};
    Object.entries(SHEETS).forEach(([name, d]) => {
      const ws = wb.Sheets[name] || wb.Sheets[Object.keys(wb.Sheets).find(n => low(n).replace(/[^a-z]/g, '') === low(name).replace(/[^a-z]/g, ''))];
      if (!ws) { out[name] = []; return; }
      const aoa = X.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      out[name] = aoa.slice(1).map((r, i) => ({ _row: i + 2, ...Object.fromEntries(d.keys.map((k, j) => [k, r[j] ?? ''])) }))
        .filter(r => d.keys.some(k => norm(r[k]) !== ''));
    });
    return out;
  }

  // Validasi & rencana impor
  function plan(data, update) {
    const custByName = new Map(DB.s.customers.map(c => [low(c.name), c])), custByCode = new Map(DB.s.customers.map(c => [low(c.code), c]));
    const prodByName = new Map(DB.s.products.map(p => [low(p.name), p])), prodByCode = new Map(DB.s.products.map(p => [low(p.code), p]));
    const newCust = new Set();
    const res = { Pelanggan: [], Barang_Jasa: [], Saldo_Awal: [] };
    data.Pelanggan.forEach(r => {
      const it = { r, st: 'ok', msg: '' };
      if (isExample(r)) { it.st = 'skip'; it.msg = 'Baris contoh'; }
      else if (!norm(r.name)) { it.st = 'err'; it.msg = 'Nama wajib diisi'; }
      else {
        const type = ['Pemerintah', 'Swasta', 'Perorangan'].find(t => low(t) === low(r.type));
        if (!type) { it.st = 'err'; it.msg = 'Jenis harus Pemerintah/Swasta/Perorangan'; }
        else if (norm(r.email) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(norm(r.email))) { it.st = 'err'; it.msg = 'Format email salah'; }
        else {
          const ex = (norm(r.code) && custByCode.get(low(r.code))) || custByName.get(low(r.name));
          it.data = { name: norm(r.name), type, institution: norm(r.institution), pic: norm(r.pic), address: norm(r.address), city: norm(r.city), phone: norm(r.phone), wa: norm(r.wa), email: norm(r.email),
            npwp: norm(r.npwp), nik: norm(r.nik).replace(/\D/g, ''), creditLimit: U.toInt(r.creditLimit), term: norm(r.term) || '30 hari', status: low(r.status) === 'nonaktif' ? 'Nonaktif' : 'Aktif', notes: norm(r.notes) };
          if (norm(r.code) && !ex) it.data.code = norm(r.code);
          if (ex) { it.existing = ex; if (update) { it.st = 'upd'; it.msg = 'Perbarui ' + ex.code; } else { it.st = 'skip'; it.msg = 'Sudah ada (' + ex.code + ')'; } }
          else if (newCust.has(low(r.name))) { it.st = 'skip'; it.msg = 'Duplikat di berkas'; }
          else newCust.add(low(r.name));
        }
      }
      res.Pelanggan.push(it);
    });
    const newProd = new Set();
    data.Barang_Jasa.forEach(r => {
      const it = { r, st: 'ok', msg: '' };
      const kind = low(r.kind) === 'jasa' ? 'jasa' : low(r.kind) === 'barang' ? 'barang' : '';
      if (isExample(r)) { it.st = 'skip'; it.msg = 'Baris contoh'; }
      else if (!norm(r.name)) { it.st = 'err'; it.msg = 'Nama wajib diisi'; }
      else if (!kind) { it.st = 'err'; it.msg = 'Jenis harus Barang atau Jasa'; }
      else if (U.toInt(r.price) <= 0) { it.st = 'err'; it.msg = 'Harga jual wajib diisi'; }
      else {
        const cat = DB.s.categories.find(c => low(c.name) === low(r.category));
        const tax = DB.s.settings.taxes.find(t => low(t.name) === low(r.tax)) || DB.s.settings.taxes.find(t => t.id === DB.s.settings.defaultTaxId);
        if (norm(r.category) && !cat) it.msg = 'Kategori tidak dikenal, dikosongkan';
        const ex = (norm(r.code) && prodByCode.get(low(r.code))) || prodByName.get(low(r.name));
        it.data = { kind, name: norm(r.name), categoryId: cat ? cat.id : '', brand: norm(r.brand), model: norm(r.model), unit: norm(r.unit) || (kind === 'jasa' ? 'jasa' : 'unit'), cost: U.toInt(r.cost), price: U.toInt(r.price), taxId: tax ? tax.id : '', desc: norm(r.desc), status: low(r.status) === 'nonaktif' ? 'Nonaktif' : 'Aktif' };
        if (norm(r.code) && !ex) it.data.code = norm(r.code);
        if (ex) { it.existing = ex; if (update) { it.st = 'upd'; it.msg = 'Perbarui ' + ex.code; } else { it.st = 'skip'; it.msg = 'Sudah ada (' + ex.code + ')'; } }
        else if (newProd.has(low(r.name))) { it.st = 'skip'; it.msg = 'Duplikat di berkas'; }
        else newProd.add(low(r.name));
      }
      res.Barang_Jasa.push(it);
    });
    data.Saldo_Awal.forEach(r => {
      const it = { r, st: 'ok', msg: '' };
      const date = toDate(r.date), due = toDate(r.dueDate) || date;
      const ref = low(r.customer);
      const cust = custByCode.get(ref) || custByName.get(ref);
      if (isExample(r)) { it.st = 'skip'; it.msg = 'Baris contoh'; }
      else if (!cust && !newCust.has(ref)) { it.st = 'err'; it.msg = 'Pelanggan tidak ditemukan'; }
      else if (!date) { it.st = 'err'; it.msg = 'Tanggal tidak valid (DD/MM/YYYY)'; }
      else if (U.toInt(r.amount) <= 0) { it.st = 'err'; it.msg = 'Nominal harus lebih dari 0'; }
      else if (due < date) { it.st = 'err'; it.msg = 'Jatuh tempo sebelum tanggal'; }
      else {
        const dup = cust && norm(r.oldInvoiceNo) && DB.s.openingBalances.find(o => o.status !== 'batal' && o.customerId === cust.id && low(o.oldInvoiceNo) === low(r.oldInvoiceNo));
        if (dup) { it.st = 'skip'; it.msg = 'Sudah tercatat (' + dup.no + ')'; }
        it.data = { custRef: ref, date, dueDate: due, oldInvoiceNo: norm(r.oldInvoiceNo), amount: U.toInt(r.amount), note: norm(r.note) };
      }
      res.Saldo_Awal.push(it);
    });
    return res;
  }

  const ST = { ok: ['Baru', 'b-lunas'], upd: ['Perbarui', 'b-sebagian'], skip: ['Dilewati', 'b-draf'], err: ['Error', 'b-lewat'] };

  Pages.impor = {
    title: 'Impor Data Excel', perm: 'customer.add',
    render(el) {
      el.innerHTML = `${UI.head('Impor Data dari Excel', 'Masukkan banyak pelanggan, barang/jasa, dan utang lama sekaligus', '<button class="btn gold" id="tpl">⬇️ Unduh template Excel</button>')}
        <div class="card"><div class="card-b"><ol style="margin:0;padding-left:20px;line-height:1.8"><li>Unduh template, isi sheet <b>Pelanggan</b>, <b>Barang_Jasa</b>, dan/atau <b>Saldo_Awal</b>.</li><li>Unggah berkas di bawah — data diperiksa dulu sebelum disimpan.</li><li>Periksa pratinjau, lalu klik <b>Impor</b>.</li></ol>
          <div class="toolbar" style="margin:14px 0 0"><input type="file" class="input" id="xf" accept=".xlsx,.xls,.csv" style="max-width:360px"><label class="check"><input type="checkbox" id="upd"> Perbarui data yang sudah ada (nama/kode sama)</label></div></div></div>
        <div id="prev" style="margin-top:16px"></div>`;
      U.$('#tpl').onclick = async () => { try { await downloadTemplate(); U.toast('Template diunduh', 'ok'); } catch (err) { U.toast(err.message, 'err'); } };
      let data = null;
      const show = () => {
        if (!data) return;
        const p = plan(data, U.$('#upd').checked);
        const count = (k, s) => p[k].filter(x => x.st === s).length;
        const blocks = Object.entries(SHEETS).map(([k, d]) => {
          const rows = p[k]; if (!rows.length) return '';
          const allowed = Auth.can(d.perm);
          const show = d.keys.slice(0, k === 'Saldo_Awal' ? 6 : 4);
          return `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>${d.label}</h3><span class="small muted">${count(k, 'ok')} baru · ${count(k, 'upd')} diperbarui · ${count(k, 'skip')} dilewati · <span class="${count(k, 'err') ? 'text-danger bold' : ''}">${count(k, 'err')} error</span></span>${allowed ? '' : '<span class="badge b-lewat" style="margin-left:auto">Anda tidak berhak mengimpor bagian ini</span>'}</div>
            <div class="table-wrap" style="max-height:340px;overflow:auto"><table class="tbl"><thead><tr><th>Baris</th>${show.map(key => `<th>${e(d.cols[d.keys.indexOf(key)].replace(/\s*\(.*\)|\*/g, ''))}</th>`).join('')}<th>Status</th></tr></thead><tbody>
            ${rows.map(x => `<tr><td>${x.r._row}</td>${show.map(key => `<td>${e(x.r[key] instanceof Date ? U.d(toDate(x.r[key])) : x.r[key])}</td>`).join('')}<td><span class="badge ${ST[x.st][1]}">${ST[x.st][0]}</span> <span class="small muted">${e(x.msg)}</span></td></tr>`).join('')}</tbody></table></div></div>`;
        }).join('');
        const total = Object.entries(SHEETS).reduce((n, [k, d]) => n + (Auth.can(d.perm) ? p[k].filter(x => x.st === 'ok' || x.st === 'upd').length : 0), 0);
        const errs = Object.values(p).reduce((n, a) => n + a.filter(x => x.st === 'err').length, 0);
        U.$('#prev').innerHTML = (blocks || '<div class="alert warn">Tidak ada data yang terbaca. Pastikan memakai template dan nama sheet tidak diubah.</div>') +
          (total ? `<div class="card"><div class="card-b" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">${errs ? `<span class="text-danger">${errs} baris error akan dilewati. Perbaiki di Excel lalu unggah ulang bila perlu.</span>` : '<span class="text-ok">Semua baris valid.</span>'}<button class="btn primary" id="go" style="margin-left:auto">Impor ${total} data</button></div></div>` : '');
        const go = U.$('#go'); if (go) go.onclick = async () => {
          if (!(await U.confirm(`Impor ${total} data ke database?`, 'Impor data', 'Impor'))) return;
          go.disabled = true; go.textContent = 'Mengimpor…';
          const done = { c: 0, p: 0, o: 0 }, fails = [];
          const run = (fn, label) => { try { fn(); return true; } catch (err) { fails.push(`${label}: ${err.message}`); return false; } };
          if (Auth.can('customer.add')) p.Pelanggan.forEach(x => { if (x.st === 'ok') run(() => Svc.saveCustomer(x.data), 'Pelanggan baris ' + x.r._row) && done.c++; if (x.st === 'upd') run(() => Svc.saveCustomer(x.data, x.existing.id), 'Pelanggan baris ' + x.r._row) && done.c++; });
          if (Auth.can('master.edit')) p.Barang_Jasa.forEach(x => { if (x.st === 'ok') run(() => Svc.saveProduct(x.data), 'Barang/jasa baris ' + x.r._row) && done.p++; if (x.st === 'upd') run(() => Svc.saveProduct({ ...x.data, code: x.existing.code }, x.existing.id), 'Barang/jasa baris ' + x.r._row) && done.p++; });
          if (Auth.can('invoice.issue')) {
            const byName = new Map(DB.s.customers.map(c => [low(c.name), c])), byCode = new Map(DB.s.customers.map(c => [low(c.code), c]));
            p.Saldo_Awal.forEach(x => { if (x.st !== 'ok') return; const c = byCode.get(x.data.custRef) || byName.get(x.data.custRef); if (!c) return fails.push(`Saldo awal baris ${x.r._row}: pelanggan tidak ditemukan`); const { custRef, ...d } = x.data; run(() => Svc.saveOpeningBalance({ ...d, customerId: c.id }), 'Saldo awal baris ' + x.r._row) && done.o++; });
          }
          DB.tx(() => DB.log('Impor', 'Excel', '', `${done.c} pelanggan, ${done.p} barang/jasa, ${done.o} saldo awal${fails.length ? `, ${fails.length} gagal` : ''}`));
          U.$('#prev').innerHTML = `<div class="alert ${fails.length ? 'warn' : 'info'}"><b>Impor selesai:</b> ${done.c} pelanggan, ${done.p} barang/jasa, ${done.o} saldo awal piutang.${fails.length ? '<br>' + fails.slice(0, 20).map(e).join('<br>') : ''}</div>`;
          U.toast('Impor selesai', 'ok'); data = null; U.$('#xf').value = '';
        };
      };
      U.$('#xf').onchange = async (ev) => {
        const f = ev.target.files[0]; if (!f) return;
        U.$('#prev').innerHTML = '<p class="muted">Membaca berkas…</p>';
        try { data = await parse(f); show(); } catch (err) { U.$('#prev').innerHTML = `<div class="alert danger">Berkas tidak dapat dibaca: ${e(err.message)}</div>`; }
      };
      U.$('#upd').onchange = show;
    },
  };
})();
