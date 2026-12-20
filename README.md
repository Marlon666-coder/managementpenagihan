# CV. METHA — Sistem Manajemen Penagihan

Aplikasi web pengelolaan **faktur, pembayaran, dan piutang pelanggan** CV. METHA. Berbahasa Indonesia, responsif (komputer, laptop, tablet, HP), tema navy–putih–emas, dan siap di-deploy ke **GitHub Pages** tanpa server.

> Prinsip utama: saldo utang pelanggan **tidak pernah disimpan sebagai angka yang bisa diedit**. Saldo selalu dihitung dari faktur, saldo awal, alokasi pembayaran, nota koreksi, dan pengembalian dana yang sah, sehingga setiap rupiah bisa ditelusuri asalnya.

---

## Mode online — gratis, disarankan

Data disimpan di **Supabase** (PostgreSQL, paket gratis), aplikasi tetap di **GitHub Pages**, cadangan dibuat oleh **GitHub Actions**. Bisa dibuka dari **laptop dan HP**, oleh **banyak pengguna sekaligus**.

**Yang dijaga server**
- Setiap perubahan dikirim sebagai satu transaksi dan **divalidasi ulang di server**:
  - hak akses per peran;
  - total faktur dihitung ulang;
  - alokasi pembayaran tidak boleh melebihi nominal atau sisa tagihan;
  - faktur dan pembayaran yang sudah terbit tidak bisa diubah atau dihapus;
  - nomor dokumen tidak boleh ganda;
  - nomor urut tidak boleh mundur;
  - saldo kredit tidak boleh negatif.
- Tabel tidak bisa diakses langsung dari internet (RLS). Akses hanya lewat fungsi server.
- Setiap perubahan tercatat permanen di `server_log`.

**Login dan akun**
- Login memakai **Supabase Auth**. Kata sandi di-hash bcrypt di server.
- **Verifikasi dua langkah (TOTP)** tersedia. Jika aktif, server mewajibkannya.
- Administrator bisa mengatur ulang kata sandi atau mematikan 2FA pengguna lain langsung dari aplikasi.

**Fitur tambahan**
- **Lampiran** disimpan privat di Supabase Storage.
- **Portal pelanggan**: tautan rahasia supaya pelanggan bisa melihat tagihannya sendiri tanpa login.
- **Cadangan otomatis setiap malam** (terenkripsi AES-256), lalu **diuji pemulihannya** ke database percobaan secara otomatis.

### Langkah pemasangan (±15 menit, sekali saja)
1. **Buat proyek Supabase.** Daftar di [supabase.com](https://supabase.com) → *New project*.
   - Pilih region **Southeast Asia (Singapore)**.
   - Catat **Database password**-nya.
2. **Jalankan skrip database.**
   - Buka *SQL Editor* → *New query*.
   - Tempel seluruh isi [`supabase/schema.sql`](supabase/schema.sql), lalu klik **Run** sampai muncul *"Skrip METHA berhasil dijalankan"*.
3. **Atur login.** Buka *Authentication → Sign In / Providers → Email*.
   - **Matikan "Confirm email"** supaya akun yang dibuat administrator langsung bisa dipakai.
   - Biarkan *"Allow new users to sign up"* aktif. Pendaftar tanpa undangan otomatis nonaktif tanpa peran.
4. **Atur alamat situs.** Di *Authentication → URL Configuration*, isi *Site URL* dengan `https://marlon666-coder.github.io/managementpenagihan/`.
5. **Sambungkan aplikasi.** Buka *Project Settings → API*, salin **Project URL** dan **anon / publishable key**. Lalu pilih salah satu:
   - isi keduanya di `config.js` lalu commit (semua perangkat otomatis tersambung), atau
   - buka aplikasi → **Online (Supabase)** → tempel keduanya.

   **Jangan pernah** memakai *service_role / secret key* di aplikasi.
6. **Buat akun administrator pertama.** Buka aplikasi, lalu isi formulir *Buat akun administrator* (akun pertama otomatis menjadi admin). Pengguna lain dibuat dari menu **Manajemen Pengguna**.
7. **Aktifkan cadangan otomatis.** Di repositori GitHub, buka *Settings → Secrets and variables → Actions → New repository secret*:
   - `SUPABASE_DB_URL`: dari Supabase klik **Connect** → *Session pooler* → salin URI, lalu ganti `[YOUR-PASSWORD]` dengan password database.
   - `BACKUP_PASSPHRASE`: kata sandi panjang buatan sendiri untuk mengenkripsi cadangan. **Simpan juga di tempat aman.**

   Uji sekali lewat *Actions → Cadangan database harian → Run workflow*.
8. **(Opsional) Email pengingat otomatis — gratis lewat Brevo.**
   - Daftar di [brevo.com](https://www.brevo.com) (paket Free, ±300 email/hari). Di *Senders, Domains & Dedicated IPs → Senders* tambahkan dan **verifikasi** alamat email pengirim (boleh Gmail perusahaan).
   - Buat kunci API di *SMTP & API → API Keys → Generate a new API key* (diawali `xkeysib-`).
   - Di Supabase *SQL Editor*, jalankan seluruh isi [`supabase/email.sql`](supabase/email.sql) sampai muncul *"Email METHA siap"*.
   - Di aplikasi: **Pengaturan → Email otomatis** → tempel kunci API → isi email pengirim → centang *Aktifkan* dan *Kirim pengingat otomatis* → **Kirim email uji**.
   - Kunci API tersimpan terenkripsi di Supabase Vault dan tidak pernah dikirim ke browser.

### Memperbarui server setelah aplikasi diperbarui
Bila ada versi baru yang menambah fitur server (mis. persetujuan direktur, rekonsiliasi bank), jalankan ulang **seluruh isi `supabase/schema.sql`** di SQL Editor, lalu (jika memakai email) **`supabase/email.sql`**. Keduanya aman dijalankan berulang dan tidak menghapus data.

### Memindahkan data dari mode folder/demo
Di mode lama, buka **Cadangan Database → Unduh cadangan**. Lalu di mode online, buka **Cadangan Database → Pulihkan data** dan pilih berkas tersebut. Akun pengguna tidak ikut dipindah; buat ulang di Manajemen Pengguna.

### Memulihkan cadangan otomatis
Unduh artifact dari tab *Actions*, lalu jalankan:
```bash
gpg -d metha-2026-12-31.dump.gpg > metha.dump          # masukkan BACKUP_PASSPHRASE
pg_restore --clean --if-exists --no-owner -d "$SUPABASE_DB_URL" metha.dump
```

### Pemulihan akun administrator (jika lupa kata sandi)
Pemilik akun Supabase membuka **SQL Editor** dan menjalankan:
```sql
update auth.users set encrypted_password = extensions.crypt('KataSandiBaru123', extensions.gen_salt('bf'))
 where email = 'email-admin@contoh.com';
delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'email-admin@contoh.com'); -- jika 2FA ikut hilang
```

### Batasan paket gratis
- **Berhenti sementara saat tidak dipakai.** Proyek Supabase gratis dijeda bila tidak dipakai 1 minggu. Cadangan harian ikut mengakses database setiap malam, jadi biasanya tetap aktif. Bila terjeda, cukup klik *Restore* di dashboard Supabase.
- **Kapasitas gratis**: database 500 MB dan penyimpanan lampiran 1 GB.
- **Email**: paket gratis Brevo ±300 email/hari; aplikasi berhenti mengirim di 280/24 jam.
- **WhatsApp otomatis** dan **integrasi API bank langsung** tetap memerlukan layanan berbayar. WhatsApp dikirim dengan satu klik (pesan siap kirim); mutasi bank diimpor dari berkas Excel/CSV internet banking.

---

## Mode lokal (tanpa internet)

### Pemakaian sungguhan — database di folder komputer
1. Buka aplikasi di **Google Chrome** atau **Microsoft Edge** (laptop/PC).
2. Klik **Pilih folder database** → buat/pilih folder kosong, misalnya `D:\METHA-Database`, lalu izinkan akses.
3. Isi nama perusahaan dan buat **akun administrator** Anda sendiri.
4. **Simpan kode pemulihan** yang muncul (cetak/unduh). Hanya kode ini yang bisa membuka akun administrator jika kata sandi lupa (*Lupa kata sandi administrator?* di halaman masuk).
5. Ikuti *Langkah awal* di dasbor. Data banyak bisa dimasukkan sekaligus lewat **Impor Excel** (unduh template → isi → unggah → periksa pratinjau → impor).

**Fitur keamanan tambahan**
- **Verifikasi dua langkah (2FA)** opsional per pengguna dengan Google/Microsoft Authenticator (menu *Profil*).
- **Riwayat aktivitas berantai hash SHA-256** — tombol *Periksa keutuhan riwayat & data* mendeteksi jika file database diedit di luar aplikasi.
- **Kode QR dokumen** ditandatangani kunci rahasia perusahaan; dipindai di komputer kantor → "Dokumen asli"/"tidak valid".
- **Notifikasi desktop** pengingat jatuh tempo selama aplikasi terbuka.
- Aplikasi bisa **dipasang seperti program** (ikon ⊕ "Instal" di address bar Chrome/Edge).

Isi folder database:
```
METHA-Database/
├── metha-database.json   ← seluruh data (pelanggan, faktur, pembayaran, dst.)
├── sesi-aktif.json       ← penanda komputer yang sedang membuka database
├── lampiran/             ← bukti transfer, SPK, BAST, dll. (berkas terpisah)
└── cadangan/             ← cadangan otomatis harian (14 hari terakhir)
```
- Setiap kali aplikasi dibuka, browser meminta izin ulang ke folder (klik **Izinkan akses folder database**).
- Letakkan folder di **Google Drive for Desktop / OneDrive** agar otomatis tercadang online dan bisa dibuka dari komputer lain.
- Bisa dipakai dari beberapa komputer **secara bergantian**. Jika file diubah komputer lain, aplikasi memuat data terbaru otomatis; jika terjadi bentrok, aplikasi **tidak menimpa** data dan meminta Anda memuat ulang.
- Untuk memindahkan data: salin seluruh folder, lalu pilih folder itu di komputer lain.

### Mode demo — data contoh di browser
Klik *Buka versi demo* di layar awal. Akun demo: `admin`/`admin123`, `direktur`/`direktur123`, `keuangan`/`keuangan123`, `operator`/`operator123`. Data demo fiktif dan hanya tersimpan di browser.

---

## Cara deploy ke GitHub Pages

### Cara A — lewat situs GitHub (tanpa perintah)
1. Buat repository baru di GitHub, misalnya `metha-penagihan` (boleh Public atau Private*).
2. Klik **Add file → Upload files**, lalu seret **seluruh isi** folder ini (termasuk folder `.github`, `assets`, `css`, `js`, file `index.html`, dan `.nojekyll`). Klik **Commit changes**.
   > Folder yang namanya diawali titik (`.github`) kadang tersembunyi. Kalau tidak ikut terunggah, pakai Cara B atau langkah 3 opsi kedua.
3. Buka **Settings → Pages**:
   - **Source: GitHub Actions** (memakai workflow `.github/workflows/deploy.yml` yang sudah disiapkan), **atau**
   - **Source: Deploy from a branch → `main` / `(root)`** lalu **Save**.
4. Tunggu 1–2 menit. Aplikasi bisa dibuka di `https://<nama-akun>.github.io/metha-penagihan/`.

### Cara B — lewat Git (terminal)
```bash
cd metha-penagihan
git init
git add .
git commit -m "Sistem Manajemen Penagihan CV. METHA"
git branch -M main
git remote add origin https://github.com/<nama-akun>/metha-penagihan.git
git push -u origin main
```
Lalu atur **Settings → Pages → Source: GitHub Actions**. Setiap `git push` ke `main` akan men-deploy otomatis.

\* GitHub Pages untuk repository *private* memerlukan akun GitHub berbayar (Pro/Team).

### Menjalankan di komputer sendiri
Buka `index.html` langsung di browser, atau jalankan server lokal:
```bash
python -m http.server 8000   # lalu buka http://localhost:8000
```

---

## Fitur (21 menu sesuai spesifikasi)

| No | Menu | Isi |
|---|---|---|
| 1 | Dasbor | Total tagihan, pembayaran diterima, total piutang, lewat jatuh tempo, jumlah pelanggan, faktur lunas/belum lunas/dicicil, grafik penagihan & penerimaan bulanan, pelanggan dengan utang terbesar, faktur mendekati jatuh tempo, transaksi terbaru, filter tanggal/bulan/tahun |
| 2 | Data Pelanggan | Kode otomatis `PLG-00001`, jenis pelanggan, batas kredit, termin, status. Profil pelanggan: total tagihan, pembayaran, saldo utang, saldo kredit, riwayat faktur & pembayaran, kontrak, rekening koran, kirim pengingat WhatsApp |
| 3–4 | Data Barang / Data Jasa | Kode otomatis/manual, kategori usaha, merek, tipe, satuan, harga modal (khusus peran berwenang), harga jual, pajak |
| 5 | Data Kontrak | Kontrak/SPK, periode, rincian, lampiran, peringatan kontrak berakhir |
| 6 | Penawaran Harga | Surat penawaran (SPH) PDF, status, ubah jadi faktur |
| 7 | Faktur Penagihan | Banyak baris, potongan % atau nominal, pajak, biaya tambahan, terbilang otomatis, lampiran, draf → terbit, pembatalan, nota koreksi, duplikat, PDF A4 navy/emas dengan ringkasan piutang dan kode QR verifikasi |
| 8 | Penagihan Berkala | Bulanan/triwulan/semester/tahunan, tanggal terbit, jatuh tempo, perpanjangan, pengingat; mencegah faktur ganda untuk kontrak & periode yang sama |
| 9 | Pembayaran | Penuh, cicilan, satu pembayaran untuk banyak faktur, alokasi otomatis (jatuh tempo terlama dulu), uang muka, kelebihan bayar → saldo kredit, gunakan saldo kredit, koreksi pembayaran, pengembalian dana, bukti pembayaran |
| 10 | Kwitansi | Dibuat otomatis saat pembayaran dicatat, PDF dengan terbilang & kode QR |
| 11 | Piutang Pelanggan | Seluruh kewajiban per pelanggan & per faktur, pemakaian batas kredit |
| 12 | Saldo Awal Piutang | Utang sebelum aplikasi dipakai, bisa dibayar bertahap, lampiran bukti |
| 13 | Umur Piutang | Belum jatuh tempo, 1–30, 31–60, 61–90, >90 hari dengan indikatornya |
| 14 | Surat Penagihan | SP I/II/III otomatis berisi daftar tunggakan, PDF, kirim WA/email |
| 15 | Pengeluaran | Biaya operasional per kategori, bukti, pembatalan |
| 16 | Laporan | 21 laporan (termasuk laba rugi sederhana), filter periode/pelanggan/kategori usaha/status, ekspor **PDF & Excel** |
| 17 | Notifikasi | H-7, H-3, hari H, H+1, H+7, kontrak H-30, penagihan berkala, pembayaran diterima; tombol kirim WhatsApp & email |
| 18 | Manajemen Pengguna | Akun & matriks hak akses yang bisa diubah (bawaan sesuai spesifikasi), peran baru |
| 19 | Riwayat Aktivitas | Jejak audit semua aktivitas & perubahan transaksi (nilai lama → baru) |
| 20 | Pengaturan | Identitas perusahaan, logo, tanda tangan, stempel, beberapa rekening bank, pajak, format nomor dokumen & pengulangannya, warna dokumen, tema terang/gelap, keluar otomatis |
| + | Impor Excel | Template & impor pelanggan, barang/jasa, saldo awal dengan validasi dan pratinjau |
| + | Persetujuan Direktur | Faktur di atas batas nilai/diskon dan pembatalan faktur/pembayaran diajukan staf, lalu disetujui atau ditolak direktur. Aturan yang sama ditegakkan di server |
| + | Rekonsiliasi Bank | Impor mutasi rekening Excel/CSV (BCA, Mandiri, BRI, BNI, dll.), pencocokan otomatis dengan pembayaran, catat pembayaran langsung dari mutasi, daftar pembayaran yang tidak ada di mutasi |
| + | Email otomatis | Pengingat jatuh tempo (H-7 s.d. H+30) terkirim otomatis setiap pukul 08.00 WITA, kirim tagihan dari halaman faktur, riwayat & status pengiriman (mode online + Brevo) |
| + | Pemasok & Pembelian | Data pemasok, pesanan/bukti pembelian (PDF), terima barang → stok bertambah & utang tercatat, pembatalan dengan pengembalian stok |
| + | Utang Usaha | Utang ke pemasok per pemasok & per pembelian, umur utang, pembayaran ke pemasok (sebagian/lunas), pengingat jatuh tempo |
| + | Persediaan | Stok dihitung dari mutasi (pembelian masuk, faktur keluar, batal faktur kembali), harga pokok rata-rata, stok minimum & peringatan, kartu stok, stok opname, saldo awal stok, per cabang |
| + | Akuntansi | Jurnal otomatis dari semua transaksi + jurnal umum manual, bagan akun, buku besar, neraca saldo, laba rugi, neraca (selalu seimbang), ekspor PDF/Excel |
| + | Multi perusahaan & cabang | Beberapa badan usaha dan cabang dalam satu aplikasi: kop dokumen, nomor dokumen (`{KODE}`, `{CAB}`), rekening, laporan dan akuntansi per perusahaan/cabang; pengguna dapat ditugaskan ke cabang |
| 21 | Cadangan Database | Unduh cadangan (checksum SHA-256), **uji pemulihan**, pulihkan, cadangan otomatis harian (5 terakhir) |

**Penomoran otomatis**: `INV/METHA/2026/12/00001`, `KWT/…`, `SPH/…`, `SP/…`, `BYR/…`, `KTR/…`. Nomor yang pernah terbit tidak pernah dipakai ulang, walaupun dokumennya dibatalkan. Format dan periode pengulangan diatur administrator.

**Dokumen** (faktur, kwitansi, penawaran, surat penagihan, laporan): ukuran A4, bisa dicetak, **diunduh langsung sebagai PDF**, dan dibagikan lewat WhatsApp/email. Di HP, tombol *Bagikan berkas PDF* mengirim file PDF langsung ke WhatsApp.

---

## Keamanan

| Persyaratan | Penerapan pada versi ini |
|---|---|
| Masuk dengan nama pengguna & kata sandi | ✅ |
| Kata sandi bcrypt | ✅ bcrypt (cost 10), aturan minimal 8 karakter huruf+angka |
| Pembatasan hak akses | ✅ matriks hak akses, menu & tombol mengikuti izin |
| Riwayat aktivitas & perubahan transaksi | ✅ |
| Pencegahan nomor faktur ganda | ✅ |
| Faktur/pembayaran terbit tidak bisa dihapus | ✅ koreksi lewat pembatalan / nota koreksi yang tercatat |
| Perlindungan XSS | ✅ seluruh data di-*escape* + Content-Security-Policy |
| Pembatasan percobaan masuk | ✅ akun dikunci 5 menit setelah 5 kali gagal |
| Keluar otomatis saat tidak aktif | ✅ (default 15 menit) |
| HTTPS | ✅ otomatis dari GitHub Pages |
| Pencadangan & uji pemulihan | ✅ cadangan otomatis harian di folder + unduh/uji/pulihkan |
| Transaksi data konsisten | ✅ setiap operasi berjalan sebagai transaksi (gagal = dibatalkan seluruhnya) |
| Nilai uang | ✅ disimpan sebagai bilangan bulat rupiah (bukan float) |

### ⚠️ Batasan yang perlu diketahui
- **Browser**: penyimpanan ke folder hanya di Chrome/Edge desktop. HP, Safari, dan Firefox hanya bisa membuka mode demo.
- **Pemakaian bersamaan**: database berupa satu file, jadi gunakan **bergantian**. Aplikasi memberi peringatan jika database sedang dibuka di komputer lain dan mencegah data saling timpa.
- **Keamanan**: login, kata sandi bcrypt, dan hak akses berjalan di aplikasi, bukan di server. Siapa pun yang bisa membuka folder database (mis. akses ke komputer/Google Drive) bisa membaca file JSON-nya — **batasi akses ke folder tersebut**.
- **Fitur yang memerlukan server**: validasi di server, perlindungan SQL injection/CSRF, autentikasi dua faktor, dan pengiriman WhatsApp/email otomatis. WhatsApp & email dikirim dengan satu klik (pesan sudah disiapkan).
- **Lampiran** maksimal 2 MB per berkas, disimpan di subfolder `lampiran/` dan ikut di dalam *Unduh cadangan*.
- **Otomatisasi** (faktur berkala, pengingat) berjalan saat aplikasi dibuka, bukan saat komputer mati.
- **Kode QR** hanya bisa dipastikan keasliannya di perangkat yang terhubung ke database; di HP pelanggan hanya menampilkan data dokumen.

Untuk banyak pengguna sekaligus dari HP dan komputer, langkah berikutnya adalah backend (Supabase atau Laravel + PostgreSQL/MySQL sesuai rekomendasi spesifikasi bagian 19).

---

## Domain sendiri (opsional)
Jika punya domain (mis. `penagihan.metha.co.id`): buat record DNS **CNAME** ke `marlon666-coder.github.io`, lalu isi domain di **Settings → Pages → Custom domain** dan centang *Enforce HTTPS*.

---

## Struktur berkas
```
index.html               Halaman utama aplikasi
css/app.css              Tampilan (navy, putih, emas; terang/gelap; responsif)
css/doc-fonts.css        Huruf untuk dokumen PDF
js/util.js               Format rupiah, terbilang, tanggal WITA, komponen modal
js/crypto.js             SHA-256, TOTP (2FA), kode pemulihan
js/store.js              Baca/tulis database di folder komputer + cadangan harian
js/db.js                 Penyimpanan, transaksi, nomor dokumen, riwayat aktivitas, cadangan
js/calc.js               Mesin perhitungan: total faktur, piutang, umur piutang, rekening koran
js/services.js           Aturan bisnis (validasi + transaksi) untuk semua modul
js/auth.js               Login bcrypt, sesi, kunci akun, keluar otomatis, hak akses
js/docs.js               Template faktur, kwitansi, SPH, surat penagihan, laporan (PDF)
js/seed.js               Data simulasi awal
js/app.js                Router, menu, komponen tabel & editor baris faktur
js/pages/*.js            Halaman-halaman menu
assets/vendor/           Chart.js, bcryptjs, SheetJS, html2pdf, qrcode-generator (lokal, tanpa CDN)
.github/workflows/       Deploy otomatis ke GitHub Pages
```

Catatan: faktur penagihan komersial pada aplikasi ini **bukan Faktur Pajak resmi** (e-Faktur DJP).


## Aplikasi Windows

Folder `desktop/` membungkus aplikasi yang sama menjadi aplikasi Windows (Electron).

- **Unduh:** [METHA-Penagihan-Setup.exe](https://github.com/Marlon666-coder/managementpenagihan/releases/latest/download/METHA-Penagihan-Setup.exe) (installer, memperbarui diri otomatis) atau `METHA-Penagihan-Portable.exe` dari [halaman Releases](https://github.com/Marlon666-coder/managementpenagihan/releases/latest) (tanpa instal).
- Setiap push ke `main` yang mengubah aplikasi menjalankan workflow **Aplikasi Windows** (`.github/workflows/desktop.yml`) di `windows-latest`, membuat rilis `v1.0.<nomor run>`, dan aplikasi terpasang mengunduhnya otomatis.
- Mode **online** memakai server Supabase yang sama dengan versi web. Mode **folder** menyimpan database langsung ke folder pilihan (tidak perlu izin ulang setiap dibuka).
- Installer belum ditandatangani sertifikat berbayar, jadi Windows SmartScreen bisa menampilkan "Windows protected your PC" → klik **More info** → **Run anyway**.
- Bangun sendiri di Windows: `cd desktop && npm ci && npm run dist` → hasil di `desktop/dist/`. Coba jalankan: `npm start`.
