/* Autentikasi: kata sandi bcrypt, pembatasan percobaan masuk, sesi, keluar otomatis, hak akses */
'use strict';
const Auth = (() => {
  const SESSION = 'metha_session';
  const LOCK = 'metha_login_attempts';
  let current = null, idleTimer = null, lastAct = Date.now();
  const bcrypt = () => window.dcodeIO.bcrypt;

  const hash = (pw) => new Promise((res, rej) => bcrypt().hash(pw, 10, (e, h) => e ? rej(e) : res(h)));
  const compare = (pw, h) => new Promise((res) => bcrypt().compare(pw, h, (e, ok) => res(!e && ok)));

  function attempts() { try { return JSON.parse(localStorage.getItem(LOCK) || '{}'); } catch { return {}; } }
  async function login(username, password) {
    username = String(username || '').trim().toLowerCase();
    const at = attempts(), rec = at[username] || { n: 0, until: 0 };
    if (rec.until > Date.now()) throw new Error(`Akun dikunci sementara. Coba lagi dalam ${Math.ceil((rec.until - Date.now()) / 60000)} menit.`);
    const u = DB.s.users.find(x => x.username.toLowerCase() === username);
    const ok = u ? await compare(password, u.passHash) : (await compare(password, '$2a$10$HeEjegWQEoCpXpDrydj44eiL5my2yHzyc2PkjeWPaEGXKZoxWYCEe'), false);
    if (!ok || !u.active) {
      rec.n++; if (rec.n >= (DB.s.settings.maxLoginAttempts || 5)) { rec.until = Date.now() + 5 * 60000; rec.n = 0; }
      at[username] = rec; localStorage.setItem(LOCK, JSON.stringify(at));
      DB.tx(() => DB.log('Gagal masuk', 'Keamanan', username, u && !u.active ? 'Akun nonaktif' : 'Nama pengguna atau kata sandi salah'));
      throw new Error(u && !u.active && ok ? 'Akun Anda dinonaktifkan. Hubungi administrator.' : 'Nama pengguna atau kata sandi salah');
    }
    delete at[username]; localStorage.setItem(LOCK, JSON.stringify(at));
    current = u;
    sessionStorage.setItem(SESSION, JSON.stringify({ id: u.id, at: Date.now() }));
    DB.tx(() => { u.lastLogin = U.nowISO(); DB.log('Masuk', 'Keamanan', u.username, 'Berhasil masuk'); });
    startIdle();
    return u;
  }
  function restore() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION) || 'null');
      if (!s) return null;
      const u = DB.s.users.find(x => x.id === s.id && x.active);
      if (!u) return null;
      current = u; startIdle(); return u;
    } catch { return null; }
  }
  function logout(reason) {
    if (current) DB.tx(() => DB.log('Keluar', 'Keamanan', current.username, reason || 'Keluar'));
    current = null; sessionStorage.removeItem(SESSION); clearInterval(idleTimer);
    location.hash = '#/masuk';
    App.render();
    if (reason) U.toast(reason);
  }
  function startIdle() {
    clearInterval(idleTimer); lastAct = Date.now();
    idleTimer = setInterval(() => {
      const mins = DB.s.settings.idleMinutes || 0;
      if (mins > 0 && current && Date.now() - lastAct > mins * 60000) logout(`Anda keluar otomatis karena tidak aktif selama ${mins} menit`);
    }, 15000);
  }
  ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'].forEach(ev => window.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));

  const user = () => current;
  const role = () => current && DB.s.roles[current.role];
  const can = (perm) => !!(current && DB.s.roles[current.role] && DB.s.roles[current.role].perms[perm]);
  function need(perm) { if (!can(perm)) throw new Error('Anda tidak memiliki hak akses untuk tindakan ini'); }

  async function changePassword(userId, newPw, oldPw) {
    if (!newPw || newPw.length < 8) throw new Error('Kata sandi minimal 8 karakter');
    if (!/[A-Za-z]/.test(newPw) || !/\d/.test(newPw)) throw new Error('Kata sandi harus mengandung huruf dan angka');
    const u = DB.get('users', userId);
    if (oldPw !== undefined && !(await compare(oldPw, u.passHash))) throw new Error('Kata sandi lama salah');
    const h = await hash(newPw);
    DB.tx(() => { u.passHash = h; u.pwChangedAt = U.nowISO(); DB.log('Ubah kata sandi', 'Pengguna', u.username, ''); });
  }

  return { login, logout, restore, user, role, can, need, hash, changePassword };
})();
