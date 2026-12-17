/* Mode ONLINE: Supabase (gratis). Data di PostgreSQL, setiap perubahan dikirim sebagai satu transaksi
   dan divalidasi ulang di server (hak akses, total faktur, alokasi, nomor ganda, faktur terbit tidak bisa diubah). */
'use strict';
const Cloud = (() => {
  const CFG_KEY = 'metha_cloud_cfg';
  let sb = null, version = 0, queue = [], busy = false, status = 'idle', listeners = [];
  const setStatus = (s, m) => { status = s; listeners.forEach(f => f(s, m)); };

  function config() {
    const c = (window.METHA_CONFIG && window.METHA_CONFIG.supabaseUrl) ? window.METHA_CONFIG : null;
    if (c) return { url: c.supabaseUrl, key: c.supabaseKey, fixed: true };
    try { const l = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); if (l && l.url) return l; } catch { /* */ }
    return null;
  }
  const configured = () => !!config();
  function saveConfig(url, key) { localStorage.setItem(CFG_KEY, JSON.stringify({ url: url.trim().replace(/\/+$/, ''), key: key.trim() })); sb = null; }
  function clearConfig() { localStorage.removeItem(CFG_KEY); sb = null; }
  function client() {
    if (sb) return sb;
    const c = config(); if (!c) throw new Error('Supabase belum dikonfigurasi');
    if (typeof supabase === 'undefined') throw new Error('Pustaka Supabase gagal dimuat');
    sb = supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'metha-auth' } });
    return sb;
  }
  const msg = (e) => {
    const m = (e && (e.message || e.error_description || e.msg)) || String(e);
    if (/Invalid login credentials/i.test(m)) return 'Nama pengguna/email atau kata sandi salah';
    if (/Email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Matikan "Confirm email" di Supabase (Authentication → Sign In / Providers → Email).';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
    if (/rate limit/i.test(m)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
    return m;
  };
  async function rpc(name, args) {
    const { data, error } = await client().rpc(name, args || {});
    if (error) { const e = new Error(msg(error)); e.raw = error; throw e; }
    return data;
  }

  // ---------- Status & akun ----------
  const appStatus = () => rpc('app_status');
  async function session() { const { data } = await client().auth.getSession(); return data.session; }
  async function signIn(login, password) {
    let email = String(login || '').trim();
    if (!email.includes('@')) { email = await rpc('username_email', { p_username: email }); if (!email) throw new Error('Nama pengguna/email atau kata sandi salah'); }
    const { error } = await client().auth.signInWithPassword({ email, password });
    if (error) throw new Error(msg(error));
    const { data: aal } = await client().auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') { const e = new Error('Masukkan kode verifikasi dua langkah'); e.need2fa = true; throw e; }
  }
  async function mfaVerify(code) {
    const { data: f, error: e1 } = await client().auth.mfa.listFactors();
    if (e1) throw new Error(msg(e1));
    const factor = (f.totp || []).find(x => x.status === 'verified');
    if (!factor) throw new Error('Faktor 2FA tidak ditemukan');
    const { error } = await client().auth.mfa.challengeAndVerify({ factorId: factor.id, code: String(code).replace(/\D/g, '') });
    if (error) throw new Error('Kode verifikasi salah atau kedaluwarsa');
  }
  async function signUp(email, password, meta, separate) {
    const c = separate ? supabase.createClient(config().url, config().key, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'metha-tmp' } }) : client();
    const { data, error } = await c.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: meta } });
    if (error) throw new Error(msg(error));
    if (!data.session && !separate) throw new Error('Akun dibuat tetapi perlu konfirmasi email. Matikan "Confirm email" di Supabase lalu coba masuk.');
    return data.user;
  }
  async function signOut() { try { await client().auth.signOut(); } catch { /* */ } version = 0; queue = []; }
  async function changeOwnPassword(email, oldPw, newPw) {
    const { error: e1 } = await client().auth.signInWithPassword({ email, password: oldPw });
    if (e1) throw new Error('Kata sandi lama salah');
    const { error } = await client().auth.updateUser({ password: newPw });
    if (error) throw new Error(msg(error));
  }
  async function mfaEnroll() {
    const { data, error } = await client().auth.mfa.enroll({ factorType: 'totp', friendlyName: 'METHA ' + Date.now() });
    if (error) throw new Error(msg(error));
    return { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
  }
  async function mfaConfirm(factorId, code) {
    const { error } = await client().auth.mfa.challengeAndVerify({ factorId, code: String(code).replace(/\D/g, '') });
    if (error) { await client().auth.mfa.unenroll({ factorId }).catch(() => {}); throw new Error('Kode tidak cocok. Pastikan jam HP sudah benar lalu coba lagi.'); }
  }
  async function mfaFactors() { const { data } = await client().auth.mfa.listFactors(); return (data && data.totp || []).filter(f => f.status === 'verified'); }
  async function mfaDisable() { for (const f of await mfaFactors()) { const { error } = await client().auth.mfa.unenroll({ factorId: f.id }); if (error) throw new Error(msg(error)); } }

  // ---------- Data ----------
  async function load() {
    const r = await rpc('load_state');
    version = Number(r.version) || 0;
    return { state: r.state, uid: r.uid };
  }
  const initDb = async (st) => { version = Number(await rpc('init_db', { p_state: st })) || version; };
  const replaceState = async (st, note) => { version = Number(await rpc('replace_state', { p_state: st, p_note: note || 'Pemulihan data' })) || version; };

  // Ubah state (objek aplikasi) → daftar perubahan per dokumen
  const KV = ['sequences', 'counters', 'usedNumbers', 'notifReads', 'expenseCategories'];
  function docMap(st) {
    const m = new Map();
    DB.COLLECTIONS.concat(['invites']).forEach(c => (st[c] || []).forEach(d => { if (d && d.id) m.set(c + '\u0001' + d.id, d); }));
    if (st.settings) m.set('settings\u0001main', st.settings);
    Object.entries(st.roles || {}).forEach(([k, v]) => m.set('roles\u0001' + k, v));
    KV.forEach(k => { if (st[k] !== undefined) m.set('kv\u0001' + k, { v: st[k] }); });
    return m;
  }
  function diff(before, after) {
    const a = docMap(before), b = docMap(after), out = [];
    b.forEach((doc, key) => { const old = a.get(key); if (!old || JSON.stringify(old) !== JSON.stringify(doc)) { const [c, id] = key.split('\u0001'); out.push({ c, id, doc }); } });
    a.forEach((doc, key) => { if (!b.has(key)) { const [c, id] = key.split('\u0001'); out.push({ c, id, doc: null }); } });
    return out;
  }
  function enqueue(changes, label) {
    if (!changes.length) return;
    queue.push({ changes, label });
    setStatus('saving');
    pump();
  }
  async function pump() {
    if (busy) return;
    busy = true;
    while (queue.length) {
      const job = queue[0];
      try {
        const v = await rpc('commit', { p_base: version, p_changes: job.changes, p_action: job.label || null });
        version = Number(v) || version;
        queue.shift();
      } catch (e) {
        queue = [];
        const conflict = /VERSION_CONFLICT/.test(e.message);
        setStatus('error', e.message);
        try { await reload(); } catch { /* */ }
        U.toast(conflict ? 'Data baru saja diubah pengguna lain. Data terbaru sudah dimuat — silakan ulangi tindakan terakhir Anda.' : 'Ditolak server: ' + e.message.replace(/^.*?ERROR:\s*/, ''), 'err');
        break;
      }
    }
    busy = false;
    if (!queue.length && status === 'saving') setStatus('saved');
  }
  const idle = () => !busy && !queue.length;
  async function reload() {
    const { state } = await load();
    DB.setCloudState(state);
    App.render();
  }
  async function poll() {
    if (!idle() || !Auth.user() || document.querySelector('.modal-bg')) return;
    try { const v = Number(await rpc('state_version')); if (v !== version) { await reload(); U.toast('Data diperbarui dari pengguna lain'); } }
    catch (e) { if (/JWT|session|not authenticated/i.test(e.message)) Auth.logout('Sesi berakhir. Silakan masuk kembali.'); }
  }
  function flush() { return new Promise(res => { const t = setInterval(() => { if (idle()) { clearInterval(t); res(); } }, 100); }); }

  // ---------- Lampiran (Supabase Storage, privat) ----------
  async function upload(file) {
    const ext = (String(file.name).match(/\.[a-z0-9]{1,6}$/i) || [''])[0].toLowerCase();
    const path = `${U.today().slice(0, 7)}/${U.uid()}${ext}`;
    const { error } = await client().storage.from('lampiran').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
    if (error) throw new Error('Gagal mengunggah lampiran: ' + msg(error));
    return 'sb:' + path;
  }
  async function signedUrl(ref) {
    const { data, error } = await client().storage.from('lampiran').createSignedUrl(ref.replace(/^sb:/, ''), 120);
    if (error) throw new Error(msg(error));
    return data.signedUrl;
  }

  // ---------- Administrasi pengguna ----------
  const setPassword = (uid, pw) => rpc('admin_set_password', { p_uid: uid, p_password: pw });
  const resetMfa = (uid) => rpc('admin_reset_mfa', { p_uid: uid });
  const mfaUsers = () => rpc('user_mfa_list');
  const portal = (token) => rpc('portal_view', { p_token: token });

  // ---------- Email (Brevo lewat server; lihat supabase/email.sql) ----------
  const emailStatus = () => rpc('email_status');
  const emailSetKey = (k) => rpc('email_set_key', { p_key: k });
  // Sesudah kirim: muat ulang data tanpa menggambar ulang halaman (agar modal/form tidak hilang)
  const quietReload = async () => { try { const { state } = await load(); DB.setCloudState(state); } catch { /* */ } };
  const emailTest = async (to) => { await flush(); const r = await rpc('email_test', { p_to: to }); await quietReload(); return r; };
  const emailSend = async (customerId, targets, kind) => { await flush(); const r = await rpc('email_send', { p_customer: customerId, p_targets: targets || [], p_kind: kind || 'pengingat' }); await quietReload(); return r; };

  return { config, configured, saveConfig, clearConfig, client, appStatus, session, signIn, mfaVerify, signUp, signOut, changeOwnPassword, mfaEnroll, mfaConfirm, mfaFactors, mfaDisable,
    load, initDb, replaceState, diff, enqueue, flush, idle, reload, poll, upload, signedUrl, setPassword, resetMfa, mfaUsers, portal, emailStatus, emailSetKey, emailTest, emailSend, quietReload,
    onStatus: (f) => listeners.push(f), get status() { return status; }, get version() { return version; } };
})();
