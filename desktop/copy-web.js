// Salin file situs web (folder induk) ke desktop/web agar ikut dibungkus ke dalam aplikasi Windows.
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..'), DST = path.join(__dirname, 'web');
const ITEMS = ['index.html', 'config.js', 'manifest.webmanifest', 'css', 'js', 'assets'];
fs.rmSync(DST, { recursive: true, force: true });
for (const it of ITEMS) fs.cpSync(path.join(SRC, it), path.join(DST, it), { recursive: true });
console.log('Berkas web disalin ke', DST);
