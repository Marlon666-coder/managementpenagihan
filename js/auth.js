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
  function checkLock(key) { const rec = attempts()[key] || { n: 0, until: 0 }; if (rec.until > Date.now()) throw new Error(`Dikunci sementara karena terlalu banyak percobaan. Coba lagi dalam ${Math.ceil((rec.until - Date.now()) / 60000)} menit.`); }
  function fail(key) {
    const at = attempts(), rec = at[key] || { n: 0, until: 0 };
    rec.n++; if (rec.n >= (DB.s.settings.maxLoginAttempts || 5)) { rec.until = Date.now() + 5 * 60000; rec.n = 0; }
    at[key] = rec; localStorage.setItem(LOCK, JSON.stringify(at));
  }
  function clearFail(key) { const at = attempts(); delete at[key]; localStorage.setItem(LOCK, JSON.stringify(at)); }
  let pending = null; // pengguna yang sudah lolos kata sandi dan menunggu kode verifikasi dua langkah
  // ---------- Mode online (Supabase) ----------
  async function cloudFinish(initInfo) {
    let st = await Cloud.appStatus();
    let r = await Cloud.load();
    if (!st.initialized) {
      const me = (r.state.users || []).find(u => u.id === r.uid);
      if (!me || me.role !== 'admin') throw new Error('Database online belum disiapkan administrator');
      DB.newEmpty();
      Seed.fresh({ companyName: (initInfo && initInfo.companyName) || 'CV. METHA', code: (initInfo && initInfo.code) || 'METHA', adminName: me.name, username: me.username, passHash: null, recoveryHash: null });
      const fresh = JSON.parse(JSON.stringify(DB.s)); delete fresh.users;
      await Cloud.initDb(fresh);
      r = await Cloud.load();
    }
    DB.setCloudState(r.state);
    const u = DB.s.users.find(x => x.id === r.uid);
    if (!u || !u.active || !u.role) { await Cloud.signOut(); throw new Error('Akun Anda belum diaktifkan administrator'); }
    current = u;
    sessionStorage.setItem(SESSION, JSON.stringify({ id: u.id, at: Date.now() }));
    DB.tx(() => { u.lastLogin = U.nowISO(); DB.log('Masuk', 'Keamanan', u.username, 'Berhasil masuk (online)'); });
    startIdle();
    return u;
  }
  async function cloudRestore() {
    const s = await Cloud.session(); if (!s) return null;
    try { const r = await Cloud.load(); DB.setCloudState(r.state); const u = DB.s.users.find(x => x.id === r.uid && x.active); if (!u) return null; current = u; startIdle(); return u; }
    catch (e) { return null; }
  }

  async function login(username, password) {
    if (DB.mode === 'cloud') { await Cloud.signIn(username, password); return cloudFinish(); }
    username = String(username || '').trim().toLowerCase();
    checkLock(username);
    const u = DB.s.users.find(x => x.username.toLowerCase() === username);
    const ok = u ? await compare(password, u.passHash) : (await compare(password, '$2a$10$HeEjegWQEoCpXpDrydj44eiL5my2yHzyc2PkjeWPaEGXKZoxWYCEe'), false);
    if (!ok || !u.active) {
      fail(username);
      DB.tx(() => DB.log('Gagal masuk', 'Keamanan', username, u && !u.active ? 'Akun nonaktif' : 'Nama pengguna atau kata sandi salah'));
      throw new Error(u && !u.active && ok ? 'Akun Anda dinonaktifkan. Hubungi administrator.' : 'Nama pengguna atau kata sandi salah');
    }
    if (u.totpSecret) { pending = { id: u.id, at: Date.now() }; const e = new Error('Masukkan kode verifikasi dua langkah'); e.need2fa = true; throw e; }
    return finish(u);
  }
  async function verify2FA(code) {
    if (DB.mode === 'cloud') { await Cloud.mfaVerify(code); return cloudFinish(); }
    if (!pending || Date.now() - pending.at > 5 * 60000) { pending = null; throw new Error('Sesi verifikasi kedaluwarsa. Masuk ulang.'); }
    const u = DB.get('users', pending.id);
    checkLock(u.username);
    if (!(await Crypto.verifyTotp(u.totpSecret, code))) {
      fail(u.username);
      DB.tx(() => DB.log('Gagal masuk', 'Keamanan', u.username, 'Kode verifikasi dua langkah salah'));
      throw new Error('Kode verifikasi salah atau kedaluwarsa');
    }
    pending = null;
    return finish(u, ' (dengan verifikasi dua langkah)');
  }
  function finish(u, note = '') {
    clearFail(u.username.toLowerCase());
    current = u;
    sessionStorage.setItem(SESSION, JSON.stringify({ id: u.id, at: Date.now() }));
    DB.tx(() => { u.lastLogin = U.nowISO(); DB.log('Masuk', 'Keamanan', u.username, 'Berhasil masuk' + note); });
    startIdle();
    return u;
  }

  // ---- Kode pemulihan administrator ----
  async function newRecoveryCode() {
    const code = Crypto.recoveryCode();
    const h = await hash(Crypto.normCode(code));
    DB.tx(st => { st.settings.recoveryHash = h; st.settings.recoveryAt = U.nowISO(); DB.log('Buat', 'Keamanan', 'Kode pemulihan', 'Kode pemulihan administrator dibuat ulang'); });
    return code;
  }
  async function recover(code, username, newPw) {
    checkLock('__pemulihan__');
    if (!DB.s.settings.recoveryHash) throw new Error('Database ini belum memiliki kode pemulihan');
    if (!(await compare(Crypto.normCode(code), DB.s.settings.recoveryHash))) {
      fail('__pemulihan__'); DB.tx(() => DB.log('Gagal pemulihan', 'Keamanan', username, 'Kode pemulihan salah'));
      throw new Error('Kode pemulihan salah');
    }
    const u = DB.s.users.find(x => x.username.toLowerCase() === String(username || '').trim().toLowerCase() && x.role === 'admin');
    if (!u) throw new Error('Nama pengguna administrator tidak ditemukan');
    if (!newPw || newPw.length < 8 || !/[A-Za-z]/.test(newPw) || !/\d/.test(newPw)) throw new Error('Kata sandi baru minimal 8 karakter dengan huruf dan angka');
    const h = await hash(newPw);
    DB.tx(() => { u.passHash = h; u.active = true; delete u.totpSecret; DB.log('Pemulihan akun', 'Keamanan', u.username, 'Kata sandi diatur ulang dengan kode pemulihan; verifikasi dua langkah dinonaktifkan'); });
    clearFail('__pemulihan__'); clearFail(u.username.toLowerCase());
    return newRecoveryCode(); // kode lama tidak berlaku lagi
  }

  // ---- Verifikasi dua langkah (TOTP) ----
  async function enable2FA(userId, secret, code) {
    if (!(await Crypto.verifyTotp(secret, code))) throw new Error('Kode tidak cocok. Pastikan jam di HP sudah benar lalu coba lagi.');
    DB.tx(() => { const u = DB.get('users', userId); u.totpSecret = secret; DB.log('Aktifkan 2FA', 'Keamanan', u.username, 'Verifikasi dua langkah diaktifkan'); });
  }
  function disable2FA(userId) { DB.tx(() => { const u = DB.get('users', userId); delete u.totpSecret; DB.log('Nonaktifkan 2FA', 'Keamanan', u.username, 'Verifikasi dua langkah dinonaktifkan'); }); }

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
    const wasCloud = DB.mode === 'cloud';
    current = null; sessionStorage.removeItem(SESSION); clearInterval(idleTimer);
    if (wasCloud) { Cloud.flush().then(() => Cloud.signOut()).then(() => App.toCloudLogin(reason)); return; }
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
    if (DB.mode === 'cloud') {
      if (oldPw !== undefined) await Cloud.changeOwnPassword(u.email, oldPw, newPw); else await Cloud.setPassword(userId, newPw);
      DB.tx(() => { if (oldPw !== undefined) u.pwChangedAt = U.nowISO(); DB.log('Ubah kata sandi', 'Pengguna', u.username, ''); });
      return;
    }
    if (oldPw !== undefined && !(await compare(oldPw, u.passHash))) throw new Error('Kata sandi lama salah');
    const h = await hash(newPw);
    DB.tx(() => { u.passHash = h; u.pwChangedAt = U.nowISO(); DB.log('Ubah kata sandi', 'Pengguna', u.username, ''); });
  }

  return { cloudFinish, cloudRestore, login, verify2FA, logout, restore, user, role, can, need, hash, compare, changePassword, newRecoveryCode, recover, enable2FA, disable2FA };
})();
