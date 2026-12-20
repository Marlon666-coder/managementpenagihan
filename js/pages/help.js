/* Bantuan & Tutorial: video tutorial (muncul saat masuk, bisa dilewati) dan panduan langkah demi langkah */
'use strict';
const Tutorial = (() => {
  const VIDEO = 'assets/tutorial.mp4?v=2';
  const NEVER = 'metha_tut_never', SEEN = 'metha_tut_seen';
  let chapters = null;
  const load = async () => {
    if (chapters) return chapters;
    try { const r = await fetch('assets/tutorial.json?v=2'); chapters = r.ok ? (await r.json()).chapters || [] : []; } catch { chapters = []; }
    return chapters;
  };
  const mm = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  // Pemutar video + daftar bab yang bisa dilompati
  function player(host, autoplay) {
    host.innerHTML = `<div class="tut"><video id="tutv" src="${VIDEO}" controls playsinline preload="metadata" ${autoplay ? 'autoplay muted' : ''}></video>
      <div class="tut-ch" id="tutch"><span class="muted small">Memuat daftar bab…</span></div></div>`;
    const v = U.$('#tutv', host);
    load().then(ch => {
      const box = U.$('#tutch', host);
      if (!ch.length) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="small muted" style="margin-bottom:6px">Lompat ke bagian:</div>' + ch.map((c, i) => `<button type="button" class="tut-b" data-t="${c.t}"><span>${i + 1}</span>${U.esc(c.title)}<em>${mm(c.t)}</em></button>`).join('');
      const btns = U.$$('[data-t]', box);
      btns.forEach(b => b.onclick = () => { v.currentTime = +b.dataset.t + 0.05; v.play().catch(() => {}); });
      v.addEventListener('timeupdate', () => { let k = 0; ch.forEach((c, i) => { if (v.currentTime >= c.t) k = i; }); btns.forEach((b, i) => b.classList.toggle('on', i === k)); });
    });
    return v;
  }
  function show(fromLogin) {
    let mref = null;
    const saveNever = () => { const n = mref && U.$('#tutnever', mref); if (n && n.checked) { try { localStorage.setItem(NEVER, '1'); } catch { /* */ } } };
    U.modal({
      title: 'Video tutorial: cara memakai aplikasi penagihan', size: 'xl',
      body: `<p class="muted" style="margin-top:0">Tonton sekilas cara membuat faktur, mengirim tagihan, dan mencatat pembayaran. Klik nama bagian untuk melompat, atau tekan <b>Lewati</b> untuk langsung bekerja.</p><div id="tuthost"></div>
        ${fromLogin ? `<label class="check" style="margin-top:12px"><input type="checkbox" id="tutnever"><span>Jangan tampilkan lagi saat masuk (tetap bisa dibuka dari menu <b>Bantuan & Tutorial</b>)</span></label>` : ''}`,
      onOpen: (m) => { mref = m; player(U.$('#tuthost', m), !!fromLogin); },
      buttons: [{ label: fromLogin ? 'Lewati, langsung bekerja' : 'Tutup', cls: fromLogin ? 'primary' : '' }],
      onClose: () => { const v = mref && U.$('#tutv', mref); if (v) v.pause(); saveNever(); },
    });
  }
  // Dipanggil setelah halaman aplikasi tampil: sekali setiap kali masuk
  function maybeShow() {
    try {
      if (localStorage.getItem(NEVER) === '1' || sessionStorage.getItem(SEEN) === '1') return;
      sessionStorage.setItem(SEEN, '1');
    } catch { return; }
    if (location.hash.startsWith('#/portal') || location.hash.startsWith('#/verifikasi')) return;
    setTimeout(() => show(true), 600);
  }
  const reset = () => { try { sessionStorage.removeItem(SEEN); } catch { /* */ } };
  const never = (v) => { try { v ? localStorage.setItem(NEVER, '1') : localStorage.removeItem(NEVER); } catch { /* */ } };
  const isNever = () => { try { return localStorage.getItem(NEVER) === '1'; } catch { return false; } };
  return { show, player, maybeShow, reset, never, isNever };
})();

(() => {
  const e = U.esc;
  // Panduan singkat: [judul, kapan dipakai, langkah-langkah, link]
  const GUIDES = [
    ['Membuat dan menerbitkan faktur', 'Saat pekerjaan/barang sudah diserahkan dan akan ditagih.', [
      'Klik <b>Faktur Penagihan → + Buat faktur</b> (atau tombol <b>+ Buat</b> di kanan atas).',
      'Pilih <b>pelanggan</b>. Pelanggan baru? Klik <b>+ Baru</b> di sebelahnya.',
      'Ketik nama barang/jasa — harga terisi otomatis dari daftar barang. Isi <b>jumlah</b>. Klik <b>+ Tambah baris</b> untuk barang berikutnya.',
      'Perlu potongan harga atau ongkos kirim? Klik <b>+ Potongan / biaya tambahan</b>.',
      'Periksa total di bawah, lalu klik <b>Simpan & terbitkan faktur</b>. Belum yakin? Klik <b>Simpan sebagai draf</b> dulu.',
    ], '#/faktur/baru'],
    ['Mengirim faktur ke pelanggan', 'Setelah faktur terbit.', [
      'Buka fakturnya dari menu <b>Faktur Penagihan</b>.',
      '<b>Cetak / PDF</b> → <b>Unduh PDF</b> untuk dikirim atau dicetak. PDF sudah berisi kop, rekening, tanda tangan dan kode QR.',
      '<b>Kirim WhatsApp</b> membuka WhatsApp dengan pesan tagihan yang sudah terisi (nomor WhatsApp pelanggan harus diisi di Data Pelanggan).',
    ], '#/faktur'],
    ['Mencatat pembayaran (uang masuk)', 'Saat pelanggan transfer atau membayar tunai.', [
      'Buka <b>Faktur Penagihan</b>, klik tombol kuning <b>Bayar</b> di baris faktur yang dibayar (atau <b>Catat pembayaran</b> di halaman faktur).',
      'Klik <b>Lunas</b> bila dibayar penuh, atau ketik nominal bila dicicil.',
      'Periksa tanggal dan rekening tujuan, lampirkan bukti transfer bila ada, klik <b>Simpan pembayaran</b>.',
      'Status faktur berubah otomatis (Dibayar sebagian / Lunas) dan <b>kwitansi dibuat otomatis</b> di menu Kwitansi.',
      'Satu transfer untuk beberapa faktur sekaligus? Pakai <b>Pembayaran → + Catat pembayaran</b> lalu bagi ke tiap faktur.',
    ], '#/faktur'],
    ['Melihat siapa yang belum bayar', 'Setiap hari / setiap minggu.', [
      'Menu <b>Notifikasi</b>: daftar tagihan yang hampir atau sudah lewat jatuh tempo, lengkap dengan tombol WhatsApp pengingat.',
      'Menu <b>Piutang Pelanggan</b>: total utang tiap pelanggan. Klik nama pelanggan untuk rinciannya.',
      'Dasbor menampilkan ringkasan total tagihan, yang sudah dibayar, dan yang belum.',
    ], '#/notifikasi'],
    ['Mencetak kwitansi', 'Saat pelanggan meminta bukti pembayaran.', [
      'Menu <b>Kwitansi</b> → klik kwitansinya → <b>Cetak / PDF</b>.',
      'Kwitansi dibuat otomatis setiap kali pembayaran dicatat — tidak perlu membuat manual.',
    ], '#/kwitansi'],
    ['Menambah pelanggan, barang dan jasa', 'Sekali di awal, lalu bila ada yang baru.', [
      '<b>Data Pelanggan → + Tambah pelanggan</b>: isi nama, kontak, nomor WhatsApp dan termin pembayaran (mis. 30 hari).',
      '<b>Data Barang / Data Jasa → + Tambah</b>: isi nama, satuan dan harga jual.',
      'Data banyak? Gunakan <b>Impor Excel</b> (tampilkan semua menu terlebih dahulu).',
    ], '#/pelanggan'],
    ['Kalau salah input', 'Faktur atau pembayaran keliru.', [
      '<b>Draf</b> faktur bebas diubah atau dihapus.',
      'Faktur yang <b>sudah terbit</b> dan pembayaran tidak bisa diedit (supaya aman dari manipulasi). Gunakan tombol <b>Batalkan</b> / <b>Koreksi</b> dengan alasan, lalu buat yang benar.',
      'Kurang bayar karena potongan/kesepakatan? Gunakan <b>Nota koreksi</b> di halaman faktur.',
    ], '#/faktur'],
    ['Laporan', 'Akhir bulan / akhir tahun.', [
      'Menu <b>Laporan</b> → pilih jenis laporan dan periode → <b>Tampilkan</b>.',
      'Klik <b>PDF / Cetak</b> atau <b>Excel</b> untuk mengunduh.',
    ], '#/laporan'],
    ['Menu terlalu banyak / terlalu sedikit', 'Mengatur tampilan menu.', [
      'Aplikasi memakai <b>mode sederhana</b>: menu samping hanya berisi pekerjaan inti.',
      'Butuh fitur lain (pembelian, stok, akuntansi, kontrak, rekonsiliasi bank, pengeluaran, cadangan)? Klik <b>Tampilkan semua menu</b> di bagian bawah menu samping.',
      'Klik <b>Mode sederhana</b> untuk kembali ringkas. Tidak ada data yang hilang.',
    ], ''],
  ];
  Pages.bantuan = {
    title: 'Bantuan & Tutorial',
    render(el) {
      el.innerHTML = `${UI.head('Bantuan & Tutorial', 'Video singkat dan panduan langkah demi langkah', '')}
        <div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:start">
          <div class="card"><div class="card-h"><h3>${icon('play', 18)} Video tutorial</h3></div><div class="card-b" id="vid"></div></div>
          <div class="card"><div class="card-h"><h3>Pengaturan tutorial</h3></div><div class="card-b">
            <label class="check"><input type="checkbox" id="tutauto" ${Tutorial.isNever() ? '' : 'checked'}> Tampilkan video tutorial setiap kali masuk</label>
            <p class="hint">Video selalu bisa dilewati dengan tombol <b>Lewati</b>.</p>
            <div class="summary-box" style="margin-top:12px"><div class="small muted">Butuh bantuan lain?</div><div>Tekan <b>Ctrl + K</b> lalu ketik yang dicari — misalnya “bayar”, nama pelanggan, atau nomor faktur.</div></div></div></div>
        </div>
        <div class="card" style="margin-top:16px"><div class="card-h"><h3>${icon('download', 18)} Aplikasi Windows</h3></div><div class="card-b" id="winapp">
          ${Desktop.on ? `<p style="margin-top:0">Anda sedang memakai <b>aplikasi Windows</b> METHA Penagihan <span class="muted" id="winver"></span>. Pembaruan diunduh otomatis saat tersambung internet.</p>
            <button class="btn" type="button" id="winupd">Periksa pembaruan</button>`
          : `<p style="margin-top:0">Pasang METHA Penagihan sebagai aplikasi di komputer Windows: punya ikon sendiri di desktop & menu Start, terbuka di jendelanya sendiri, dan memperbarui diri secara otomatis. Datanya tetap sama karena tersambung ke database yang sama.</p>
            <a class="btn primary" href="${U.DOWNLOAD_URL}">Unduh untuk Windows</a> <a class="btn" href="https://github.com/Marlon666-coder/managementpenagihan/releases/latest" target="_blank" rel="noopener">Semua versi</a>
            <p class="hint">Jika muncul “Windows protected your PC”, klik <b>More info</b> → <b>Run anyway</b>. Peringatan ini muncul karena aplikasi belum memakai sertifikat tanda tangan berbayar.</p>`}
        </div>
        </div>
        <h3 style="margin:22px 0 10px">Panduan langkah demi langkah</h3>
        <div class="guides">${GUIDES.map(([t, when, steps, link], i) => `<details class="guide card" ${i === 0 ? 'open' : ''}><summary><b>${e(t)}</b><span class="small muted">${e(when)}</span></summary>
          <ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>${link ? `<a class="btn sm" href="${link}">Buka halamannya</a>` : ''}</details>`).join('')}</div>`;
      Tutorial.player(U.$('#vid'), false);
      if (Desktop.on) { Desktop.version().then(v => { const x = U.$('#winver'); if (x) x.textContent = '(versi ' + v + ')'; }); U.$('#winupd').onclick = () => Desktop.checkUpdate(); }
      U.$('#tutauto').onchange = (ev) => { Tutorial.never(!ev.target.checked); U.toast(ev.target.checked ? 'Video tutorial akan tampil saat masuk' : 'Video tutorial tidak tampil saat masuk'); };
    },
  };
})();
