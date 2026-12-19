/* Notifikasi, manajemen pengguna, riwayat aktivitas, pengaturan, cadangan database, verifikasi, profil */
'use strict';
(() => {
  const e = U.esc;

  // ================= NOTIFIKASI =================
  function buildNotifs() {
    const T = U.today(), out = [];
    const co = DB.s.settings.company.name;
    Calc.receivables(null).filter(r => r.outstanding > 0).forEach(r => {
      const c = DB.get('customers', r.customerId) || {};
      const dd = U.diffDays(r.dueDate, T); // >0 = belum jatuh tempo
      let stage = null;
      if (dd >= 4 && dd <= 7) stage = ['H-7', 'Faktur mendekati jatuh tempo', 'info', `akan jatuh tempo pada ${U.d(r.dueDate)} (H-${dd})`];
      else if (dd >= 1 && dd <= 3) stage = ['H-3', 'Pengingat pembayaran', 'warn', `jatuh tempo ${dd} hari lagi (${U.d(r.dueDate)})`];
      else if (dd === 0) stage = ['H', 'Faktur jatuh tempo hari ini', 'warn', 'jatuh tempo hari ini'];
      else if (dd <= -1 && dd > -7) stage = ['H+1', 'Faktur menunggak', 'danger', `telah lewat jatuh tempo ${-dd} hari`];
      else if (dd <= -7) stage = ['H+7', 'Tunggakan lanjutan', 'danger', `menunggak ${-dd} hari sejak ${U.d(r.dueDate)}`];
      if (!stage) return;
      const text = `Yth. ${c.pic || c.name},\n\nKami mengingatkan tagihan ${r.no} sebesar ${U.rp(r.outstanding)} ${stage[3]}. Mohon dapat segera diselesaikan.\n\nTerima kasih.\n${co}`;
      out.push({ key: `${r.type}:${r.id}:${stage[0]}`, cat: 'Penagihan', stage: stage[0], title: stage[1], level: stage[2], date: dd > 0 ? U.addDays(r.dueDate, dd <= 3 ? -3 : -7) : U.addDays(r.dueDate, dd === 0 ? 0 : dd > -7 ? 1 : 7),
        msg: `${r.no} — ${c.name}: sisa ${U.rp(r.outstanding)} ${stage[3]}`, link: r.type === 'INV' ? '#/faktur/' + r.id : '#/saldo-awal', wa: c.wa, email: c.email, cust: c.id, tid: r.id, text, subject: `Pengingat tagihan ${r.no}` });
    });
    DB.s.contracts.filter(k => k.status === 'Aktif' && k.end).forEach(k => {
      const left = U.diffDays(k.end, T);
      if (left >= 0 && left <= 30) out.push({ key: `KTR:${k.id}:${k.end}`, cat: 'Kontrak', stage: 'H-30', title: 'Kontrak akan berakhir', level: 'warn', date: U.addDays(k.end, -30), msg: `${k.no} — ${Svc.custName(k.customerId)} (${k.title}) berakhir ${U.d(k.end)} (${left} hari lagi)`, link: '#/kontrak?lihat=' + k.id });
    });
    DB.s.recurring.filter(r => r.active).forEach(r => {
      const p = Svc.recurringPeriods(r).find(x => !Svc.periodInvoice(r, x.key));
      if (!p) return;
      const d = U.diffDays(p.issueDate, T);
      if (d <= 3) out.push({ key: `REC:${r.id}:${p.key}`, cat: 'Penagihan berkala', stage: 'Jadwal', title: 'Penagihan berkala sesuai jadwal', level: d <= 0 ? 'warn' : 'info', date: U.addDays(p.issueDate, -3), msg: `${r.name} — periode ${p.label}, terbit ${U.d(p.issueDate)}${d <= 0 ? ' (belum dibuat)' : ''}`, link: '#/berkala?lihat=' + r.id });
    });
    if (Pages._approval) out.push(...Pages._approval.notifs());
    if (typeof Ops !== 'undefined') {
      Ops.lowStock().forEach(p => { const q = Ops.stockOf(p.id); out.push({ key: `STK:${p.id}:${q}`, cat: 'Persediaan', stage: q <= 0 ? 'Habis' : 'Menipis', title: q <= 0 ? 'Stok habis' : 'Stok menipis', level: q <= 0 ? 'danger' : 'warn', date: T,
        msg: `${p.name}: sisa ${U.fmtN(q)} ${p.unit || ''} (minimum ${U.fmtN(p.minStock)})`, link: '#/persediaan' }); });
      if (Auth.can('purchase.manage') || Auth.can('purchase.pay')) Ops.payables().filter(r => r.outstanding > 0).forEach(r => { const d = U.diffDays(r.pu.dueDate || r.pu.date, T); if (d > 3) return;
        out.push({ key: `UT:${r.pu.id}:${d < 0 ? 'lewat' : d}`, cat: 'Utang usaha', stage: d < 0 ? 'Lewat' : d === 0 ? 'Hari H' : `H-${d}`, title: d < 0 ? 'Utang ke pemasok lewat jatuh tempo' : 'Utang ke pemasok jatuh tempo', level: d < 0 ? 'danger' : 'warn', date: r.pu.dueDate,
          msg: `${r.pu.no} — ${Ops.supName(r.pu.supplierId)}: sisa ${U.rp(r.outstanding)}, jatuh tempo ${U.d(r.pu.dueDate)}`, link: '#/pembelian/' + r.pu.id }); });
    }
    DB.s.notifLog.slice(0, 30).forEach(n => out.push({ key: 'LOG:' + n.id, cat: 'Pembayaran', stage: 'Saat dicatat', title: n.title, level: 'ok', date: n.at.slice(0, 10), msg: n.msg, link: n.link }));
    return out.sort((a, b) => (b.date > a.date ? 1 : -1));
  }
  Pages.notifikasi = {
    title: 'Notifikasi',
    list: () => buildNotifs(),
    unread() { try { return buildNotifs().filter(n => !DB.s.notifReads[n.key]).length; } catch { return 0; } },
    render(el) {
      let cat = '';
      const draw = () => {
        const all = buildNotifs(), list = all.filter(n => !cat || n.cat === cat);
        const cats = ['Penagihan', 'Persetujuan', 'Kontrak', 'Penagihan berkala', 'Pembayaran', 'Persediaan', 'Utang usaha'].filter(c => !['Persetujuan', 'Persediaan', 'Utang usaha'].includes(c) || all.some(n => n.cat === c));
        const col = { info: 'var(--info)', warn: '#eab308', danger: 'var(--danger)', ok: 'var(--ok)' };
        const serverMail = DB.mode === 'cloud' && DB.s.settings.email && DB.s.settings.email.enabled && (Auth.can('invoice.issue') || Auth.can('payment.record'));
        const sentKeys = new Set((DB.s.emailLog || []).filter(x => x.status !== 'gagal').flatMap(x => x.keys || []));
        el.innerHTML = `${UI.head('Notifikasi & Pengingat', `${all.filter(n => !DB.s.notifReads[n.key]).length} belum dibaca`, '<button class="btn" id="all">Tandai semua dibaca</button>')}
          <div class="alert info">Jadwal pengingat: H-7 mendekati jatuh tempo · H-3 pengingat pembayaran · Hari H · H+1 menunggak · H+7 tunggakan lanjutan · H-30 kontrak berakhir · penagihan bulanan sesuai jadwal · pembayaran diterima. Pengiriman WhatsApp & email dilakukan dengan satu klik (membuka aplikasi WhatsApp/email dengan pesan siap kirim). Pengiriman WhatsApp otomatis memerlukan integrasi layanan resmi WhatsApp Business API dan server.</div>
          <div class="tabs">${['', ...cats].map(c => `<button data-c="${c}" class="${c === cat ? 'active' : ''}">${c || 'Semua'} (${all.filter(n => !c || n.cat === c).length})</button>`).join('')}</div>
          <div class="card">${list.map(n => `<div class="notif ${DB.s.notifReads[n.key] ? '' : 'unread'}"><span class="dot" style="background:${col[n.level]}"></span>
            <div style="flex:1;min-width:0"><div><b>${e(n.title)}</b> <span class="badge b-draf">${e(n.stage)}</span> <span class="small muted">${U.d(n.date)}</span></div><div class="small">${e(n.msg)}</div></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:flex-end"><a class="btn sm" href="${n.link}" data-read="${e(n.key)}">Buka</a>
              ${n.wa ? `<a class="btn sm" target="_blank" rel="noopener" data-read="${e(n.key)}" href="https://wa.me/${U.waNumber(n.wa)}?text=${encodeURIComponent(n.text)}">WhatsApp</a>` : ''}
              ${n.email ? (serverMail ? `<button class="btn sm" data-send="${e(n.key)}" data-cust="${e(n.cust)}" data-tid="${e(n.tid)}">${sentKeys.has(n.key) ? 'Email ✓' : 'Kirim email'}</button>` : `<a class="btn sm" data-read="${e(n.key)}" href="mailto:${e(n.email)}?subject=${encodeURIComponent(n.subject)}&body=${encodeURIComponent(n.text)}">Email</a>`) : ''}
              ${DB.s.notifReads[n.key] ? '' : `<button class="btn sm ghost" data-mark="${e(n.key)}" title="Tandai dibaca">✓</button>`}</div></div>`).join('') || '<div class="empty">Tidak ada notifikasi 🎉</div>'}</div>`;
        U.$('#all').onclick = () => { DB.tx(st => all.forEach(n => st.notifReads[n.key] = true)); App.render(); };
        U.$$('[data-c]', el).forEach(b => b.onclick = () => { cat = b.dataset.c; draw(); });
        U.$$('[data-mark]', el).forEach(b => b.onclick = () => { DB.tx(st => { st.notifReads[b.dataset.mark] = true; }); App.render(); });
        U.$$('[data-read]', el).forEach(a => a.addEventListener('click', () => { DB.tx(st => { st.notifReads[a.dataset.read] = true; }); }));
        U.$$('[data-send]', el).forEach(b => b.onclick = async () => {
          if (sentKeys.has(b.dataset.send) && !(await U.confirm('Pengingat tahap ini sudah pernah dikirim ke pelanggan. Kirim lagi?'))) return;
          b.disabled = true; b.textContent = 'Mengirim…';
          try { DB.tx(st => { st.notifReads[b.dataset.send] = true; }); await Cloud.emailSend(b.dataset.cust, [b.dataset.tid], 'pengingat'); U.toast('Email pengingat dikirim ke pelanggan', 'ok'); draw(); }
          catch (err) { U.toast(err.message, 'err'); b.disabled = false; b.textContent = 'Kirim email'; }
        });
      };
      draw();
    },
  };

  // ================= MANAJEMEN PENGGUNA =================
  function userForm(u = {}, onSaved, mfaSet) {
    const roles = Object.entries(DB.s.roles).map(([k, r]) => ({ k, n: r.name }));
    const cloud = DB.mode === 'cloud';
    const has2fa = cloud ? !!(mfaSet && mfaSet.has(u.id)) : !!u.totpSecret;
    U.modal({
      title: u.id ? `Ubah pengguna — ${u.username}` : 'Tambah pengguna', size: 'sm',
      body: `<form class="form-grid" style="grid-template-columns:1fr">
        <div class="field"><label>Nama lengkap</label><input class="input" name="name" value="${e(u.name)}"></div>
        <div class="field"><label>Nama pengguna</label><input class="input" name="username" value="${e(u.username)}" ${u.id ? 'readonly' : ''} autocomplete="off"></div>
        ${cloud ? `<div class="field"><label>Email</label><input class="input" type="email" name="email" value="${e(u.email || '')}" ${u.id ? 'readonly' : ''} autocomplete="off"></div>` : ''}
        <div class="field"><label>Peran / hak akses</label><select class="input" name="role">${U.opt(roles, u.role || 'operator', 'k', 'n')}</select></div>
        ${DB.s.branches.length ? `<div class="field"><label>Cabang tugas</label><select class="input" name="branchId"><option value="">Semua cabang / kantor pusat</option>${DB.s.branches.map(b => `<option value="${b.id}" ${u.branchId === b.id ? 'selected' : ''}>${e(b.name)}</option>`).join('')}</select><span class="hint">Dokumen baru pengguna ini otomatis tercatat di cabang tersebut.</span></div>` : ''}
        <div class="field"><label>${u.id ? 'Kata sandi baru (kosongkan jika tidak diubah)' : 'Kata sandi'}</label><input class="input" type="password" name="pw" autocomplete="new-password"><span class="hint">Minimal 8 karakter, kombinasi huruf dan angka</span></div>
        <label class="check"><input type="checkbox" name="active" ${u.active !== false ? 'checked' : ''}> Akun aktif</label>
        ${has2fa ? '<label class="check"><input type="checkbox" name="off2fa"> Matikan verifikasi dua langkah (jika HP pengguna hilang)</label>' : ''}</form>`,
      buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: async (m) => {
        Auth.need('user.manage');
        const d = U.formData(U.$('form', m));
        if (!d.name) throw new Error('Nama wajib diisi');
        if (!u.id) {
          if (!/^[a-z0-9._-]{3,30}$/i.test(d.username)) throw new Error('Nama pengguna 3–30 karakter (huruf, angka, titik, garis bawah)');
          if (DB.s.users.some(x => x.username.toLowerCase() === d.username.toLowerCase())) throw new Error('Nama pengguna sudah dipakai');
          if (!d.pw || d.pw.length < 8 || !/[A-Za-z]/.test(d.pw) || !/\d/.test(d.pw)) throw new Error('Kata sandi minimal 8 karakter dengan huruf dan angka');
          if (cloud) {
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '')) throw new Error('Email wajib diisi dengan benar');
            const email = d.email.toLowerCase();
            DB.tx(st => { st.invites = (st.invites || []).filter(x => x.id !== email); st.invites.push({ id: email, email, username: d.username.toLowerCase(), name: d.name, role: d.role, at: U.nowISO() }); DB.log('Undang', 'Pengguna', d.username, `Peran ${DB.s.roles[d.role].name}`); });
            await Cloud.flush();
            await Cloud.signUp(email, d.pw, { username: d.username.toLowerCase(), name: d.name }, true);
            await new Promise(r => setTimeout(r, 600)); await Cloud.reload();
            U.toast('Pengguna dibuat. Bagikan nama pengguna & kata sandi sementara kepadanya.', 'ok'); onSaved(); return;
          }
          const h = await Auth.hash(d.pw);
          DB.tx(st => { st.users.push({ id: U.uid(), username: d.username.toLowerCase(), name: d.name, role: d.role, active: d.active, branchId: d.branchId || '', passHash: h, createdAt: U.nowISO() }); DB.log('Tambah', 'Pengguna', d.username, `Peran ${DB.s.roles[d.role].name}`); });
        } else {
          if (u.id === Auth.user().id && (!d.active || (d.role !== 'admin' && u.role === 'admin' && DB.s.users.filter(x => x.role === 'admin' && x.active).length <= 1))) throw new Error('Tidak dapat menonaktifkan/menurunkan administrator terakhir atau akun sendiri');
          if (d.pw) await Auth.changePassword(u.id, d.pw);
          if (d.off2fa) { if (cloud) await Cloud.resetMfa(u.id); else Auth.disable2FA(u.id); }
          DB.tx(() => { const before = { ...u }; Object.assign(u, { name: d.name, role: d.role, active: d.active, branchId: d.branchId || '' }); DB.log('Ubah', 'Pengguna', u.username, '', DB.diff(before, u, ['name', 'role', 'active', 'branchId'])); });
        }
        U.toast('Pengguna tersimpan', 'ok'); onSaved();
      } }],
    });
  }
  Pages.pengguna = {
    title: 'Manajemen Pengguna', perm: 'user.manage',
    render(el) {
      const roles = DB.s.roles;
      const cloud = DB.mode === 'cloud';
      let mfaSet = new Set();
      el.innerHTML = `${UI.head('Manajemen Pengguna', cloud ? 'Akun pengguna server online dan hak akses' : 'Pengaturan akun dan hak akses', (cloud ? '' : '<button class="btn" id="rcode">🔑 Kode pemulihan admin</button>') + '<button class="btn" id="addrole">+ Peran baru</button><button class="btn primary" id="add">+ Tambah pengguna</button>')}
        ${cloud ? `${(DB.s.invites || []).length ? `<div class="alert info">Undangan menunggu: ${DB.s.invites.map(x => e(x.email)).join(', ')}</div>` : ''}<p class="hint" style="margin-top:-6px">Akun yang mendaftar sendiri tanpa undangan tampil nonaktif tanpa peran sampai Anda mengaktifkannya.</p>` : !DB.s.settings.recoveryHash ? '<div class="alert warn">Database ini belum memiliki kode pemulihan administrator. Klik <b>🔑 Kode pemulihan admin</b> untuk membuatnya.</div>' : `<p class="hint" style="margin-top:-6px">Kode pemulihan terakhir dibuat ${U.fmtDT(DB.s.settings.recoveryAt)}.</p>`}
        <div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Nama pengguna</th><th>Peran</th><th>Terakhir masuk</th><th>Status</th><th></th></tr></thead><tbody>
        ${DB.s.users.map(u => `<tr><td><div style="display:flex;gap:10px;align-items:center"><div class="avatar">${U.initials(u.name)}</div><b>${e(u.name)}</b></div></td><td>${e(u.username)}</td><td>${UI.pill((roles[u.role] || {}).name || u.role, 'b-gold')}</td><td>${u.lastLogin ? U.fmtDT(u.lastLogin) : '-'}</td><td>${u.active ? UI.pill('Aktif', 'b-lunas') : UI.pill('Nonaktif', 'b-batal')} <span data-2fa="${u.id}">${u.totpSecret ? UI.pill('2FA', 'b-sebagian') : ''}</span>${cloud && !u.role ? UI.pill('Belum diberi peran', 'b-lewat') : ''}</td><td class="act"><button class="btn sm" data-edit="${u.id}">Ubah</button></td></tr>`).join('')}</tbody></table></div></div>
        <div class="card" style="margin-top:16px"><div class="card-h"><h3>Matriks hak akses</h3><span class="hint" style="margin-left:8px">Centang untuk memberi izin. Perubahan langsung berlaku.</span><div class="actions"><button class="btn sm" id="resetroles">Kembalikan bawaan</button></div></div>
        <div class="table-wrap"><table class="tbl perm"><thead><tr><th>Hak akses</th>${Object.entries(roles).map(([k, r]) => `<th>${e(r.name)}</th>`).join('')}</tr></thead><tbody>
        ${DB.PERMS.map(([p, l]) => `<tr><td>${e(l)}</td>${Object.keys(roles).map(k => `<td><input type="checkbox" data-role="${k}" data-perm="${p}" ${roles[k].perms[p] ? 'checked' : ''} ${k === 'admin' && ['user.manage', 'settings.manage'].includes(p) ? 'disabled title="Dikunci agar administrator tidak terkunci"' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
      el.onclick = (ev) => { const b = ev.target.closest('[data-edit]'); if (b) userForm(DB.get('users', b.dataset.edit), () => App.render(), mfaSet); };
      if (cloud) Cloud.mfaUsers().then(list => { mfaSet = new Set(list || []); mfaSet.forEach(id => { const s = U.$(`[data-2fa="${id}"]`, el); if (s) s.innerHTML = UI.pill('2FA', 'b-sebagian'); }); }).catch(() => {});
      U.$$('[data-perm]', el).forEach(cb => cb.onchange = () => { DB.tx(st => { st.roles[cb.dataset.role].perms[cb.dataset.perm] = cb.checked; DB.log('Ubah hak akses', 'Peran', st.roles[cb.dataset.role].name, `${cb.dataset.perm}: ${cb.checked ? 'diizinkan' : 'dicabut'}`); }); U.toast('Hak akses diperbarui', 'ok'); });
      U.$('#add').onclick = () => userForm({}, () => App.render());
      const rc = U.$('#rcode'); if (rc) rc.onclick = async () => { if (!(await U.confirm('Buat kode pemulihan baru? Kode lama otomatis tidak berlaku lagi.'))) return; const c = await Auth.newRecoveryCode(); UI.showRecovery(c, 'Kode pemulihan baru (kode lama sudah tidak berlaku):'); };
      U.$('#addrole').onclick = async () => { const n = await U.prompt('Nama peran baru (mis. Penagih Lapangan)', 'Peran baru'); if (!n) return; const k = n.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 20); if (DB.s.roles[k]) return U.toast('Peran sudah ada', 'err'); DB.tx(st => { st.roles[k] = { name: n, perms: Object.fromEntries(DB.PERMS.map(p => [p[0], p[0] === 'dashboard.view'])) }; DB.log('Tambah', 'Peran', n, ''); }); App.render(); };
      U.$('#resetroles').onclick = async () => { if (await U.confirm('Kembalikan matriks hak akses ke pengaturan bawaan?')) { DB.tx(st => { const def = DB.defaultRoles(); Object.keys(def).forEach(k => st.roles[k] = def[k]); DB.log('Reset', 'Hak akses', '', 'Dikembalikan ke bawaan'); }); App.render(); } };
    },
  };

  // ================= RIWAYAT AKTIVITAS =================
  Pages.riwayat = {
    title: 'Riwayat Aktivitas', perm: 'audit.view',
    render(el) {
      el.innerHTML = UI.head('Riwayat Aktivitas', 'Jejak audit seluruh aktivitas pengguna dan perubahan transaksi (tidak dapat diubah dari aplikasi)', '<button class="btn primary" id="chk">🛡️ Periksa keutuhan riwayat & data</button>') + '<div id="chkres"></div><div id="dt"></div>';
      const f = { u: '', en: '', from: '', to: '' };
      const ents = [...new Set(DB.s.auditLogs.map(l => l.entity))].sort();
      const dt = UI.dataTable(U.$('#dt'), {
        toolbar: `<select class="input" id="fu"><option value="">Semua pengguna</option>${U.opt([...new Set(DB.s.auditLogs.map(l => l.user))])}</select><select class="input" id="fe"><option value="">Semua modul</option>${U.opt(ents)}</select><input type="date" class="input" id="ff"><input type="date" class="input" id="ft">`,
        rows: () => DB.s.auditLogs.filter(l => (!f.u || l.user === f.u) && (!f.en || l.entity === f.en) && (!f.from || l.at.slice(0, 10) >= f.from) && (!f.to || l.at.slice(0, 10) <= f.to)),
        search: l => `${l.action} ${l.entity} ${l.ref} ${l.detail} ${l.userName}`, pageSize: 30,
        columns: [
          { label: 'Waktu', render: l => `<span style="white-space:nowrap">${U.fmtDT(l.at)}</span>`, sortVal: l => l.at },
          { label: 'Pengguna', render: l => `<b>${e(l.userName)}</b><div class="small muted">${e(l.user)}</div>` },
          { label: 'Aktivitas', render: l => UI.pill(l.action, ['Batalkan', 'Koreksi', 'Hapus', 'Gagal masuk'].includes(l.action) ? 'b-lewat' : ['Tambah', 'Terbitkan'].includes(l.action) ? 'b-lunas' : 'b-draf') },
          { label: 'Modul', render: l => e(l.entity) },
          { label: 'Referensi', render: l => `<b>${e(l.ref)}</b>` },
          { label: 'Keterangan', render: l => `${e(l.detail)}${l.changes && l.changes.length ? `<div class="small muted">${l.changes.map(c => `${e(c.field)}: <s>${e(typeof c.from === 'object' ? JSON.stringify(c.from) : c.from)}</s> → ${e(typeof c.to === 'object' ? JSON.stringify(c.to) : c.to)}`).join('<br>')}</div>` : ''}` },
        ],
      });
      [['fu', 'u'], ['fe', 'en'], ['ff', 'from'], ['ft', 'to']].forEach(([i, k]) => { U.$('#' + i).onchange = (ev) => { f[k] = ev.target.value; dt.redraw(); }; });
      U.$('#chk').onclick = () => {
        const a = DB.verifyAudit(), d = DB.integrityCheck();
        const okAll = !a.bad.length && !d.length;
        U.$('#chkres').innerHTML = `<div class="alert ${okAll ? 'info' : 'danger'}"><b>${okAll ? '✅ Riwayat dan data utuh.' : '⚠️ Ditemukan masalah keutuhan.'}</b> ${a.checked} catatan riwayat diperiksa dengan rantai hash SHA-256${a.legacy ? ` (${a.legacy} catatan lama tanpa hash)` : ''}.
          ${a.bad.length ? `<br><br><b>Riwayat diubah di luar aplikasi:</b><br>${a.bad.slice(0, 15).map(x => `${U.fmtDT(x.l.at)} · ${e(x.l.userName)} · ${e(x.l.action)} ${e(x.l.ref)} — ${x.why}`).join('<br>')}` : ''}
          ${d.length ? `<br><br><b>Masalah data transaksi:</b><br>${d.slice(0, 20).map(e).join('<br>')}` : ''}</div>`;
        DB.tx(() => DB.log('Periksa keutuhan', 'Keamanan', '', okAll ? 'Utuh' : `${a.bad.length} masalah riwayat, ${d.length} masalah data`));
      };
    },
  };

  // ================= PENGATURAN =================
  Pages.pengaturan = {
    title: 'Pengaturan', perm: 'settings.manage',
    render(el, _, q) {
      const S = DB.s.settings, co = S.company;
      const tab = q.tab || 'perusahaan';
      const T = [['perusahaan', 'Identitas perusahaan'], ['bank', 'Rekening bank'], ['pajak', 'Pajak'], ['nomor', 'Format nomor dokumen'], ['sistem', 'Tampilan & sistem'], ['persetujuan', 'Persetujuan direktur'], ['email', 'Email otomatis'], ['entitas', 'Perusahaan & cabang'], ['persediaan', 'Persediaan'], ['kategori', 'Kategori usaha']];
      el.innerHTML = UI.head('Pengaturan', 'Identitas dan konfigurasi perusahaan') + `<div class="tabs">${T.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div><div id="tab"></div>`;
      U.$$('.tabs button', el).forEach(b => b.onclick = () => App.go('#/pengaturan?tab=' + b.dataset.t));
      const box = U.$('#tab');
      const imgField = (k, l) => `<div class="field"><label>${l}</label><div style="display:flex;gap:10px;align-items:center"><div style="width:84px;height:60px;border:1px dashed var(--border);border-radius:8px;display:grid;place-items:center;overflow:hidden;background:#fff">${co[k] ? `<img src="${co[k]}" style="max-width:100%;max-height:100%">` : '<span class="small muted">Belum ada</span>'}</div>
        <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" data-img="${k}" class="input" style="flex:1">${co[k] ? `<button class="btn sm" type="button" data-clean="${k}" title="Hapus latar putih gambar ini">Latar transparan</button><button class="btn sm danger" type="button" data-rmimg="${k}">Hapus</button>` : ''}</div></div>`;
      if (tab === 'perusahaan') {
        box.innerHTML = `<div class="card"><div class="card-b"><form class="form-grid" id="cf">
          ${[['name', 'Nama perusahaan'], ['code', 'Kode singkat (dipakai di nomor dokumen)'], ['tagline', 'Slogan / bidang usaha'], ['npwp', 'NPWP perusahaan'], ['nib', 'NIB'], ['phone', 'Nomor telepon'], ['whatsapp', 'Nomor WhatsApp'], ['email', 'Email perusahaan'], ['website', 'Situs web'], ['city', 'Kota (untuk tanda tangan dokumen)'], ['director', 'Nama direktur'], ['directorTitle', 'Jabatan penandatangan']]
            .map(([k, l]) => `<div class="field"><label>${l}</label><input class="input" name="${k}" value="${e(co[k] || (k === 'city' ? 'Balikpapan' : ''))}"></div>`).join('')}
          <div class="field full"><label>Alamat perusahaan</label><textarea class="input" name="address">${e(co.address)}</textarea></div>
          <div class="field full"><label>Catatan standar pada faktur</label><textarea class="input" id="invnote">${e(S.invoiceNote || '')}</textarea></div></form>
          <div class="grid g3" style="margin-top:14px">${imgField('logo', 'Logo perusahaan')}${imgField('signature', 'Tanda tangan direktur')}${imgField('stamp', 'Stempel perusahaan')}</div>
          <p class="hint">Latar putih pada logo, tanda tangan dan stempel dihapus otomatis saat diunggah. Maksimal 300 KB per gambar. Tombol <b>Hapus</b> pada logo mengembalikan logo bawaan.</p>
          <div style="text-align:right;margin-top:12px"><button class="btn primary" id="save">Simpan identitas</button></div></div></div>`;
        U.$$('[data-img]', box).forEach(inp => inp.onchange = async () => { try { const f = await U.fileToDataURL(inp.files[0], 300, { inline: true }); const clean = /svg/.test(f.type || '') ? f.data : await U.clearWhite(f.data, inp.dataset.img === 'logo' ? 'flood' : 'all'); DB.tx(() => { co[inp.dataset.img] = clean; DB.log('Ubah', 'Pengaturan', inp.dataset.img, 'Gambar diperbarui'); }); App.render(); } catch (err) { U.toast(err.message, 'err'); } });
        U.$$('[data-clean]', box).forEach(b => b.onclick = async () => { const k = b.dataset.clean; const v = await U.clearWhite(co[k], k === 'logo' ? 'flood' : 'all'); DB.tx(() => { co[k] = v; DB.log('Ubah', 'Pengaturan', k, 'Latar putih dihapus'); }); U.toast('Latar putih dihapus', 'ok'); App.render(); });
        U.$$('[data-rmimg]', box).forEach(b => b.onclick = () => { DB.tx(() => { co[b.dataset.rmimg] = null; DB.log('Hapus', 'Pengaturan', b.dataset.rmimg, ''); }); App.render(); });
        U.$('#save').onclick = () => { const d = U.formData(U.$('#cf')); if (!d.name) return U.toast('Nama perusahaan wajib diisi', 'err'); d.code = (d.code || 'METHA').toUpperCase().replace(/[^A-Z0-9-]/g, ''); DB.tx(() => { const before = { ...co }; Object.assign(co, d); S.invoiceNote = U.$('#invnote').value; DB.log('Ubah', 'Pengaturan', 'Identitas perusahaan', '', DB.diff(before, co, Object.keys(d))); }); U.toast('Identitas tersimpan', 'ok'); App.render(); };
      }
      if (tab === 'bank') {
        const draw = () => {
          box.innerHTML = `<div class="card"><div class="card-h"><h3>Rekening perusahaan</h3><div class="actions"><button class="btn sm primary" id="addb">+ Tambah rekening</button></div></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Bank</th><th>No. rekening</th><th>Atas nama</th><th>Cabang</th><th>Tampil di faktur</th><th></th></tr></thead><tbody>
            ${DB.s.bankAccounts.map(b => `<tr><td><b>${e(b.bank)}</b>${b.primary ? ' ' + UI.pill('Utama') : ''}${b.cash ? ' ' + UI.pill('Kas', 'b-draf') : ''}</td><td>${e(b.number)}</td><td>${e(b.holder)}</td><td>${e(b.branch || '')}</td><td>${b.active && !b.cash ? '✓' : '-'}</td><td class="act"><button class="btn sm" data-eb="${b.id}">Ubah</button></td></tr>`).join('')}</tbody></table></div></div>`;
          const form = (b = {}) => U.modal({ title: b.id ? 'Ubah rekening' : 'Tambah rekening', size: 'sm', body: `<form class="form-grid" style="grid-template-columns:1fr">${[['bank', 'Nama bank'], ['number', 'Nomor rekening'], ['holder', 'Atas nama'], ['branch', 'Cabang']].map(([k, l]) => `<div class="field"><label>${l}</label><input class="input" name="${k}" value="${e(b[k] || (k === 'holder' ? co.name : ''))}"></div>`).join('')}
            ${DB.s.companies.length ? `<div class="field"><label>Milik perusahaan</label><select class="input" name="companyId">${Ops.companies().map(c => `<option value="${c.main ? '' : c.id}" ${(b.companyId || '') === (c.main ? '' : c.id) ? 'selected' : ''}>${e(c.name)}</option>`).join('')}</select></div>` : ''}
            <label class="check"><input type="checkbox" name="active" ${b.active !== false ? 'checked' : ''}> Aktif</label><label class="check"><input type="checkbox" name="primary" ${b.primary ? 'checked' : ''}> Rekening utama</label><label class="check"><input type="checkbox" name="cash" ${b.cash ? 'checked' : ''}> Kas tunai (tidak tampil di faktur)</label></form>`,
            buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { const d = U.formData(U.$('form', m)); if (!d.bank) throw new Error('Nama bank wajib diisi'); DB.tx(st => { if (d.primary) st.bankAccounts.forEach(x => x.primary = false); if (b.id) Object.assign(b, d); else st.bankAccounts.push({ id: U.uid(), ...d }); DB.log(b.id ? 'Ubah' : 'Tambah', 'Rekening bank', d.bank + ' ' + d.number, ''); }); draw(); } }] });
          U.$('#addb').onclick = () => form();
          U.$$('[data-eb]', box).forEach(x => x.onclick = () => form(DB.get('bankAccounts', x.dataset.eb)));
        };
        draw();
      }
      if (tab === 'pajak') {
        box.innerHTML = `<div class="card"><div class="card-b"><p class="muted" style="margin-top:0">Atur jenis pajak sesuai status dan ketentuan perusahaan (mis. PKP: PPN 11%/12%; non-PKP: tanpa pajak). Faktur penagihan komersial dibedakan dari Faktur Pajak resmi (e-Faktur).</p>
          <table class="tbl"><thead><tr><th>Nama pajak</th><th class="num">Tarif (%)</th><th>Bawaan</th></tr></thead><tbody id="tx">${S.taxes.map(t => `<tr><td><input class="input" data-tn="${t.id}" value="${e(t.name)}"></td><td><input class="input num" type="number" step="0.01" min="0" max="100" data-tr="${t.id}" value="${t.rate}" style="width:110px;margin-left:auto"></td><td><input type="radio" name="deftax" value="${t.id}" ${S.defaultTaxId === t.id ? 'checked' : ''}></td></tr>`).join('')}</tbody></table>
          <div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn" id="addt">+ Tambah pajak</button><button class="btn primary" id="savet">Simpan</button></div><p class="hint">Mengubah tarif tidak memengaruhi faktur yang sudah dibuat.</p></div></div>`;
        U.$('#addt').onclick = () => { DB.tx(st => st.settings.taxes.push({ id: 'tx' + Date.now(), name: 'Pajak baru', rate: 0 })); App.render(); };
        U.$('#savet').onclick = () => { DB.tx(() => { S.taxes.forEach(t => { t.name = U.$(`[data-tn="${t.id}"]`).value.trim() || t.name; t.rate = Math.max(0, Math.min(100, U.num(U.$(`[data-tr="${t.id}"]`).value))); }); S.defaultTaxId = (U.$('[name=deftax]:checked') || {}).value || S.defaultTaxId; DB.log('Ubah', 'Pengaturan', 'Pajak', S.taxes.map(t => `${t.name} ${t.rate}%`).join(', ')); }); U.toast('Pengaturan pajak tersimpan', 'ok'); };
      }
      if (tab === 'nomor') {
        box.innerHTML = `<div class="card"><div class="card-b"><p class="muted" style="margin-top:0">Variabel: <code>{KODE}</code> kode perusahaan, <code>{CAB}</code> kode cabang, <code>{YYYY}</code> tahun, <code>{YY}</code> tahun 2 digit, <code>{MM}</code> bulan, <code>{N5}</code> nomor urut 5 digit (N3–N7). Nomor yang sudah terbit tidak akan dipakai ulang walaupun dokumennya dibatalkan.</p>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Dokumen</th><th>Format</th><th>Pengulangan nomor urut</th><th>Contoh berikutnya</th></tr></thead><tbody>
          ${Object.entries(DB.DOC_TYPES).map(([k, l]) => `<tr><td><b>${l}</b></td><td><input class="input" data-fmt="${k}" value="${e(S.numbering[k].fmt)}"></td><td><select class="input" data-rst="${k}">${U.opt([{ v: 'bulanan', l: 'Setiap bulan' }, { v: 'tahunan', l: 'Setiap tahun' }, { v: 'tidak', l: 'Tidak pernah' }], S.numbering[k].reset, 'v', 'l')}</select></td><td><code data-pv="${k}">${e(DB.previewNo(k, U.today()))}</code></td></tr>`).join('')}</tbody></table></div>
          <div style="text-align:right;margin-top:12px"><button class="btn primary" id="saven">Simpan format</button></div></div></div>`;
        U.$('#saven').onclick = () => {
          try {
            DB.tx(() => { Object.keys(DB.DOC_TYPES).forEach(k => { const f = U.$(`[data-fmt="${k}"]`).value.trim(); if (!/\{N\d?\}/.test(f)) throw new Error(`Format ${DB.DOC_TYPES[k]} wajib memuat nomor urut {N5}`); S.numbering[k] = { fmt: f, reset: U.$(`[data-rst="${k}"]`).value }; }); DB.log('Ubah', 'Pengaturan', 'Format nomor dokumen', ''); });
            U.toast('Format nomor tersimpan', 'ok'); App.render();
          } catch (err) { U.toast(err.message, 'err'); }
        };
      }
      if (tab === 'sistem') {
        box.innerHTML = `<div class="card"><div class="card-b"><form class="form-grid" id="sf">
          <div class="field"><label>Warna utama dokumen</label><input class="input" type="color" name="primary" value="${e(S.docColor.primary)}"></div>
          <div class="field"><label>Warna aksen dokumen</label><input class="input" type="color" name="accent" value="${e(S.docColor.accent)}"></div>
          <div class="field"><label>Tema aplikasi bawaan</label><select class="input" name="theme">${U.opt([{ v: 'light', l: 'Terang' }, { v: 'dark', l: 'Gelap' }], S.theme, 'v', 'l')}</select></div>
          <div class="field"><label>Keluar otomatis saat tidak aktif (menit, 0 = nonaktif)</label><input class="input" type="number" min="0" max="240" name="idleMinutes" value="${S.idleMinutes}"></div>
          <div class="field"><label>Batas percobaan masuk sebelum akun dikunci 5 menit</label><input class="input" type="number" min="3" max="20" name="maxLoginAttempts" value="${S.maxLoginAttempts}"></div>
          <div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="autoBackup" ${S.autoBackup ? 'checked' : ''}> Cadangan otomatis harian (5 terakhir)</label></div>
          ${[['Format tanggal', 'DD/MM/YYYY'], ['Mata uang', 'Rupiah (Rp)'], ['Bahasa', 'Indonesia'], ['Zona waktu', 'WITA (Asia/Makassar, UTC+8)']].map(([l, v]) => `<div class="field"><label>${l}</label><input class="input" value="${v}" readonly></div>`).join('')}
          </form><div style="text-align:right;margin-top:12px"><button class="btn" id="resetc">Warna bawaan</button> <button class="btn primary" id="saves">Simpan</button></div></div></div>`;
        U.$('#resetc').onclick = () => { U.$('[name=primary]').value = '#0f2a4a'; U.$('[name=accent]').value = '#c9a227'; };
        U.$('#saves').onclick = () => { const d = U.formData(U.$('#sf')); DB.tx(() => { S.docColor = { primary: d.primary, accent: d.accent }; S.theme = d.theme; S.idleMinutes = Math.max(0, d.idleMinutes); S.maxLoginAttempts = Math.max(3, d.maxLoginAttempts); S.autoBackup = d.autoBackup; DB.log('Ubah', 'Pengaturan', 'Sistem', ''); }); localStorage.removeItem('metha_theme'); U.toast('Tersimpan', 'ok'); App.render(); };
      }
      if (tab === 'persetujuan') {
        const A = S.approval;
        const holders = Object.entries(DB.s.roles).filter(([, r]) => r.perms.approve).map(([, r]) => r.name);
        box.innerHTML = `<div class="card"><div class="card-b"><form class="form-grid" id="apf">
          <div class="field full"><label class="check"><input type="checkbox" name="enabled" ${A.enabled ? 'checked' : ''}> <b>Aktifkan persetujuan direktur</b></label>
            <span class="hint">Bila aktif, faktur di atas batas berikut tidak bisa langsung diterbitkan oleh staf: draf diajukan dulu, lalu direktur menyetujui (faktur otomatis terbit) atau menolak.</span></div>
          <div class="field"><label>Faktur senilai mulai (Rp) perlu persetujuan</label><input class="input" name="invoiceLimit" data-money value="${U.fmtN(A.invoiceLimit || 0)}"><span class="hint">Isi 0 bila tidak dibatasi nilai.</span></div>
          <div class="field"><label>Diskon lebih dari (%) perlu persetujuan</label><input class="input" name="discountPct" type="number" min="0" max="100" step="0.5" value="${A.discountPct === '' || A.discountPct === null ? '' : U.num(A.discountPct)}"><span class="hint">Kosongkan bila diskon tidak dibatasi. Isi 0 agar setiap diskon perlu persetujuan.</span></div>
          <div class="field full"><label class="check"><input type="checkbox" name="cancel" ${A.cancel ? 'checked' : ''}> Pembatalan faktur dan pembayaran juga perlu persetujuan</label>
            <span class="hint">Staf keuangan dapat <i>mengajukan</i> pembatalan; pembatalan baru terjadi setelah disetujui.</span></div></form>
          <div class="alert info" style="margin-top:12px">Pemegang hak persetujuan saat ini: <b>${e(holders.join(', ') || '—')}</b>. Atur di Manajemen Pengguna → Hak akses peran (“${e(DB.PERMS.find(p => p[0] === 'approve')[1])}”). Pemegang hak ini tidak perlu mengajukan persetujuan.</div>
          <div style="text-align:right;margin-top:12px"><button class="btn primary" id="saveap">Simpan</button></div></div></div>`;
        U.bindMoney(box);
        U.$('#saveap').onclick = () => {
          const f = U.$('#apf'), d = U.formData(f), pct = U.$('[name=discountPct]', f).value.trim();
          DB.tx(() => { S.approval = { enabled: !!d.enabled, invoiceLimit: Math.max(0, U.toInt(d.invoiceLimit)), discountPct: pct === '' ? '' : Math.min(100, Math.max(0, U.num(pct))), cancel: !!d.cancel };
            DB.log('Ubah', 'Pengaturan', 'Persetujuan direktur', S.approval.enabled ? `Aktif · faktur ≥ ${U.rp(S.approval.invoiceLimit)} · diskon > ${S.approval.discountPct === '' ? '-' : S.approval.discountPct + '%'}${S.approval.cancel ? ' · pembatalan' : ''}` : 'Nonaktif'); });
          U.toast('Pengaturan persetujuan tersimpan', 'ok'); App.render();
        };
      }
      if (tab === 'email') {
        const M = S.email;
        const STAGES = [['H-7', '7 hari sebelum jatuh tempo'], ['H-3', '3 hari sebelum'], ['H', 'Pada hari jatuh tempo'], ['H+1', '1 hari terlambat'], ['H+7', '7 hari terlambat'], ['H+14', '14 hari terlambat'], ['H+30', '30 hari terlambat']];
        const logs = (DB.s.emailLog || []).slice(0, 40);
        const stBadge = (x) => x.status === 'terkirim' ? UI.pill('Terkirim', 'b-lunas') : x.status === 'gagal' ? UI.pill('Gagal', 'b-lewat') : UI.pill('Dalam antrean', 'b-belum');
        if (DB.mode !== 'cloud') {
          box.innerHTML = `<div class="card"><div class="card-b"><div class="alert warn" style="margin:0"><b>Email otomatis hanya tersedia di mode online (Supabase).</b> Di mode ini, tombol <i>Email</i> pada menu Notifikasi membuka aplikasi email di komputer Anda dengan pesan pengingat yang sudah terisi.</div></div></div>`;
        } else {
          box.innerHTML = `<div class="grid g2" style="align-items:start">
            <div class="card"><div class="card-h"><h3>Pengirim & jadwal</h3></div><div class="card-b"><form class="form-grid" style="grid-template-columns:1fr" id="emf">
              <label class="check"><input type="checkbox" name="enabled" ${M.enabled ? 'checked' : ''}> <b>Aktifkan email ke pelanggan</b></label>
              <div class="field"><label>Nama pengirim</label><input class="input" name="senderName" value="${e(M.senderName || co.name)}"></div>
              <div class="field"><label>Email pengirim (harus sudah diverifikasi di Brevo)</label><input class="input" type="email" name="senderEmail" value="${e(M.senderEmail)}" placeholder="mis. penagihan.metha@gmail.com"></div>
              <div class="field"><label>Balasan pelanggan dikirim ke (opsional)</label><input class="input" type="email" name="replyTo" value="${e(M.replyTo)}"></div>
              <label class="check"><input type="checkbox" name="bcc" ${M.bcc ? 'checked' : ''}> Kirim salinan (BCC) ke email perusahaan ${co.email ? `(${e(co.email)})` : ''}</label>
              <label class="check"><input type="checkbox" name="auto" ${M.auto ? 'checked' : ''}> <b>Kirim pengingat otomatis setiap hari pukul 08.00 WITA</b></label>
              <div class="field"><label>Tahap pengingat otomatis</label><div class="chips">${STAGES.map(([k, l]) => `<label class="check"><input type="checkbox" data-stage="${k}" ${M.stages.includes(k) ? 'checked' : ''}> <b>${k}</b> <span class="muted small">${l}</span></label>`).join('')}</div>
                <span class="hint">Satu pelanggan menerima satu email berisi semua tagihannya yang masuk tahap tersebut. Setiap tahap hanya dikirim sekali per tagihan. Pelanggan tanpa alamat email atau yang ditandai “jangan kirim email” dilewati.</span></div></form>
              <div style="text-align:right;margin-top:12px"><button class="btn primary" id="saveem">Simpan</button></div></div></div>
            <div style="display:flex;flex-direction:column;gap:16px">
              <div class="card"><div class="card-h"><h3>Status server email</h3></div><div class="card-b" id="ems"><p class="muted">Memeriksa…</p></div></div>
              <div class="card"><div class="card-h"><h3>Kunci API Brevo</h3></div><div class="card-b">
                <p class="muted" style="margin-top:0">Kunci disimpan terenkripsi di server (Supabase Vault) dan tidak pernah ditampilkan lagi.</p>
                <div style="display:flex;gap:8px"><input class="input" type="password" id="bkey" placeholder="xkeysib-…" autocomplete="off"><button class="btn" id="savekey">Simpan kunci</button></div></div></div>
              <div class="card"><div class="card-h"><h3>Uji kirim</h3></div><div class="card-b"><div style="display:flex;gap:8px"><input class="input" type="email" id="tto" value="${e(co.email || '')}" placeholder="email tujuan uji"><button class="btn" id="test">Kirim email uji</button></div></div></div>
            </div></div>
            <div class="card" style="margin-top:16px"><div class="card-h"><h3>Riwayat email</h3><span class="hint" style="margin-left:auto">40 terakhir</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Kepada</th><th>Perihal</th><th>Jenis</th><th>Status</th></tr></thead><tbody>
              ${logs.map(x => `<tr><td>${U.fmtDT(x.at)}</td><td>${e(x.customer || '')}<div class="small muted">${e(x.to)}</div></td><td>${e(x.subject)}</td><td>${e(x.kind === 'pengingat' && x.by === 'sistem' ? 'otomatis' : x.kind || '')}</td><td>${stBadge(x)}${x.error ? `<div class="small text-danger">${e(String(x.error).slice(0, 140))}</div>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Belum ada email terkirim</td></tr>'}</tbody></table></div></div>`;
          Cloud.emailStatus().then(st => {
            const ok = (b) => b ? '<span class="text-ok">✓</span>' : '<span class="text-danger">✗</span>';
            U.$('#ems').innerHTML = `<div class="summary-box"><div class="r"><span>Skrip email.sql terpasang</span><b>${ok(true)}</b></div><div class="r"><span>Kunci API Brevo</span><b>${st.keySet ? ok(true) + ' terpasang' : ok(false) + ' belum'}</b></div>
              <div class="r"><span>Jadwal harian 08.00 WITA</span><b>${ok(st.scheduled)}</b></div><div class="r"><span>Email 24 jam terakhir</span><b>${st.sentToday} / ±300</b></div>${st.failedToday ? `<div class="r text-danger"><span>Gagal 24 jam terakhir</span><b>${st.failedToday}</b></div>` : ''}</div>`;
          }).catch(err => {
            U.$('#ems').innerHTML = /function|could not find|schema cache/i.test(err.message) ? `<div class="alert warn" style="margin:0">Fitur email belum dipasang di server. Jalankan berkas <code>supabase/email.sql</code> di Supabase → SQL Editor (sekali saja), lalu buka lagi halaman ini.</div>` : `<div class="alert danger" style="margin:0">${e(err.message)}</div>`;
          });
          U.$('#saveem').onclick = () => {
            const d = U.formData(U.$('#emf'));
            if (d.enabled && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(d.senderEmail || '')) return U.toast('Isi email pengirim yang valid', 'err');
            const stages = U.$$('[data-stage]', box).filter(x => x.checked).map(x => x.dataset.stage);
            DB.tx(() => { S.email = { ...S.email, enabled: !!d.enabled, senderName: d.senderName || co.name, senderEmail: (d.senderEmail || '').trim(), replyTo: (d.replyTo || '').trim(), bcc: !!d.bcc, auto: !!d.auto, stages, appUrl: location.href.split('#')[0] };
              DB.log('Ubah', 'Pengaturan', 'Email otomatis', `${S.email.enabled ? 'Aktif' : 'Nonaktif'}${S.email.auto ? ' · otomatis ' + stages.join(', ') : ''}`); });
            U.toast('Pengaturan email tersimpan', 'ok');
          };
          U.$('#savekey').onclick = async () => { const k = U.$('#bkey').value.trim(); if (!k) return U.toast('Tempel kunci API Brevo', 'err'); try { await Cloud.emailSetKey(k); U.$('#bkey').value = ''; U.toast('Kunci API tersimpan di server', 'ok'); App.render(); } catch (err) { U.toast(err.message, 'err'); } };
          U.$('#test').onclick = async (ev) => { const b = ev.currentTarget; b.disabled = true; try { await Cloud.emailTest(U.$('#tto').value.trim()); U.toast('Email uji dikirim. Periksa kotak masuk (dan folder spam) dalam 1–2 menit.', 'ok'); setTimeout(() => App.render(), 4000); } catch (err) { U.toast(err.message, 'err'); } finally { b.disabled = false; } };
        }
      }
      if (tab === 'entitas') {
        const coForm = (c = {}) => U.modal({ title: c.id ? `Ubah perusahaan — ${c.code}` : 'Tambah perusahaan / badan usaha', size: 'lg',
          body: `<form class="form-grid">${[['name', 'Nama perusahaan *'], ['code', 'Kode singkat (nomor dokumen) *'], ['tagline', 'Bidang usaha'], ['npwp', 'NPWP'], ['nib', 'NIB'], ['phone', 'Telepon'], ['whatsapp', 'WhatsApp'], ['email', 'Email'], ['website', 'Situs web'], ['city', 'Kota (tanda tangan)'], ['director', 'Nama direktur'], ['directorTitle', 'Jabatan penanda tangan']]
            .map(([k, l]) => `<div class="field"><label>${l}</label><input class="input" name="${k}" value="${e(c[k] || '')}"></div>`).join('')}<div class="field full"><label>Alamat</label><textarea class="input" name="address">${e(c.address || '')}</textarea></div>
            <div class="field"><label>Status</label><select class="input" name="status">${U.opt(['Aktif', 'Nonaktif'], c.status || 'Aktif')}</select></div>
            <div class="field"><label>Logo (opsional, maks. 300 KB)</label><input class="input" type="file" id="clogo" accept="image/png,image/jpeg,image/webp"></div>
            <div class="field"><label>Tanda tangan (opsional)</label><input class="input" type="file" id="csig" accept="image/png,image/webp"></div>
            <div class="field"><label>Stempel (opsional)</label><input class="input" type="file" id="cstp" accept="image/png,image/webp"></div></form>`,
          buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: async (m) => {
            const d = U.formData(U.$('form', m)); d.code = (d.code || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
            for (const [id, k] of [['#clogo', 'logo'], ['#csig', 'signature'], ['#cstp', 'stamp']]) { const f = U.$(id, m).files[0]; if (f) d[k] = await U.clearWhite((await U.fileToDataURL(f, 300, { inline: true })).data, k === 'logo' ? 'flood' : 'all'); }
            Ops.saveCompany(d, c.id); U.toast('Perusahaan tersimpan', 'ok'); App.render();
          } }] });
        const brForm = (b = {}) => U.modal({ title: b.id ? `Ubah cabang — ${b.code}` : 'Tambah cabang', size: 'md',
          body: `<form class="form-grid" style="grid-template-columns:1fr 1fr"><div class="field"><label>Nama cabang *</label><input class="input" name="name" value="${e(b.name || '')}" placeholder="mis. Cabang Tarakan"></div>
            <div class="field"><label>Kode cabang *</label><input class="input" name="code" value="${e(b.code || '')}" placeholder="mis. TRK"></div>
            <div class="field"><label>Milik perusahaan</label><select class="input" name="companyId">${Ops.companies().map(c => `<option value="${c.main ? '' : c.id}" ${(b.companyId || '') === (c.main ? '' : c.id) ? 'selected' : ''}>${e(c.name)}</option>`).join('')}</select></div>
            <div class="field"><label>Telepon</label><input class="input" name="phone" value="${e(b.phone || '')}"></div>
            <div class="field full"><label>Alamat</label><input class="input" name="address" value="${e(b.address || '')}"></div>
            <div class="field"><label>Status</label><select class="input" name="status">${U.opt(['Aktif', 'Nonaktif'], b.status || 'Aktif')}</select></div></form>`,
          buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (m) => { const d = U.formData(U.$('form', m)); d.code = (d.code || '').toUpperCase().replace(/[^A-Z0-9-]/g, ''); Ops.saveBranch(d, b.id); U.toast('Cabang tersimpan', 'ok'); App.render(); } }] });
        box.innerHTML = `<div class="alert info">Satu aplikasi dapat menangani <b>beberapa badan usaha</b> (mis. CV dan PT milik keluarga) dan <b>beberapa cabang</b>. Setiap faktur, pembayaran, pembelian dan pengeluaran dapat dipilih perusahaan & cabangnya. Kop dokumen, nomor dokumen (kode <code>{KODE}</code>, kode cabang <code>{CAB}</code>), rekening bank, laporan dan akuntansi mengikuti pilihan tersebut. Data pelanggan, barang dan pengguna dipakai bersama.</div>
          <div class="grid g2" style="align-items:start">
            <div class="card"><div class="card-h"><h3>Perusahaan / badan usaha</h3><button class="btn sm primary" id="addco" style="margin-left:auto">+ Tambah</button></div><div class="card-b" style="padding-top:4px">
              ${Ops.allCompanies().map(c => `<div class="list-row"><div class="grow"><span class="t">${e(c.name)} ${c.main ? UI.pill('Utama') : c.status === 'Nonaktif' ? UI.pill('Nonaktif', 'b-draf') : ''}</span><div class="s">Kode ${e(c.code)} · ${e(c.city || '')}${c.npwp ? ' · NPWP ' + e(c.npwp) : ''}</div></div>${c.main ? '<a class="btn sm" href="#/pengaturan?tab=perusahaan">Ubah</a>' : `<button class="btn sm" data-eco="${c.id}">Ubah</button>`}</div>`).join('')}</div></div>
            <div class="card"><div class="card-h"><h3>Cabang</h3><button class="btn sm primary" id="addbr" style="margin-left:auto">+ Tambah</button></div><div class="card-b" style="padding-top:4px">
              ${DB.s.branches.map(b => `<div class="list-row"><div class="grow"><span class="t">${e(b.name)} ${b.status === 'Nonaktif' ? UI.pill('Nonaktif', 'b-draf') : ''}</span><div class="s">Kode ${e(b.code)} · ${e(Ops.coName(b.companyId))}${b.address ? ' · ' + e(b.address) : ''}</div></div><button class="btn sm" data-ebr="${b.id}">Ubah</button></div>`).join('') || '<p class="muted">Belum ada cabang. Semua transaksi tercatat di kantor pusat.</p>'}</div></div></div>`;
        U.$('#addco').onclick = () => coForm();
        U.$('#addbr').onclick = () => brForm();
        U.$$('[data-eco]', box).forEach(b => b.onclick = () => coForm(DB.s.companies.find(c => c.id === b.dataset.eco)));
        U.$$('[data-ebr]', box).forEach(b => b.onclick = () => brForm(DB.s.branches.find(x => x.id === b.dataset.ebr)));
      }
      if (tab === 'persediaan') {
        const I = S.inventory || {};
        box.innerHTML = `<div class="card"><div class="card-b"><form id="invf" class="form-grid" style="grid-template-columns:1fr">
          <label class="check"><input type="checkbox" name="blockNegative" ${I.blockNegative ? 'checked' : ''}> <b>Tolak penerbitan faktur bila stok barang tidak cukup</b></label>
          <span class="hint">Jika tidak dicentang, faktur tetap bisa terbit dan stok menjadi minus (ditandai merah di menu Persediaan) — berguna bila barang dipesan langsung dari pemasok.</span></form>
          <div style="text-align:right;margin-top:12px"><button class="btn primary" id="saveinv">Simpan</button></div></div></div>`;
        U.$('#saveinv').onclick = () => { const d = U.formData(U.$('#invf')); DB.tx(() => { S.inventory = { ...I, blockNegative: !!d.blockNegative }; DB.log('Ubah', 'Pengaturan', 'Persediaan', d.blockNegative ? 'Tolak stok minus' : 'Izinkan stok minus'); }); U.toast('Tersimpan', 'ok'); };
      }
      if (tab === 'kategori') {
        box.innerHTML = `<div class="card"><div class="card-b"><p class="muted" style="margin-top:0">Kategori usaha CV. METHA untuk barang dan jasa.</p>${DB.s.categories.map(c => `<div class="list-row"><input class="input" data-cat="${c.id}" value="${e(c.name)}"><span class="small muted" style="white-space:nowrap">${DB.s.products.filter(p => p.categoryId === c.id).length} item</span></div>`).join('')}
          <div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn" id="addc">+ Tambah kategori</button><button class="btn primary" id="savec">Simpan</button></div></div></div>`;
        U.$('#addc').onclick = () => { DB.tx(st => st.categories.push({ id: 'cat' + Date.now(), name: 'Kategori baru' })); App.render(); };
        U.$('#savec').onclick = () => { DB.tx(st => { st.categories.forEach(c => { c.name = U.$(`[data-cat="${c.id}"]`).value.trim() || c.name; }); DB.log('Ubah', 'Pengaturan', 'Kategori usaha', ''); }); U.toast('Tersimpan', 'ok'); };
      }
    },
  };

  // ================= CADANGAN DATABASE =================
  Pages.cadangan = {
    title: 'Cadangan Database', perm: 'backup.manage',
    render(el) {
      const autos = DB.autoBackups();
      const kb = Math.round(DB.storageUsage() / 1024);
      el.innerHTML = `${UI.head('Cadangan Database', 'Pencadangan, pengujian dan pemulihan data')}
        ${DB.mode === 'cloud' ? `<div class="alert info"><b>Mode online.</b> Data tersimpan di server Supabase. <b>Cadangan otomatis</b> dibuat setiap malam oleh GitHub Actions (terenkripsi), lalu <b>diuji pemulihannya</b> ke database percobaan secara otomatis — lihat tab <i>Actions</i> di repositori GitHub. Anda juga bisa mengunduh cadangan JSON kapan saja di bawah ini.</div>`
          : DB.mode === 'folder' ? `<div class="alert info">Database tersimpan di folder <b>${e(Store.folderName)}</b> sebagai berkas <code>${Store.FILE}</code>. Cadangan otomatis harian disimpan di subfolder <code>${Store.BACKUP_DIR}/</code> (14 hari terakhir). Untuk keamanan ekstra, letakkan folder ini di Google Drive/OneDrive atau salin berkala ke flashdisk.
          <div style="margin-top:8px"><button class="btn sm" id="switchdir">Ganti / putuskan folder database</button></div></div>`
          : `<div class="alert warn"><b>MODE DEMO</b> — data contoh tersimpan di browser ini saja. Untuk pemakaian sungguhan, simpan database di folder komputer. <button class="btn sm" id="tofolder" style="margin-left:6px">Mulai pakai sungguhan →</button></div>`}
        <div class="grid g3">
          <div class="card"><div class="card-h"><h3>1. Unduh cadangan</h3></div><div class="card-b"><p class="muted">Seluruh data (termasuk lampiran & pengaturan) dalam satu berkas JSON dengan checksum SHA-256.</p><button class="btn primary" id="dl">⬇️ Unduh cadangan sekarang</button></div></div>
          <div class="card"><div class="card-h"><h3>2. Uji pemulihan</h3></div><div class="card-b"><p class="muted">Periksa keutuhan berkas cadangan (checksum, struktur tabel, referensi data, nomor ganda) tanpa mengubah data.</p><input type="file" class="input" id="vf" accept=".json,application/json"></div></div>
          <div class="card"><div class="card-h"><h3>3. Pulihkan data</h3></div><div class="card-b"><p class="muted">Ganti seluruh data saat ini dengan isi berkas cadangan. Berkas diuji terlebih dahulu.</p><input type="file" class="input" id="rf" accept=".json,application/json"></div></div>
        </div>
        <div id="vres" style="margin-top:16px"></div>
        ${DB.mode === 'cloud' ? `<div class="card" style="margin-top:16px"><div class="card-h"><h3>Data transaksi</h3></div><div class="card-b"><button class="btn danger" id="wipe">Kosongkan data transaksi</button><p class="hint">Menghapus faktur, pembayaran, kontrak, saldo awal, pengeluaran, dll. di server; pelanggan, barang/jasa, pengguna dan pengaturan dipertahankan. Salinan data sebelumnya tetap tersimpan di log server. Unduh cadangan terlebih dahulu.</p></div></div>` : `        <div class="grid g2" style="margin-top:16px;align-items:start">
          <div class="card"><div class="card-h"><h3>Cadangan otomatis harian</h3><div class="actions"><button class="btn sm" id="now">Buat sekarang</button></div></div><div class="card-b" style="padding-top:4px">
            ${DB.mode === 'folder' ? '<div id="fbk"><p class="muted">Memuat daftar cadangan…</p></div>' : autos.map((a, i) => `<div class="list-row"><div class="grow"><span class="t">${U.d(a.date)}</span><div class="s">${U.fmtDT(a.at)} · ${a.data.invoices.length} faktur · ${a.data.payments.length} pembayaran (tanpa lampiran)</div></div><button class="btn sm" data-ra="${i}">Pulihkan</button></div>`).join('') || '<p class="muted">Belum ada cadangan otomatis.</p>'}</div></div>
          <div class="card"><div class="card-h"><h3>Penyimpanan & data</h3></div><div class="card-b">
            <div class="summary-box"><div class="r"><span>Ukuran data</span><b>${kb.toLocaleString('id-ID')} KB</b></div>${DB.mode === 'demo' ? '<div class="r"><span>Kapasitas browser (umum)</span><span>± 5.000 KB</span></div>' : ''}
              ${DB.COLLECTIONS.filter(c => !['auditLogs', 'notifLog'].includes(c)).map(c => `<div class="r small"><span>${c}</span><span>${DB.s[c].length}</span></div>`).join('')}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn danger" id="wipe">Kosongkan data transaksi</button>${DB.mode === 'demo' ? '<button class="btn" id="demo">Muat ulang data simulasi</button>' : ''}</div>
            <p class="hint">“Kosongkan data transaksi” menghapus faktur, pembayaran, dll. namun mempertahankan pelanggan, barang/jasa, pengguna dan pengaturan — cocok sebelum aplikasi dipakai sungguhan.</p></div></div></div>`}`;
      const showVerify = (res, title) => {
        U.$('#vres').innerHTML = `<div class="card"><div class="card-h"><h3>${title}</h3>${res.ok ? UI.pill('LULUS', 'b-lunas') : UI.pill('GAGAL', 'b-lewat')}</div><div class="card-b">
          ${res.exportedAt ? `<p>Dibuat: <b>${U.fmtDT(res.exportedAt)}</b></p>` : ''}${res.errors.length ? `<div class="alert danger">${res.errors.slice(0, 20).map(e).join('<br>')}</div>` : '<div class="alert info">Checksum cocok, seluruh tabel lengkap, referensi data konsisten, tidak ada nomor faktur ganda.</div>'}
          ${Object.keys(res.counts).length ? `<div class="grid g4">${Object.entries(res.counts).map(([k, v]) => `<div class="summary-box"><div class="small muted">${k}</div><b>${v}</b></div>`).join('')}</div>` : ''}</div></div>`;
      };
      U.$('#dl').onclick = async () => { const txt = await DB.exportData(); U.download(`cadangan-metha-penagihan-${U.today()}.json`, txt); DB.tx(() => DB.log('Cadangkan', 'Database', '', 'Cadangan diunduh')); U.toast('Cadangan diunduh', 'ok'); };
      U.$('#vf').onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; const res = await DB.verifyBackup(await f.text()); showVerify(res, 'Hasil uji pemulihan — ' + e(f.name)); DB.tx(() => DB.log('Uji pemulihan', 'Database', f.name, res.ok ? 'Lulus' : 'Gagal: ' + res.errors.length + ' masalah')); };
      U.$('#rf').onchange = async (ev) => {
        const f = ev.target.files[0]; if (!f) return;
        const res = await DB.verifyBackup(await f.text()); showVerify(res, 'Pemeriksaan berkas — ' + e(f.name));
        if (!res.ok && !(await U.confirm('Berkas cadangan memiliki masalah. Tetap pulihkan? (tidak disarankan)', 'Peringatan', 'Tetap pulihkan', 'danger'))) return;
        if (!(await U.confirm('Seluruh data saat ini akan <b>diganti</b> dengan isi berkas cadangan. Lanjutkan?', 'Pulihkan data', 'Pulihkan', 'danger'))) return;
        DB.autoBackup(true); await DB.restore(res.obj); DB.tx(() => DB.log('Pulihkan', 'Database', f.name, 'Data dipulihkan dari cadangan'));
        U.toast('Data berhasil dipulihkan', 'ok'); Auth.logout('Data dipulihkan. Silakan masuk kembali.');
      };
      const nw = U.$('#now'); if (nw) nw.onclick = () => { DB.autoBackup(true); U.toast('Cadangan dibuat', 'ok'); setTimeout(() => App.render(), 600); };
      const sw = U.$('#switchdir'); if (sw) sw.onclick = async () => { if (await U.confirm('Putuskan aplikasi dari folder database ini? Data di folder tetap aman; Anda dapat memilih folder lain atau folder yang sama lagi.')) { await Store.flush(); await DB.leave(); location.hash = '#/'; location.reload(); } };
      const tf = U.$('#tofolder'); if (tf) tf.onclick = async () => { await DB.leave(); location.hash = '#/'; location.reload(); };
      const fbk = U.$('#fbk');
      if (fbk) Store.listBackups().then(list => {
        fbk.innerHTML = list.map((b, i) => `<div class="list-row"><div class="grow"><span class="t">${e(b.name)}</span><div class="s">${U.fmtDT(new Date(b.modified).toISOString())} · ${Math.round(b.size / 1024).toLocaleString('id-ID')} KB</div></div><button class="btn sm" data-fb="${i}">Uji</button> <button class="btn sm" data-fr="${i}">Pulihkan</button></div>`).join('') || '<p class="muted">Belum ada cadangan.</p>';
        U.$$('[data-fb]', fbk).forEach(b => b.onclick = async () => { const it = list[+b.dataset.fb]; const res = await DB.verifyBackup(await (await it.handle.getFile()).text()); showVerify(res, 'Hasil uji pemulihan — ' + e(it.name)); });
        U.$$('[data-fr]', fbk).forEach(b => b.onclick = async () => { const it = list[+b.dataset.fr]; const res = await DB.verifyBackup(await (await it.handle.getFile()).text()); showVerify(res, 'Pemeriksaan — ' + e(it.name)); if (!res.ok) return U.toast('Cadangan tidak lulus uji, pemulihan dibatalkan', 'err'); if (!(await U.confirm(`Ganti seluruh data saat ini dengan cadangan <b>${e(it.name)}</b>?`, 'Pulihkan', 'Pulihkan', 'danger'))) return; DB.autoBackup(true); await DB.restore(res.obj); DB.tx(() => DB.log('Pulihkan', 'Database', it.name, 'Dari cadangan folder')); await Store.flush(); Auth.logout('Data dipulihkan. Silakan masuk kembali.'); });
      });
      U.$$('[data-ra]', el).forEach(b => b.onclick = async () => { const a = autos[+b.dataset.ra]; if (await U.confirm(`Pulihkan data dari cadangan otomatis ${U.d(a.date)}? Lampiran & gambar tidak termasuk.`, 'Pulihkan', 'Pulihkan', 'danger')) { await DB.restore({ data: a.data }); DB.tx(() => DB.log('Pulihkan', 'Database', U.d(a.date), 'Dari cadangan otomatis')); Auth.logout('Data dipulihkan. Silakan masuk kembali.'); } });
      U.$('#wipe').onclick = async () => { if (await U.confirm('Hapus seluruh data transaksi (faktur, pembayaran, kontrak, saldo awal, pengeluaran, dll.)? Unduh cadangan terlebih dahulu!', 'Kosongkan data', 'Kosongkan', 'danger')) { DB.autoBackup(true); try { await DB.wipe(); U.toast('Data transaksi dikosongkan', 'ok'); } catch (err) { U.toast(err.message, 'err'); } App.render(); } };
      const dm = U.$('#demo'); if (dm) dm.onclick = async () => { if (await U.confirm('Ganti seluruh data dengan data simulasi awal? Data saat ini akan hilang.', 'Data simulasi', 'Ganti', 'danger')) { DB.autoBackup(true); DB.reset(); Auth.logout('Data simulasi dimuat ulang. Silakan masuk kembali.'); } };
    },
  };

  // ================= PROFIL =================
  Pages.profil = {
    title: 'Profil Saya',
    render(el) {
      const u = Auth.user();
      el.innerHTML = `${UI.head('Profil Saya')}<div class="grid g2" style="align-items:start"><div class="card"><div class="card-b"><div style="display:flex;gap:14px;align-items:center"><div class="avatar" style="width:56px;height:56px;font-size:20px">${U.initials(u.name)}</div><div><h3 style="margin:0">${e(u.name)}</h3><div class="muted">${e(u.username)} · ${e(Auth.role().name)}</div><div class="small muted">Terakhir masuk ${U.fmtDT(u.lastLogin)}</div></div></div>
        <h4>Hak akses Anda</h4>${DB.PERMS.map(([p, l]) => `<div class="small">${Auth.can(p) ? '✅' : '⛔'} ${l}</div>`).join('')}</div></div>
        <div class="card"><div class="card-h"><h3>Ubah kata sandi</h3></div><div class="card-b"><form class="form-grid" style="grid-template-columns:1fr" id="pw">
          <div class="field"><label>Kata sandi lama</label><input class="input" type="password" name="old" autocomplete="current-password"></div>
          <div class="field"><label>Kata sandi baru</label><input class="input" type="password" name="n1" autocomplete="new-password"><span class="hint">Minimal 8 karakter, kombinasi huruf dan angka. Disimpan dengan hash bcrypt.</span></div>
          <div class="field"><label>Ulangi kata sandi baru</label><input class="input" type="password" name="n2" autocomplete="new-password"></div>
          <button class="btn primary" type="submit">Simpan kata sandi</button></form></div></div>
        <div class="card"><div class="card-h"><h3>Verifikasi dua langkah (2FA)</h3>${u.totpSecret ? UI.pill('Aktif', 'b-lunas') : UI.pill('Belum aktif', 'b-draf')}</div><div class="card-b">
          <p class="muted" style="margin-top:0">Selain kata sandi, saat masuk diminta kode 6 digit dari aplikasi <b>Google Authenticator</b> atau <b>Microsoft Authenticator</b> di HP Anda.</p>
          ${u.totpSecret ? '<button class="btn danger" id="off2fa">Nonaktifkan verifikasi dua langkah</button>' : '<button class="btn primary" id="on2fa">Aktifkan verifikasi dua langkah</button>'}</div></div></div>`;
      if (DB.mode === 'cloud') {
        const box = U.$('#on2fa') ? U.$('#on2fa').parentElement : U.$('#off2fa').parentElement;
        const draw2 = async () => {
          const fs = await Cloud.mfaFactors().catch(() => []);
          box.innerHTML = `<p class="muted" style="margin-top:0">Selain kata sandi, saat masuk diminta kode 6 digit dari aplikasi <b>Google Authenticator</b> atau <b>Microsoft Authenticator</b> di HP Anda.</p>` + (fs.length ? '<span class="badge b-lunas">Aktif</span> <button class="btn danger" id="c-off">Nonaktifkan verifikasi dua langkah</button>' : '<button class="btn primary" id="c-on">Aktifkan verifikasi dua langkah</button>');
          const off = U.$('#c-off', box); if (off) off.onclick = async () => { if (await U.confirm('Nonaktifkan verifikasi dua langkah?')) { try { await Cloud.mfaDisable(); DB.tx(() => DB.log('Nonaktifkan 2FA', 'Keamanan', u.username, '')); U.toast('2FA dinonaktifkan'); draw2(); } catch (err) { U.toast(err.message, 'err'); } } };
          const onb = U.$('#c-on', box); if (onb) onb.onclick = async () => {
            let f; try { f = await Cloud.mfaEnroll(); } catch (err) { return U.toast(err.message, 'err'); }
            U.modal({ title: 'Aktifkan verifikasi dua langkah', size: 'sm', body: `<ol class="small" style="padding-left:18px;margin-top:0"><li>Pasang <b>Google Authenticator</b> / <b>Microsoft Authenticator</b>.</li><li>Pindai kode QR berikut.</li><li>Ketik kode 6 digit yang muncul.</li></ol>
              <div style="text-align:center"><img src="${f.qr}" alt="QR 2FA" style="width:200px;height:200px;background:#fff;border-radius:8px"><div class="small muted">Kunci manual: <code style="word-break:break-all">${e(f.secret)}</code></div></div>
              <div class="field" style="margin-top:12px"><label>Kode 6 digit</label><input class="input" id="tc" inputmode="numeric" maxlength="6" style="letter-spacing:4px;font-size:18px;text-align:center"></div>`,
              buttons: [{ label: 'Batal' }, { label: 'Aktifkan', cls: 'primary', onClick: async (m) => { await Cloud.mfaConfirm(f.id, U.$('#tc', m).value); DB.tx(() => DB.log('Aktifkan 2FA', 'Keamanan', u.username, '')); U.toast('Verifikasi dua langkah aktif', 'ok'); draw2(); } }] });
          };
        };
        draw2();
      }
      const on = DB.mode === 'cloud' ? null : U.$('#on2fa'); if (on) on.onclick = () => {
        const secret = Crypto.randomSecret();
        const url = Crypto.otpauthURL(secret, u.username, DB.s.settings.company.name || 'CV. METHA');
        const q = qrcode(0, 'M'); q.addData(url); q.make();
        U.modal({ title: 'Aktifkan verifikasi dua langkah', size: 'sm',
          body: `<ol class="small" style="padding-left:18px;margin-top:0"><li>Pasang <b>Google Authenticator</b> / <b>Microsoft Authenticator</b> di HP.</li><li>Pindai kode QR di bawah (atau masukkan kunci manual).</li><li>Ketik kode 6 digit yang muncul.</li></ol>
            <div style="text-align:center"><img src="${q.createDataURL(5, 2)}" alt="QR 2FA" style="image-rendering:pixelated;width:200px;height:200px"><div class="small muted">Kunci manual: <code style="word-break:break-all">${secret.match(/.{1,4}/g).join(' ')}</code></div></div>
            <div class="field" style="margin-top:12px"><label>Kode 6 digit</label><input class="input" id="tc" inputmode="numeric" maxlength="6" style="letter-spacing:4px;font-size:18px;text-align:center"></div>`,
          buttons: [{ label: 'Batal' }, { label: 'Aktifkan', cls: 'primary', onClick: async (m) => { await Auth.enable2FA(u.id, secret, U.$('#tc', m).value); U.toast('Verifikasi dua langkah aktif', 'ok'); App.render(); } }] });
      };
      const off = DB.mode === 'cloud' ? null : U.$('#off2fa'); if (off) off.onclick = async () => { if (await U.confirm('Nonaktifkan verifikasi dua langkah untuk akun Anda?')) { Auth.disable2FA(u.id); App.render(); } };
      U.$('#pw').onsubmit = async (ev) => { ev.preventDefault(); const d = U.formData(ev.target); try { if (d.n1 !== d.n2) throw new Error('Konfirmasi kata sandi tidak sama'); await Auth.changePassword(u.id, d.n1, d.old); ev.target.reset(); U.toast('Kata sandi berhasil diubah', 'ok'); } catch (err) { U.toast(err.message, 'err'); } };
    },
  };

  // ================= VERIFIKASI DOKUMEN (publik) =================
  Pages.verifikasi = {
    title: 'Verifikasi Dokumen',
    render(q) {
      const canCheck = !!(DB.s && DB.s.settings.verifySecret && DB.s.users && DB.s.users.length);
      const ok = canCheck && q.no && q.h && Docs.verifyCode(q.no, +q.t, q.d, q.c || '') === q.h;
      let local = null;
      try { local = canCheck && (DB.s.invoices.find(i => i.no === q.no) || DB.s.receipts.find(k => k.no === q.no)); } catch { /* */ }
      const co = DB.s ? DB.s.settings.company : { name: 'CV. METHA' };
      const title = !canCheck ? 'ℹ️ Data dokumen' : ok ? '✅ Dokumen asli' : '❌ Kode verifikasi tidak valid';
      const sub = !canCheck ? 'Perangkat ini tidak terhubung ke database perusahaan, jadi keaslian tidak dapat diperiksa otomatis. Cocokkan data di bawah dengan dokumen yang Anda terima, atau hubungi kantor kami dan sebutkan nomor & kode verifikasinya.'
        : ok ? 'Kode verifikasi cocok dengan kunci rahasia perusahaan.' : 'Kode QR tidak sesuai. Dokumen mungkin telah diubah atau bukan diterbitkan oleh perusahaan.';
      return `<div class="card"><div class="card-b" style="text-align:center;padding:32px">
        <div class="brand-mark" style="justify-content:center"><div class="logo has-img">${U.logoImg(DB.s && DB.s.settings.company.logo)}</div><b>${e(co.name)}</b></div>
        <h2 style="margin:18px 0 6px">${title}</h2><p class="muted">${sub}</p>
        ${q.no ? `<div class="summary-box" style="text-align:left;max-width:440px;margin:16px auto"><div class="r"><span>Nomor dokumen</span><b>${e(q.no)}</b></div>${q.c ? `<div class="r"><span>Pelanggan</span><b>${e(q.c)}</b></div>` : ''}<div class="r"><span>Tanggal</span><b>${U.d(q.d)}</b></div><div class="r"><span>Nilai</span><b>${U.rp(+q.t || 0)}</b></div><div class="r"><span>Kode</span><b>${e(q.h)}</b></div>
          ${local ? `<div class="r"><span>Data di sistem</span><b class="${local.status === 'batal' ? 'text-danger' : 'text-ok'}">${local.status === 'batal' ? 'Ditemukan — DIBATALKAN' : 'Ditemukan'}</b></div>` : ''}</div>` : ''}
        <p class="small muted">${co.phone ? 'Telp. ' + e(co.phone) : ''} ${co.email ? '· ' + e(co.email) : ''}</p></div></div>`;
    },
  };
})();

/* Notifikasi desktop (Windows/Mac) selama aplikasi terbuka di browser */
const Notif = (() => {
  const shown = new Set();
  function ask() { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch { /* */ } }
  function check() {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !Auth.user() || !Pages.notifikasi) return;
    let items = []; try { items = Pages.notifikasi.list().filter(n => !DB.s.notifReads[n.key] && !shown.has(n.key) && n.level !== 'ok'); } catch { return; }
    if (!items.length) return;
    items.forEach(n => shown.add(n.key));
    const first = items[0];
    const n = new Notification(items.length > 1 ? `${items.length} pengingat penagihan` : first.title, { body: items.length > 1 ? items.slice(0, 3).map(x => x.msg).join('\n') : first.msg, tag: 'metha-penagihan', icon: 'assets/icon-192.png' });
    n.onclick = () => { window.focus(); location.hash = items.length > 1 ? '#/notifikasi' : first.link; n.close(); };
  }
  setInterval(check, 30 * 60000);
  setTimeout(check, 15000);
  return { ask, check };
})();
