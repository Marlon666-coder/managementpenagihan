// Aplikasi Windows "METHA Penagihan" — membungkus aplikasi web yang sama dengan Electron.
// Halaman dimuat dari berkas di dalam aplikasi (bisa dipakai tanpa internet untuk mode folder),
// database folder disimpan langsung ke disk lewat Node.js, dan pembaruan diunduh otomatis dari GitHub Releases.
'use strict';
const { app, BrowserWindow, protocol, ipcMain, dialog, shell, Menu, session } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { Readable } = require('stream');

const WEB = path.join(__dirname, 'web');
const WEB_URL = 'https://marlon666-coder.github.io/managementpenagihan/';
const RELEASES_URL = 'https://github.com/Marlon666-coder/managementpenagihan/releases/latest';
const START = 'app://metha/index.html';

protocol.registerSchemesAsPrivileged([{
  scheme: 'app',
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
}]);

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('id.co.metha.penagihan');

// ---------- penyajian berkas aplikasi lewat app://metha/ (mendukung Range untuk video tutorial) ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.mp4': 'video/mp4',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
};
async function serve(req) {
  const url = new URL(req.url);
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.normalize(path.join(WEB, rel));
  if (!file.startsWith(WEB + path.sep)) return new Response('Tidak diizinkan', { status: 403 });
  let st;
  try { st = await fsp.stat(file); } catch { return new Response('Tidak ditemukan', { status: 404 }); }
  if (st.isDirectory()) return serve(new Request(new URL('index.html', req.url.endsWith('/') ? req.url : req.url + '/')));
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
  const range = req.headers.get('range');
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (m) {
    let start = m[1] ? +m[1] : st.size - +m[2];
    let end = m[1] && m[2] ? +m[2] : st.size - 1;
    if (!m[1]) end = st.size - 1;
    if (start >= st.size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${st.size}` } });
    end = Math.min(end, st.size - 1);
    return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), {
      status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': String(end - start + 1) },
    });
  }
  return new Response(Readable.toWeb(fs.createReadStream(file)), { status: 200, headers: { ...headers, 'Content-Length': String(st.size) } });
}

// ---------- akses folder database (hanya folder yang dipilih pengguna) ----------
const ROOTS_FILE = () => path.join(app.getPath('userData'), 'folder-database.json');
let roots = [];
function loadRoots() { try { roots = JSON.parse(fs.readFileSync(ROOTS_FILE(), 'utf8')); } catch { roots = []; } }
function saveRoots() { try { fs.writeFileSync(ROOTS_FILE(), JSON.stringify(roots)); } catch { /* */ } }
function addRoot(p) { p = path.resolve(p); if (!roots.includes(p)) { roots.push(p); saveRoots(); } }
function guard(p) {
  const abs = path.resolve(String(p || ''));
  if (!roots.some(r => abs === r || abs.startsWith(r + path.sep))) throw new Error('Folder ini belum diizinkan. Pilih ulang folder database.');
  return abs;
}
const ok = (f) => async (_e, ...a) => f(...a);
function registerIpc() {
  ipcMain.handle('app:version', ok(() => app.getVersion()));
  ipcMain.handle('app:update', ok(() => checkUpdates(true)));
  ipcMain.handle('fs:pick', async (e) => {
    if (!app.isPackaged && process.env.METHA_TEST_FOLDER) { addRoot(process.env.METHA_TEST_FOLDER); return path.resolve(process.env.METHA_TEST_FOLDER); }
    const win = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showOpenDialog(win, {
      title: 'Pilih folder database METHA',
      defaultPath: path.join(app.getPath('documents')),
      buttonLabel: 'Gunakan folder ini',
      properties: ['openDirectory', 'createDirectory', 'promptToCreate'],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    await fsp.mkdir(r.filePaths[0], { recursive: true });
    addRoot(r.filePaths[0]);
    return path.resolve(r.filePaths[0]);
  });
  ipcMain.handle('fs:allow', ok((p) => roots.includes(path.resolve(String(p)))));
  ipcMain.handle('fs:stat', ok(async (p) => {
    try { const s = await fsp.stat(guard(p)); return { size: s.size, mtime: Math.floor(s.mtimeMs), dir: s.isDirectory() }; } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  }));
  ipcMain.handle('fs:read', ok(async (p) => {
    const f = guard(p);
    try { const [data, s] = await Promise.all([fsp.readFile(f), fsp.stat(f)]); return { data, mtime: Math.floor(s.mtimeMs) }; } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  }));
  ipcMain.handle('fs:write', ok(async (p, data) => {
    // tulis ke berkas sementara lalu ganti nama → berkas database tidak pernah setengah tertulis
    const f = guard(p), tmp = f + '.tmp-' + process.pid;
    await fsp.writeFile(tmp, Buffer.from(data));
    try { await fsp.rename(tmp, f); } catch (e) { await fsp.copyFile(tmp, f); await fsp.rm(tmp, { force: true }); }
    return Math.floor((await fsp.stat(f)).mtimeMs);
  }));
  ipcMain.handle('fs:touch', ok(async (p) => { const f = guard(p); try { await fsp.access(f); } catch { await fsp.writeFile(f, ''); } return true; }));
  ipcMain.handle('fs:mkdir', ok(async (p) => { await fsp.mkdir(guard(p), { recursive: true }); return true; }));
  ipcMain.handle('fs:list', ok(async (p) => {
    try { return (await fsp.readdir(guard(p), { withFileTypes: true })).filter(d => !d.name.includes('.tmp-')).map(d => ({ name: d.name, dir: d.isDirectory() })); }
    catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  }));
  ipcMain.handle('fs:remove', ok(async (p) => { await fsp.rm(guard(p), { recursive: true, force: true }); return true; }));
}

// ---------- jendela ----------
const STATE_FILE = () => path.join(app.getPath('userData'), 'jendela.json');
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8')); } catch { return { width: 1360, height: 860, maximized: true }; } }
function saveState(win) {
  try { const b = win.getNormalBounds(); fs.writeFileSync(STATE_FILE(), JSON.stringify({ ...b, maximized: win.isMaximized() })); } catch { /* */ }
}
const isInternal = (u) => u.startsWith('app://metha/');
function openOutside(u) { if (/^(https?:|mailto:|tel:|whatsapp:)/i.test(u)) shell.openExternal(u); }

let main = null;
function createWindow() {
  const s = loadState();
  main = new BrowserWindow({
    x: s.x, y: s.y, width: s.width || 1360, height: s.height || 860, minWidth: 900, minHeight: 600,
    title: 'METHA Penagihan', icon: path.join(__dirname, 'icon.png'), backgroundColor: '#0f1d3a', show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  if (s.maximized) main.maximize();
  main.once('ready-to-show', () => main.show());
  main.on('close', () => saveState(main));
  main.on('closed', () => { main = null; });
  wireContents(main.webContents);
  main.loadURL(START);
}
function wireContents(wc) {
  wc.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || url.startsWith('blob:app://metha') || isInternal(url)) {
      return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'), width: 1000, height: 800 } };
    }
    openOutside(url); return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => { if (!isInternal(url) && !url.startsWith('blob:')) { e.preventDefault(); openOutside(url); } });
  // Halaman menahan penutupan karena data masih disimpan → tanya pengguna
  wc.on('will-prevent-unload', (e) => {
    const win = BrowserWindow.fromWebContents(wc);
    const c = dialog.showMessageBoxSync(win, {
      type: 'warning', buttons: ['Tunggu dulu', 'Tetap tutup'], defaultId: 0, cancelId: 0, title: 'Data sedang disimpan',
      message: 'Perubahan terakhir masih sedang disimpan.', detail: 'Tunggu beberapa detik sampai tulisan "Tersimpan" muncul, lalu tutup lagi.',
    });
    if (c === 1) e.preventDefault();
  });
}
app.on('web-contents-created', (_e, wc) => { if (wc.getType() === 'window' && main && wc !== main.webContents) wireContents(wc); });

function buildMenu() {
  const tpl = [
    { label: 'Berkas', submenu: [
      { label: 'Muat ulang', accelerator: 'CmdOrCtrl+R', click: () => main && main.webContents.reload() },
      { label: 'Muat ulang paksa', accelerator: 'CmdOrCtrl+Shift+R', click: () => main && main.webContents.reloadIgnoringCache() },
      { type: 'separator' },
      { label: 'Keluar', accelerator: 'Alt+F4', role: 'quit' },
    ] },
    { label: 'Edit', submenu: [
      { label: 'Urungkan', role: 'undo' }, { label: 'Ulangi', role: 'redo' }, { type: 'separator' },
      { label: 'Potong', role: 'cut' }, { label: 'Salin', role: 'copy' }, { label: 'Tempel', role: 'paste' }, { label: 'Pilih semua', role: 'selectAll' },
    ] },
    { label: 'Tampilan', submenu: [
      { label: 'Perbesar', role: 'zoomIn', accelerator: 'CmdOrCtrl+=' }, { label: 'Perkecil', role: 'zoomOut' }, { label: 'Ukuran normal', role: 'resetZoom' },
      { type: 'separator' }, { label: 'Layar penuh', role: 'togglefullscreen' },
      { type: 'separator' }, { label: 'Alat pengembang', accelerator: 'CmdOrCtrl+Shift+I', role: 'toggleDevTools' },
    ] },
    { label: 'Bantuan', submenu: [
      { label: 'Periksa pembaruan', click: () => checkUpdates(true) },
      { label: 'Buka versi web', click: () => shell.openExternal(WEB_URL) },
      { label: 'Halaman unduhan', click: () => shell.openExternal(RELEASES_URL) },
      { type: 'separator' },
      { label: 'Tentang', click: () => dialog.showMessageBox(main, { type: 'info', title: 'Tentang', icon: path.join(__dirname, 'icon.png'),
        message: 'METHA Penagihan', detail: `Sistem Manajemen Penagihan CV. METHA\nVersi ${app.getVersion()}\n\nData mode online tersimpan di server Supabase; data mode folder tersimpan di folder yang Anda pilih.` }) },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

// ---------- pembaruan otomatis dari GitHub Releases ----------
let updater = null, updateReady = false;
function setupUpdater() {
  if (!app.isPackaged || process.env.PORTABLE_EXECUTABLE_DIR) return; // versi portable diperbarui manual
  try { updater = require('electron-updater').autoUpdater; } catch { return; }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.on('update-downloaded', (info) => {
    updateReady = true;
    const c = dialog.showMessageBoxSync(main, {
      type: 'info', buttons: ['Pasang sekarang', 'Nanti saja'], defaultId: 0, cancelId: 1, title: 'Pembaruan siap',
      message: `Versi baru ${info.version} sudah diunduh.`, detail: 'Pilih "Pasang sekarang" untuk memulai ulang aplikasi, atau pembaruan akan dipasang otomatis saat aplikasi ditutup.',
    });
    if (c === 0) updater.quitAndInstall();
  });
  updater.on('error', (e) => console.warn('Pembaruan gagal:', e && e.message));
  setTimeout(() => checkUpdates(false), 8000);
  setInterval(() => checkUpdates(false), 4 * 3600 * 1000);
}
async function checkUpdates(manual) {
  if (!updater) {
    if (manual) {
      const c = dialog.showMessageBoxSync(main, { type: 'info', buttons: ['Buka halaman unduhan', 'Tutup'], title: 'Pembaruan',
        message: `Versi terpasang: ${app.getVersion()}`, detail: 'Versi portable tidak diperbarui otomatis. Unduh versi terbaru dari halaman unduhan.' });
      if (c === 0) shell.openExternal(RELEASES_URL);
    }
    return { auto: false };
  }
  if (updateReady) { if (manual) updater.quitAndInstall(); return { ready: true }; }
  try {
    const r = await updater.checkForUpdates();
    const latest = r && r.updateInfo && r.updateInfo.version;
    if (manual) {
      if (latest && latest !== app.getVersion()) dialog.showMessageBox(main, { type: 'info', title: 'Pembaruan', message: `Versi ${latest} sedang diunduh…`, detail: 'Anda akan diberi tahu setelah selesai.' });
      else dialog.showMessageBox(main, { type: 'info', title: 'Pembaruan', message: 'Aplikasi sudah versi terbaru.', detail: `Versi ${app.getVersion()}` });
    }
    return { latest };
  } catch (e) {
    if (manual) dialog.showMessageBox(main, { type: 'warning', title: 'Pembaruan', message: 'Tidak dapat memeriksa pembaruan.', detail: 'Periksa koneksi internet lalu coba lagi.\n\n' + (e && e.message || '') });
    return { error: true };
  }
}

app.on('second-instance', () => { if (main) { if (main.isMinimized()) main.restore(); main.focus(); } });
app.on('window-all-closed', () => app.quit());
app.whenReady().then(() => {
  loadRoots();
  protocol.handle('app', serve);
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(['notifications', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen'].includes(perm)));
  session.defaultSession.on('will-download', (_e, item) => {
    item.setSaveDialogOptions({ title: 'Simpan berkas', defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
  });
  registerIpc();
  buildMenu();
  createWindow();
  setupUpdater();
});
