/* Data simulasi awal (dapat dihapus melalui menu Cadangan Database → Kosongkan data transaksi) */
'use strict';
const Seed = (() => {
  let seed = 20261214;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));

  const USERS = [
    { username: 'admin', name: 'Andi Pratama', role: 'admin', passHash: '$2a$10$HeEjegWQEoCpXpDrydj44eiL5my2yHzyc2PkjeWPaEGXKZoxWYCEe' },
    { username: 'direktur', name: 'Ir. Methaniel Sambo', role: 'direktur', passHash: '$2a$10$3zzHKD36ruICPc8NA2TIxu0SnxUvs6YTIpd2Ysd6kXUGvIew9tMfO' },
    { username: 'keuangan', name: 'Siti Rahmawati', role: 'keuangan', passHash: '$2a$10$Mf3YtaWhnhGbaQ7.cqAh1.fOHWI8Cgz.EbWr/VjcVTR..jh/a2LS6' },
    { username: 'operator', name: 'Rizal Hidayat', role: 'operator', passHash: '$2a$10$bP9p4UE/NZ5I5U8ThfU9Re453lxrsGiGVDZfpz9wqwHCtsR6ndwfK' },
  ];
  const CATEGORIES = [
    'Penjualan perangkat elektronik dan komputer', 'Penjualan perangkat CCTV', 'Pemasangan dan pemeliharaan CCTV', 'Penjualan perangkat jaringan',
    'Instalasi jaringan internet', 'Penjualan perangkat Starlink', 'Jasa pengelolaan internet bulanan', 'Penyewaan mesin fotokopi',
    'Pemeliharaan perangkat teknologi informasi', 'Jasa dan pengadaan lainnya',
  ];
  const EXPENSE_CATS = ['Gaji & honor teknisi', 'Transportasi & BBM', 'Listrik, air & internet kantor', 'Sewa kantor & gudang', 'Bahan habis pakai', 'Alat tulis kantor', 'Perawatan kendaraan', 'Konsumsi', 'Administrasi bank', 'Lain-lain'];

  function base(st) {
    st.users = USERS.map(u => ({ id: U.uid(), active: true, createdAt: U.nowISO(), ...u }));
    st.categories = CATEGORIES.map((n, i) => ({ id: 'cat' + (i + 1), name: n }));
    st.expenseCategories = EXPENSE_CATS.slice();
    st.bankAccounts = [
      { id: 'bank1', bank: 'Bank Mandiri', branch: 'KCP Balikpapan Sudirman', number: '149-00-1234567-8', holder: 'CV. METHA', active: true, primary: true },
      { id: 'bank2', bank: 'Bank BRI', branch: 'KC Balikpapan', number: '0123-01-004567-30-9', holder: 'CV. METHA', active: true },
      { id: 'bank3', bank: 'Bank BCA', branch: 'KCU Balikpapan', number: '191-123-4567', holder: 'CV. METHA', active: true },
      { id: 'kas', bank: 'Kas Tunai', branch: 'Kantor', number: '-', holder: 'Kasir CV. METHA', active: true, cash: true },
    ];
  }

  function build() {
    const st = DB.s;
    base(st);
    const T = U.today();
    const ago = (n) => U.addDays(T, -n);

    // ----- Barang & jasa -----
    const P = {};
    const prod = (key, kind, cat, name, unit, cost, price, brand = '', model = '', desc = '') => { P[key] = Svc.saveProduct({ kind, categoryId: 'cat' + cat, name, unit, cost, price, brand, model, taxId: 'tx11', desc }); };
    prod('laptop', 'barang', 1, 'Laptop Lenovo ThinkPad E14 Gen 5', 'unit', 11200000, 13500000, 'Lenovo', 'E14 G5', 'Core i5-1335U, RAM 16 GB, SSD 512 GB');
    prod('pc', 'barang', 1, 'PC Desktop Kantor Core i5', 'unit', 7800000, 9250000, 'Rakitan', 'i5-12400', 'Termasuk monitor 22 inci, keyboard dan mouse');
    prod('printer', 'barang', 1, 'Printer Epson EcoTank L3250', 'unit', 2350000, 2850000, 'Epson', 'L3250');
    prod('cam', 'barang', 2, 'Kamera CCTV Hikvision 4MP Dome', 'unit', 520000, 750000, 'Hikvision', 'DS-2CD1143G0');
    prod('dvr', 'barang', 2, 'NVR Hikvision 8 Channel', 'unit', 1450000, 1950000, 'Hikvision', 'DS-7608NI');
    prod('cctvpkg', 'barang', 2, 'Paket CCTV 4 Kamera Lengkap', 'paket', 4200000, 5750000, 'Hikvision', '', 'Kamera 4 unit, NVR, HDD 1 TB, kabel dan adaptor');
    prod('cctvinst', 'jasa', 3, 'Jasa Pemasangan CCTV per Titik', 'titik', 150000, 350000);
    prod('cctvmaint', 'jasa', 3, 'Pemeliharaan CCTV Tahunan', 'tahun', 9000000, 15000000, '', '', 'Kunjungan berkala, pembersihan lensa, pengecekan rekaman');
    prod('router', 'barang', 4, 'Router MikroTik RB4011iGS+', 'unit', 3100000, 3850000, 'MikroTik', 'RB4011iGS+RM');
    prod('switch', 'barang', 4, 'Switch TP-Link 24 Port Gigabit', 'unit', 1250000, 1650000, 'TP-Link', 'TL-SG1024D');
    prod('cable', 'barang', 4, 'Kabel UTP Cat6 Belden', 'meter', 6500, 12000, 'Belden');
    prod('lan', 'jasa', 5, 'Jasa Instalasi Jaringan LAN', 'paket', 2000000, 4500000);
    prod('starkit', 'barang', 6, 'Perangkat Starlink Standard Kit', 'unit', 6900000, 8250000, 'Starlink', 'Standard Gen 3');
    prod('starsvc', 'jasa', 7, 'Layanan Internet Starlink Bulanan', 'bulan', 750000, 950000, 'Starlink');
    prod('managed', 'jasa', 7, 'Pengelolaan Internet Kantor (Managed Service)', 'bulan', 3000000, 5000000);
    prod('copier', 'jasa', 8, 'Sewa Mesin Fotokopi Canon iR-ADV 4525', 'bulan', 9000000, 15000000, 'Canon', 'iR-ADV 4525');
    prod('itmaint', 'jasa', 9, 'Pemeliharaan Perangkat TI', 'kunjungan', 500000, 1500000);
    prod('netmaint', 'jasa', 9, 'Pemeliharaan Jaringan Bulanan', 'bulan', 2500000, 5000000);
    prod('atk', 'barang', 10, 'Pengadaan ATK & Perlengkapan Kantor', 'paket', 2200000, 2750000);

    // ----- Pelanggan -----
    const C = {};
    const cust = (key, d) => { C[key] = Svc.saveCustomer({ status: 'Aktif', city: 'Balikpapan', ...d }); };
    cust('kominfo', { name: 'Dinas Komunikasi dan Informatika Kota Balikpapan', type: 'Pemerintah', institution: 'Pemerintah Kota Balikpapan', pic: 'Hendra Saputra, S.Kom.', address: 'Jl. Jenderal Sudirman No. 1, Balikpapan', phone: '(0542) 421 500', wa: '081254001122', email: 'diskominfo@balikpapan.go.id', npwp: '00.123.456.7-721.000', creditLimit: 250000000, term: '30 hari' });
    cust('rsud', { name: 'RSUD Beriman Balikpapan', type: 'Pemerintah', institution: 'Pemerintah Kota Balikpapan', pic: 'dr. Lestari Wulan', address: 'Jl. Mayjend Sutoyo, Gunung Malang, Balikpapan', phone: '(0542) 875 222', wa: '081350112233', email: 'umum@rsudberiman.go.id', creditLimit: 300000000, term: '30 hari' });
    cust('kecamatan', { name: 'Kantor Kecamatan Balikpapan Selatan', type: 'Pemerintah', institution: 'Pemerintah Kota Balikpapan', pic: 'Agus Salim', address: 'Jl. Marsma R. Iswahyudi, Sepinggan, Balikpapan', phone: '(0542) 762 110', wa: '081253334455', email: 'kec.bpnselatan@balikpapan.go.id', creditLimit: 75000000, term: '30 hari' });
    cust('smk', { name: 'SMK Negeri 3 Balikpapan', type: 'Pemerintah', institution: 'Dinas Pendidikan Provinsi Kalimantan Timur', pic: 'Drs. Bambang Irawan', address: 'Jl. Soekarno Hatta Km 5, Balikpapan', phone: '(0542) 860 334', wa: '081347778899', email: 'smkn3bpp@sch.id', creditLimit: 60000000, term: '30 hari' });
    cust('puskesmas', { name: 'UPT Puskesmas Sepinggan', type: 'Pemerintah', institution: 'Dinas Kesehatan Kota Balikpapan', pic: 'Ns. Rahmi Fitriani', address: 'Jl. Marsma R. Iswahyudi No. 21, Balikpapan', phone: '(0542) 764 210', wa: '081255667788', email: 'pkm.sepinggan@gmail.com', creditLimit: 50000000, term: '30 hari' });
    cust('borneo', { name: 'PT Borneo Prima Logistik', type: 'Swasta', institution: 'PT Borneo Prima Logistik', pic: 'Yohanes Tandi', address: 'Kawasan Industri Kariangau Blok C-7, Balikpapan Barat', phone: '(0542) 879 900', wa: '081122334455', email: 'finance@borneoprima.co.id', npwp: '02.345.678.9-721.000', creditLimit: 200000000, term: '14 hari' });
    cust('kaltim', { name: 'PT Kaltim Sinar Energi', type: 'Swasta', institution: 'PT Kaltim Sinar Energi', pic: 'Ratna Sari Dewi', address: 'Jl. MT Haryono No. 45, Balikpapan', phone: '(0542) 885 456', wa: '081299887766', email: 'ap@kaltimsinar.co.id', npwp: '03.456.789.0-721.000', creditLimit: 150000000, term: '30 hari' });
    cust('mahakam', { name: 'CV Mahakam Jaya Konstruksi', type: 'Swasta', institution: 'CV Mahakam Jaya Konstruksi', pic: 'Darmawan', address: 'Jl. Ruhui Rahayu No. 12, Balikpapan', phone: '(0542) 871 234', wa: '085246001234', email: 'mahakamjaya@gmail.com', creditLimit: 50000000, term: '14 hari' });
    cust('hotel', { name: 'Hotel Grand Teluk Balikpapan', type: 'Swasta', institution: 'PT Teluk Wisata Nusantara', pic: 'Michael Santoso', address: 'Jl. Jenderal Sudirman No. 200, Balikpapan', phone: '(0542) 733 999', wa: '081345671234', email: 'accounting@grandteluk.com', creditLimit: 120000000, term: '30 hari' });
    cust('klinik', { name: 'Klinik Pratama Sehat Bersama', type: 'Swasta', institution: 'Klinik Pratama Sehat Bersama', pic: 'dr. Yudi Kurniawan', address: 'Jl. Syarifuddin Yoes No. 8, Balikpapan', phone: '(0542) 763 456', wa: '081377665544', email: 'admin@klinik-sehatbersama.id', creditLimit: 40000000, term: '14 hari' });
    cust('toko', { name: 'Toko Elektronik Sinar Harapan', type: 'Swasta', institution: 'Toko Elektronik Sinar Harapan', pic: 'Ko Hendrik', address: 'Pasar Baru Blok B No. 17, Balikpapan', phone: '(0542) 422 111', wa: '081256781234', email: 'sinarharapan.bpp@gmail.com', creditLimit: 30000000, term: '7 hari' });
    cust('koperasi', { name: 'Koperasi Karyawan Pelabuhan Semayang', type: 'Swasta', institution: 'Kopkar Pelabuhan Semayang', pic: 'Ibu Nurhayati', address: 'Jl. Yos Sudarso, Balikpapan', phone: '(0542) 422 900', wa: '081250009988', email: 'kopkar.semayang@gmail.com', creditLimit: 35000000, term: '30 hari' });
    cust('budi', { name: 'Budi Santoso', type: 'Perorangan', institution: '-', pic: 'Budi Santoso', address: 'Perum Balikpapan Baru Blok AB No. 5', phone: '081233445566', wa: '081233445566', email: 'budi.santoso@gmail.com', nik: '6471010101800001', creditLimit: 15000000, term: 'Tunai' });
    cust('rina', { name: 'Rina Wulandari', type: 'Perorangan', institution: '-', pic: 'Rina Wulandari', address: 'Jl. Pupuk Raya No. 30, Gunung Bahagia', phone: '081398765432', wa: '081398765432', email: 'rinawulan@gmail.com', creditLimit: 10000000, term: '7 hari' });

    // ----- Persediaan: barang berstok, stok minimum & saldo awal stok -----
    P.atk.trackStock = false; // paket pengadaan, tidak disimpan di gudang
    Object.entries({ laptop: 5, pc: 4, printer: 3, cam: 20, dvr: 3, cctvpkg: 3, router: 2, switch: 4, cable: 300, starkit: 2 }).forEach(([k, v]) => { P[k].minStock = v; });
    Ops.saveAdjustment({ date: ago(362), kind: 'awal', note: 'Stok gudang saat mulai memakai aplikasi',
      lines: Object.entries({ laptop: 24, pc: 30, printer: 10, cam: 90, dvr: 10, cctvpkg: 10, router: 8, switch: 12, cable: 2200, starkit: 5 }).map(([k, q]) => ({ productId: P[k].id, countQty: q, cost: P[k].cost })) });

    const item = (k, qty, priceOverride) => { const p = P[k]; return { productId: p.id, desc: p.name, qty, unit: p.unit, price: priceOverride ?? p.price, discType: 'Rp', disc: 0 }; };

    // ----- Saldo awal piutang -----
    const ob1 = Svc.saveOpeningBalance({ customerId: C.kaltim.id, date: ago(340), oldInvoiceNo: 'INV-LAMA/2025/087', amount: 27500000, dueDate: ago(330), note: 'Sisa tagihan pengadaan laptop 2025 (sebelum aplikasi digunakan)' });
    Svc.saveOpeningBalance({ customerId: C.mahakam.id, date: ago(340), oldInvoiceNo: 'INV-LAMA/2025/112', amount: 12850000, dueDate: ago(320), note: 'Sisa tagihan instalasi jaringan kantor proyek' });

    // ----- Kontrak & penagihan berkala -----
    const contract = (cKey, title, start, months, items, spk) => Svc.saveContract({ customerId: C[cKey].id, title, start, end: U.addDays(U.addMonths(start, months), -1), items, taxId: 'tx11', taxRate: 11, spkNo: spk, notes: '' });
    const firstOfMonth = (n) => { const d = U.addMonths(T.slice(0, 8) + '01', -n); return d; };
    const k1 = contract('hotel', 'Layanan Internet Starlink Hotel', firstOfMonth(10), 24, [item('starsvc', 1)], 'SPK/GTB/IT/2026/014');
    const k2 = contract('rsud', 'Sewa Mesin Fotokopi Canon (3 unit)', firstOfMonth(11), 24, [item('copier', 1)], '027/SPK-RSUD/2026');
    const k3 = contract('kominfo', 'Pemeliharaan CCTV Kawasan Kota', U.addDays(T, -335), 12, [item('cctvmaint', 1)], '045/KONTRAK/DISKOMINFO/2026');
    const k4 = contract('borneo', 'Pemeliharaan Jaringan Gudang Kariangau', firstOfMonth(8), 12, [item('netmaint', 1)], 'PO-BPL-2026-0331');
    const rec = (k, name, period, items, issueDay, dueDays) => Svc.saveRecurring({ customerId: k.customerId, contractId: k.id, name, period, start: k.start, end: k.end, issueDay, dueDays, items, taxId: 'tx11', autoIssue: true, remindDays: 30 });
    const r1 = rec(k1, 'Layanan Starlink Hotel Grand Teluk', 'Bulanan', [item('starsvc', 1)], 1, 14);
    const r2 = rec(k2, 'Sewa Mesin Fotokopi RSUD', 'Triwulan', [{ ...item('copier', 3), desc: 'Sewa Mesin Fotokopi Canon iR-ADV 4525 (3 unit × 1 bulan)' }], 5, 30);
    const r3 = rec(k3, 'Pemeliharaan CCTV Diskominfo', 'Tahunan', [item('cctvmaint', 1)], U.addDays(T, -335).slice(8, 10) * 1, 30);
    const r4 = rec(k4, 'Pemeliharaan Jaringan PT Borneo', 'Bulanan', [item('netmaint', 1)], 3, 14);
    [r1, r2, r3, r4].forEach(r => Svc.generateRecurring(r));

    // ----- Faktur biasa -----
    const adhoc = [
      ['kominfo', 320, [['laptop', 10], ['printer', 4]]], ['smk', 300, [['pc', 12], ['lan', 1], ['cable', 300]]], ['hotel', 296, [['starkit', 2], ['lan', 1]]],
      ['kaltim', 280, [['cctvpkg', 3], ['cctvinst', 12]]], ['toko', 262, [['cam', 20, 690000], ['dvr', 4, 1800000]]], ['puskesmas', 250, [['pc', 4], ['printer', 2]]],
      ['borneo', 240, [['router', 2], ['switch', 4], ['lan', 2]]], ['budi', 229, [['cctvpkg', 1], ['cctvinst', 4]]], ['kecamatan', 215, [['laptop', 3], ['atk', 2]]],
      ['klinik', 200, [['cctvpkg', 2], ['cctvinst', 8]]], ['mahakam', 188, [['starkit', 1], ['starsvc', 1]]], ['koperasi', 176, [['pc', 3], ['printer', 1]]],
      ['rsud', 160, [['cam', 16], ['dvr', 2], ['cctvinst', 16]]], ['kominfo', 150, [['router', 4], ['switch', 6], ['cable', 1000]]], ['kaltim', 138, [['itmaint', 6]]],
      ['rina', 125, [['laptop', 1]]], ['smk', 112, [['itmaint', 4], ['atk', 1]]], ['toko', 100, [['cam', 30, 690000]]], ['hotel', 92, [['cctvpkg', 2], ['cctvinst', 8]]],
      ['borneo', 80, [['laptop', 4]]], ['kecamatan', 68, [['lan', 1], ['cable', 200]]], ['puskesmas', 60, [['cctvpkg', 1], ['cctvinst', 4]]], ['kominfo', 52, [['pc', 6]]],
      ['klinik', 45, [['itmaint', 3]]], ['mahakam', 38, [['router', 1], ['switch', 1], ['lan', 1]]], ['koperasi', 30, [['cam', 8], ['dvr', 1], ['cctvinst', 8]]],
      ['kaltim', 24, [['starkit', 3]]], ['budi', 20, [['printer', 1]]], ['rsud', 16, [['laptop', 5]]], ['smk', 12, [['switch', 3], ['cable', 500]]],
      ['toko', 9, [['dvr', 6, 1800000]]], ['hotel', 6, [['itmaint', 2]]], ['kominfo', 3, [['atk', 4]]], ['borneo', 1, [['cam', 12], ['cctvinst', 12]]],
    ];
    const invs = [];
    adhoc.forEach(([ck, days, lines], i) => {
      const c = C[ck]; const date = ago(days);
      const personal = c.type === 'Perorangan';
      const items = lines.map(([k, q, pr]) => item(k, q, pr));
      if (i % 5 === 2) items[0].discType = '%', items[0].disc = 5;
      invs.push(Svc.saveInvoice({ customerId: c.id, date, dueDate: U.addDays(date, Math.max(7, Svc.termDays(c))), items, taxId: personal ? 'tx0' : 'tx11', taxRate: personal ? 0 : 11,
        orderNo: i % 3 === 0 ? `PO/${String(100 + i)}/${date.slice(0, 4)}` : '', bastNo: i % 4 === 0 ? `BAST/${String(50 + i)}/${date.slice(0, 4)}` : '', contractNo: i % 6 === 0 ? `SPK/${String(10 + i)}/${date.slice(0, 4)}` : '',
        notes: '' }, null, true));
    });

    // ----- Pembayaran -----
    const methods = [['Transfer', 'bank1'], ['Transfer', 'bank2'], ['Transfer', 'bank3'], ['Tunai', 'kas'], ['QRIS', 'bank1']];
    const allIssued = DB.s.invoices.filter(i => i.status === 'terbit').sort(U.by('date'));
    allIssued.forEach((inv, idx) => {
      const age = U.diffDays(T, inv.date), r = rnd();
      let plan; // 'full' | 'split' | 'partial' | 'none'
      if (age > 75) plan = r < .62 ? 'full' : r < .86 ? 'split' : r < .95 ? 'partial' : 'none';
      else if (age > 25) plan = r < .4 ? 'full' : r < .6 ? 'split' : r < .78 ? 'partial' : 'none';
      else plan = r < .2 ? 'full' : r < .32 ? 'partial' : 'none';
      if (plan === 'none') return;
      const total = inv.total; const [method, bank] = methods[idx % methods.length];
      const payOn = (minD, maxD) => { const d = U.addDays(inv.date, between(minD, maxD)); return d > T ? T : d; };
      const pay = (date, amount) => Svc.recordPayment({ customerId: inv.customerId, date, amount, method, bankAccountId: bank, ref: method === 'Tunai' ? '' : 'TRX' + between(10000000, 99999999), note: '', allocations: [{ type: 'INV', id: inv.id, amount }] });
      if (plan === 'full') pay(payOn(3, Math.max(4, U.diffDays(inv.dueDate, inv.date) + 10)), total);
      else if (plan === 'split') { const a = Math.round(total * pick([.3, .4, .5]) / 1000) * 1000; const d1 = payOn(2, 15); pay(d1, a); const d2 = payOn(16, 45); pay(d2 < d1 ? d1 : d2, total - a); }
      else { const a = Math.round(total * pick([.25, .4, .5, .6]) / 1000) * 1000; pay(payOn(3, 20), a); }
    });
    // Pembayaran saldo awal bertahap
    Svc.recordPayment({ customerId: C.kaltim.id, date: ago(300), amount: 10000000, method: 'Transfer', bankAccountId: 'bank1', ref: 'TRX55120931', allocations: [{ type: 'OB', id: ob1.id, amount: 10000000 }], note: 'Cicilan saldo awal' });
    Svc.recordPayment({ customerId: C.kaltim.id, date: ago(240), amount: 7500000, method: 'Transfer', bankAccountId: 'bank1', ref: 'TRX55339012', allocations: [{ type: 'OB', id: ob1.id, amount: 7500000 }], note: 'Cicilan saldo awal' });
    // Satu pembayaran untuk beberapa faktur
    const multi = Calc.receivables(C.kominfo.id).filter(r => r.outstanding > 0 && r.type === 'INV').slice(0, 2);
    if (multi.length === 2) {
      const amt = U.sum(multi, 'outstanding');
      Svc.recordPayment({ customerId: C.kominfo.id, date: ago(2), amount: amt, method: 'Transfer', bankAccountId: 'bank2', ref: 'SP2D/00918/2026', note: 'Pembayaran SP2D untuk 2 faktur', allocations: multi.map(r => ({ type: r.type, id: r.id, amount: r.outstanding })) });
    }
    // Uang muka & kelebihan bayar
    Svc.recordPayment({ customerId: C.rina.id, date: ago(4), amount: 2000000, method: 'Transfer', bankAccountId: 'bank3', ref: 'BCA-88120044', note: 'Uang muka pemesanan perangkat Starlink', allocations: [] });
    const ov = Calc.receivables(C.budi.id).find(r => r.outstanding > 0);
    if (ov) Svc.recordPayment({ customerId: C.budi.id, date: ago(5), amount: ov.outstanding + 150000, method: 'Tunai', bankAccountId: 'kas', note: 'Pembayaran dibulatkan, kelebihan menjadi saldo kredit', allocations: [{ type: ov.type, id: ov.id, amount: ov.outstanding }] });

    // Nota koreksi & pembatalan
    const cnTarget = Calc.receivables(C.toko.id).find(r => r.outstanding > 1000000);
    if (cnTarget) Svc.creditNote({ targetType: cnTarget.type, targetId: cnTarget.id, amount: 690000, date: ago(7), reason: '1 unit kamera dikembalikan karena cacat produksi' });
    const toCancel = Svc.saveInvoice({ customerId: C.koperasi.id, date: ago(18), dueDate: ago(-12), items: [item('laptop', 2)], taxId: 'tx11', taxRate: 11, notes: '' }, null, true);
    Svc.cancelInvoice(toCancel.id, 'Pesanan dibatalkan pelanggan, diganti PC desktop');

    // Draf faktur
    Svc.saveInvoice({ customerId: C.klinik.id, date: T, dueDate: U.addDays(T, 14), items: [item('starkit', 1), item('starsvc', 1)], taxId: 'tx11', taxRate: 11, notes: 'Menunggu konfirmasi alamat pemasangan' });
    Svc.saveInvoice({ customerId: C.puskesmas.id, date: T, dueDate: U.addDays(T, 30), items: [item('itmaint', 2), item('atk', 1)], taxId: 'tx11', taxRate: 11, notes: '' });

    // ----- Penawaran -----
    const q = (ck, days, lines, status) => { const x = Svc.saveQuotation({ customerId: C[ck].id, date: ago(days), validUntil: U.addDays(ago(days), 14), items: lines.map(([k, n]) => item(k, n)), taxId: 'tx11', taxRate: 11, notes: 'Harga sudah termasuk ongkos kirim dalam kota Balikpapan.', subject: 'Penawaran Harga' }); DB.get('quotations', x.id).status = status; };
    q('smk', 40, [['laptop', 20]], 'Ditolak');
    q('rsud', 15, [['cctvpkg', 4], ['cctvinst', 16]], 'Terkirim');
    q('kecamatan', 6, [['starkit', 1], ['starsvc', 12]], 'Terkirim');
    q('hotel', 2, [['router', 2], ['switch', 2], ['lan', 1]], 'Draf');

    // ----- Pengeluaran -----
    for (let m = 11; m >= 0; m--) {
      const d0 = U.addMonths(T.slice(0, 8) + '01', -m);
      const lim = (d) => (d > T ? T : d);
      Svc.saveExpense({ date: lim(U.addDays(d0, 24)), category: 'Gaji & honor teknisi', desc: 'Honor teknisi lapangan (4 orang)', amount: 18000000, method: 'Transfer', bankAccountId: 'bank1' });
      Svc.saveExpense({ date: lim(U.addDays(d0, 4)), category: 'Sewa kantor & gudang', desc: 'Sewa gudang perangkat', amount: 3500000, method: 'Transfer', bankAccountId: 'bank2' });
      Svc.saveExpense({ date: lim(U.addDays(d0, between(5, 20))), category: 'Transportasi & BBM', desc: 'BBM operasional kendaraan teknisi', amount: between(18, 32) * 100000, method: 'Tunai', bankAccountId: 'kas' });
      Svc.saveExpense({ date: lim(U.addDays(d0, 10)), category: 'Listrik, air & internet kantor', desc: 'Tagihan listrik & internet kantor', amount: between(19, 26) * 100000, method: 'Transfer', bankAccountId: 'bank1' });
      if (m % 2 === 0) Svc.saveExpense({ date: lim(U.addDays(d0, between(8, 22))), category: pick(['Bahan habis pakai', 'Alat tulis kantor', 'Perawatan kendaraan', 'Konsumsi']), desc: pick(['Konektor RJ45, klem & isolasi', 'Kertas, tinta & ATK kantor', 'Servis berkala mobil operasional', 'Konsumsi rapat proyek']), amount: between(6, 30) * 100000, method: 'Tunai', bankAccountId: 'kas' });
    }

    // ----- Surat penagihan -----
    const late = Calc.agingTable().find(a => a.d60 + a.d90 + a.d90p > 0);
    if (late) Svc.createDunning({ customerId: late.customerId, date: ago(1), level: 'Surat Penagihan I', deadline: U.addDays(T, 7), note: '', onlyOverdue: true });

    // ----- Mutasi bank contoh (rekonsiliasi) -----
    const acc = DB.s.bankAccounts.find(b => b.primary && !b.cash) || DB.s.bankAccounts.find(b => !b.cash);
    if (acc) {
      const recent = DB.s.payments.filter(p => p.status !== 'batal' && p.bankAccountId === acc.id && p.date >= ago(40)).sort(U.by('date'));
      const rows = recent.slice(0, Math.max(0, recent.length - 2)).map(p => ({ date: p.date, desc: `TRSF E-BANKING CR ${Svc.custName(p.customerId).toUpperCase()}`, amount: p.amount }));
      rows.push({ date: ago(3), desc: 'TRSF E-BANKING CR DINAS KOMINFO KAB MALINAU', amount: 7250000 }, { date: ago(20), desc: 'BUNGA JASA GIRO', amount: 48210 }, { date: ago(12), desc: 'BIAYA ADM', amount: -15000 });
      if (rows.length > 3) Svc.importStatement(acc.id, rows, 'contoh-mutasi.csv');
    }
    // ----- Pemasok, pembelian & utang usaha (contoh) -----
    const S2 = {};
    const sup = (k, d) => { S2[k] = Ops.saveSupplier({ city: 'Balikpapan', termDays: 30, ...d }); };
    sup('dts', { name: 'PT Datamas Komputindo', pic: 'Andreas Wijaya', phone: '(0542) 735 100', email: 'sales@datamas.co.id', address: 'Jl. Jenderal Sudirman No. 51, Balikpapan', npwp: '02.345.678.9-721.000', bankInfo: 'BCA 191-123-4567 a.n. PT Datamas Komputindo' });
    sup('cctv', { name: 'CV Kaltim Vision Security', pic: 'Fajar Nugroho', phone: '0811 5400 221', address: 'Jl. MT Haryono No. 9, Balikpapan', bankInfo: 'Mandiri 149-00-7788990-1 a.n. CV Kaltim Vision Security', termDays: 14 });
    sup('net', { name: 'PT Jaringan Andalan Nusantara', pic: 'Sari Puspita', phone: '(021) 5091 7788', city: 'Jakarta', address: 'Jl. Mangga Dua Raya Blok E, Jakarta Utara', termDays: 30 });
    sup('star', { name: 'PT Satelit Data Borneo', pic: 'Yosua Rante', phone: '0812 5577 3311', city: 'Samarinda', address: 'Jl. Juanda No. 77, Samarinda', termDays: 7 });
    const pl = (k, qty, cost) => ({ productId: P[k].id, desc: P[k].name, qty, unit: P[k].unit, price: cost ?? P[k].cost, discType: 'Rp', disc: 0 });
    const buy = (sk, d, lines, dueIn, ref) => Ops.savePurchase({ supplierId: S2[sk].id, date: ago(d), dueDate: U.addDays(ago(d), dueIn), supplierRef: ref, items: lines, taxId: 'tx11', taxRate: 11 }, null, true);
    const b1 = buy('dts', 210, [pl('laptop', 10), pl('printer', 4)], 30, 'DMK/INV/2026/0411');
    const b2 = buy('cctv', 120, [pl('cam', 60, 505000), pl('dvr', 8), pl('cctvpkg', 6)], 14, 'KVS-0921');
    const b3 = buy('net', 45, [pl('router', 6), pl('switch', 10), pl('cable', 1500, 6300)], 30, 'JAN/2026/10/118');
    const b4 = buy('star', 12, [pl('starkit', 4)], 7, 'SDB-1209');
    const b5 = buy('dts', 6, [pl('laptop', 6), pl('pc', 8)], 30, 'DMK/INV/2026/0588');
    Ops.savePurchase({ supplierId: S2.cctv.id, date: T, items: [pl('cam', 40, 505000), pl('dvr', 5)], taxId: 'tx11', taxRate: 11, note: 'Pesanan untuk stok akhir tahun' });
    const bankId = (DB.s.bankAccounts.find(b => b.primary && !b.cash) || DB.s.bankAccounts[0]).id;
    const pay = (pu, d, amt) => Ops.paySupplier({ supplierId: pu.supplierId, date: ago(d), method: 'Transfer', bankAccountId: bankId, amount: amt, allocations: [{ purchaseId: pu.id, amount: amt }] });
    pay(b1, 185, b1.total); pay(b2, 100, 30000000); pay(b2, 80, b2.total - 30000000); pay(b3, 20, 25000000);
    // Jurnal pembukaan: modal disetor & aset tetap
    Ops.saveJournal({ date: ago(365), desc: 'Saldo awal: setoran modal, kas bank dan kendaraan operasional', lines: [{ acc: 'bank:' + bankId, debit: 250000000 }, { acc: '1-2000', debit: 185000000 }, { acc: '3-1000', credit: 435000000 }] });
    Ops.saveJournal({ date: ago(5), desc: 'Penyusutan kendaraan operasional tahun berjalan', lines: [{ acc: '6-9000', debit: 23125000 }, { acc: '1-2100', credit: 23125000 }] });
    DB.s.branches.push({ id: 'br-trk', code: 'TRK', name: 'Tarakan', companyId: '', address: 'Jl. Yos Sudarso No. 18, Tarakan', phone: '0551-21877', status: 'Aktif', createdAt: U.nowISO() });

    // ----- Persetujuan direktur (contoh) -----
    DB.s.settings.approval = { enabled: true, invoiceLimit: 100000000, discountPct: 15, cancel: true };

    DB.s.notifLog = DB.s.notifLog.slice(0, 8);
    DB.s.auditLogs = [];
    DB.log('Sistem', 'Database', '', 'Database dibuat dengan data simulasi CV. METHA');
  }

  // Kosongkan transaksi, pertahankan master & pengaturan
  function minimal(prev) {
    const st = DB.s;
    st.settings = prev.settings; st.roles = prev.roles; st.users = prev.users; st.bankAccounts = prev.bankAccounts;
    st.categories = prev.categories; st.expenseCategories = prev.expenseCategories || EXPENSE_CATS.slice();
    st.products = prev.products; st.customers = prev.customers; st.counters = prev.counters;
    st.usedNumbers = prev.usedNumbers || []; st.sequences = prev.sequences || {}; // nomor yang pernah terbit tetap tidak dipakai ulang
    DB.log('Sistem', 'Database', '', 'Data transaksi dikosongkan (master data dipertahankan)');
  }


  // Database baru yang benar-benar kosong (untuk dipakai sungguhan)
  function fresh(info) {
    const st = DB.s;
    st.users = [{ id: U.uid(), username: info.username.toLowerCase(), name: info.adminName, role: 'admin', passHash: info.passHash, active: true, createdAt: U.nowISO() }];
    st.categories = CATEGORIES.map((n, i) => ({ id: 'cat' + (i + 1), name: n }));
    st.expenseCategories = EXPENSE_CATS.slice();
    st.bankAccounts = [{ id: 'kas', bank: 'Kas Tunai', branch: 'Kantor', number: '-', holder: 'Kasir ' + info.companyName, active: true, cash: true }];
    Object.assign(st.settings.company, { name: info.companyName, code: info.code || 'METHA', tagline: 'Pemborong Umum', address: 'Jl. Panembahan RT. 02, Malinau Kota', npwp: '', nib: '', phone: '0553-21206', whatsapp: '', email: '', website: '', director: '', directorTitle: 'Direktur', city: 'Malinau' });
    st.settings.recoveryHash = info.recoveryHash; st.settings.recoveryAt = U.nowISO();
    st.settings.verifySecret = Crypto.randomSecret();
    DB.log('Sistem', 'Database', '', 'Database baru dibuat oleh ' + info.adminName);
  }

  return { build, minimal, fresh, EXPENSE_CATS };
})();
