/* Utilitas umum: format, terbilang, tanggal WITA, modal, toast */
'use strict';
const U = (() => {
  const TZ = 'Asia/Makassar'; // WITA

  // Escape HTML untuk mencegah XSS — WAJIB dipakai untuk semua data pengguna
  const esc = (v) => String(v ?? '').replace(/[&<>"'`]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));

  // Uang disimpan sebagai bilangan bulat rupiah (tanpa float)
  const toInt = (v) => {
    if (typeof v === 'number') return Math.round(v);
    const s = String(v ?? '').replace(/[^\d,-]/g, '').replace(',', '.');
    const n = Math.round(parseFloat(s));
    return Number.isFinite(n) ? n : 0;
  };
  const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const rp = (v) => 'Rp' + Math.round(v || 0).toLocaleString('id-ID');
  const rpS = (v) => { const n = Math.round(v || 0); return (n < 0 ? '-' : '') + rp(Math.abs(n)); };
  const fmtN = (v) => Math.round(v || 0).toLocaleString('id-ID');
  const short = (v) => {
    const a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M';
    if (a >= 1e6) return (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt';
    if (a >= 1e3) return (v / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 }) + ' rb';
    return String(v);
  };

  // Terbilang Bahasa Indonesia
  const SAT = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function _tb(n) {
    if (n < 12) return SAT[n];
    if (n < 20) return _tb(n - 10) + ' belas';
    if (n < 100) return _tb(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + _tb(n % 10) : '');
    if (n < 200) return 'seratus' + (n - 100 ? ' ' + _tb(n - 100) : '');
    if (n < 1000) return _tb(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + _tb(n % 100) : '');
    if (n < 2000) return 'seribu' + (n - 1000 ? ' ' + _tb(n - 1000) : '');
    if (n < 1e6) return _tb(Math.floor(n / 1000)) + ' ribu' + (n % 1000 ? ' ' + _tb(n % 1000) : '');
    if (n < 1e9) return _tb(Math.floor(n / 1e6)) + ' juta' + (n % 1e6 ? ' ' + _tb(n % 1e6) : '');
    if (n < 1e12) return _tb(Math.floor(n / 1e9)) + ' miliar' + (n % 1e9 ? ' ' + _tb(n % 1e9) : '');
    return _tb(Math.floor(n / 1e12)) + ' triliun' + (n % 1e12 ? ' ' + _tb(n % 1e12) : '');
  }
  const terbilang = (v) => {
    const n = Math.round(Math.abs(v || 0));
    if (n === 0) return 'Nol rupiah';
    const s = (v < 0 ? 'minus ' : '') + _tb(n).replace(/\s+/g, ' ').trim() + ' rupiah';
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  // Tanggal — disimpan ISO (YYYY-MM-DD), ditampilkan DD/MM/YYYY, "hari ini" pakai WITA
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const nowISO = () => new Date().toISOString();
  const nowWita = () => new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date()).replace(/\./g, ':');
  const fmtDT = (iso) => iso ? new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace(/\./g, ':') + ' WITA' : '-';
  const d = (iso) => { if (!iso) return '-'; const [y, m, dd] = String(iso).slice(0, 10).split('-'); return `${dd}/${m}/${y}`; };
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const dLong = (iso) => { if (!iso) return '-'; const [y, m, dd] = iso.slice(0, 10).split('-'); return `${+dd} ${BULAN[+m - 1]} ${y}`; };
  const addDays = (iso, n) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + Number(n || 0)); return t.toISOString().slice(0, 10); };
  const addMonths = (iso, n) => {
    const [y, m, dd] = iso.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1 + n, 1));
    const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    t.setUTCDate(Math.min(dd, last));
    return t.toISOString().slice(0, 10);
  };
  const diffDays = (a, b) => Math.round((new Date(a + 'T00:00:00Z') - new Date(b + 'T00:00:00Z')) / 86400000); // a - b
  const monthKey = (iso) => iso.slice(0, 7);
  const monthLabel = (ym) => { const [y, m] = ym.split('-'); return BULAN[+m - 1].slice(0, 3) + ' ' + y; };

  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Angka berhitung naik (dasbor). el.dataset.count = nilai, el.dataset.fmt = 'rp' | 'n'
  function countUp(root) {
    $$('[data-count]', root).forEach(el => {
      const to = Number(el.dataset.count) || 0, fmt = el.dataset.fmt === 'n' ? fmtN : rp;
      if (reduced() || !to) { el.textContent = fmt(to); return; }
      const dur = 900, t0 = performance.now();
      const step = (now) => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(Math.round(to * e)); if (p < 1) requestAnimationFrame(step); };
      el.textContent = fmt(0); requestAnimationFrame(step);
    });
  }
  // Logo perusahaan: logo yang diunggah di Pengaturan, atau logo bawaan CV. METHA
  const DEFAULT_LOGO = 'assets/logo-sm.png?v=2';
  const logoImg = (src) => `<img src="${src || DEFAULT_LOGO}" alt="Logo">`;
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const by = (k, dir = 1) => (a, b) => (a[k] > b[k] ? dir : a[k] < b[k] ? -dir : 0);
  const sum = (arr, f) => arr.reduce((s, x) => s + (f === undefined ? (x || 0) : typeof f === 'function' ? f(x) : x[f] || 0), 0);
  const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join('');
  const waNumber = (p) => { let s = String(p || '').replace(/\D/g, ''); if (s.startsWith('0')) s = '62' + s.slice(1); return s; };

  // ---------- DOM helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  function toast(msg, type = '') {
    let box = $('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + type; t.setAttribute('role', 'status');
    t.innerHTML = `<span class="ti">${type === 'err' ? '!' : type === 'ok' ? '✓' : 'i'}</span><span></span>`; t.lastChild.textContent = msg;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3800);
  }

  // Modal generik. opts: {title, body(html), size, onOpen(el), buttons:[{label, cls, onClick(el)->false to keep open}]}
  function modal(opts) {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    const btns = (opts.buttons || [{ label: 'Tutup' }]).map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}" type="button">${esc(b.label)}</button>`).join('');
    bg.innerHTML = `<div class="modal ${opts.size || ''}" role="dialog" aria-modal="true">
      <div class="modal-h"><h3>${esc(opts.title || '')}</h3><button class="btn ghost icon-btn x" type="button" aria-label="Tutup">✕</button></div>
      <div class="modal-b">${opts.body || ''}</div>
      <div class="modal-f">${btns}</div></div>`;
    document.body.appendChild(bg);
    bg.addEventListener('submit', (ev) => ev.preventDefault());
    let closed = false;
    const close = () => { if (closed) return; closed = true; document.removeEventListener('keydown', onKey); bg.classList.add('closing'); setTimeout(() => bg.remove(), reduced() ? 0 : 180); opts.onClose && opts.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    $('.x', bg).onclick = close;
    bg.addEventListener('mousedown', (e) => { if (e.target === bg && !opts.sticky) close(); });
    $$('.modal-f .btn', bg).forEach(b => b.onclick = async () => {
      const def = opts.buttons ? opts.buttons[+b.dataset.i] : null;
      if (!def || !def.onClick) return close();
      try { const r = await def.onClick(bg); if (r !== false) close(); }
      catch (err) { toast(err.message || String(err), 'err'); }
    });
    opts.onOpen && opts.onOpen(bg);
    const f = $('input:not([type=hidden]):not([readonly]),select,textarea', $('.modal-b', bg));
    f && setTimeout(() => f.focus(), 30);
    return { el: bg, close };
  }
  const confirm = (msg, title = 'Konfirmasi', okLabel = 'Ya, lanjutkan', cls = 'primary') => new Promise(res => {
    modal({ title, size: 'sm', body: `<p style="margin:0">${msg}</p>`, onClose: () => res(false), buttons: [{ label: 'Batal', onClick: () => { res(false); } }, { label: okLabel, cls, onClick: () => { res(true); } }] });
  });
  const prompt = (msg, title = 'Masukkan', ph = '') => new Promise(res => {
    let val = null;
    modal({ title, size: 'sm', body: `<div class="field"><label>${msg}</label><textarea class="input" id="pr-v" placeholder="${esc(ph)}"></textarea></div>`,
      onClose: () => res(val), buttons: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', onClick: (el) => { const v = $('#pr-v', el).value.trim(); if (!v) { toast('Wajib diisi', 'err'); return false; } val = v; } }] });
  });

  // Ambil nilai form berdasarkan atribut name
  function formData(root) {
    const o = {};
    $$('[name]', root).forEach(el => {
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else if (el.dataset.money !== undefined) o[el.name] = toInt(el.value);
      else if (el.type === 'number') o[el.name] = num(el.value);
      else o[el.name] = el.value.trim();
    });
    return o;
  }
  // Input uang: format otomatis saat diketik
  function bindMoney(root) {
    $$('[data-money]', root).forEach(el => {
      const f = () => { const n = toInt(el.value); el.value = el.value === '' ? '' : n.toLocaleString('id-ID'); };
      el.addEventListener('blur', f); f();
    });
  }
  const opt = (list, val, vk = 'id', lk = 'name', empty) => (empty !== undefined ? `<option value="">${esc(empty)}</option>` : '') +
    list.map(x => { const v = typeof x === 'object' ? x[vk] : x; const l = typeof x === 'object' ? (typeof lk === 'function' ? lk(x) : x[lk]) : x; return `<option value="${esc(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${esc(l)}</option>`; }).join('');

  // Lampiran: di mode folder disimpan sebagai berkas terpisah (lampiran/…); opts.inline → selalu data URL (logo, tanda tangan)
  const readDataURL = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  async function fileToDataURL(file, maxKB = 2048, opts = {}) {
    if (!file) return null;
    if (file.size > maxKB * 1024) throw new Error(`Ukuran berkas maksimal ${maxKB >= 1024 ? (maxKB / 1024) + ' MB' : maxKB + ' KB'}`);
    if (!opts.inline && typeof DB !== 'undefined' && DB.mode === 'cloud') return { name: file.name, type: file.type, size: file.size, file: await Cloud.upload(file) };
    if (!opts.inline && typeof DB !== 'undefined' && DB.mode === 'folder') {
      const path = await Store.saveAttachment(file, file.name);
      return { name: file.name, type: file.type, size: file.size, file: path };
    }
    return { name: file.name, type: file.type, size: file.size, data: await readDataURL(file) };
  }
  // Menghapus latar putih gambar (logo: dari tepi; tanda tangan/stempel: semua putih) -> PNG transparan, dipangkas rapi
  function clearWhite(dataURL, mode = 'flood') {
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        try {
          const sc = Math.min(1, 800 / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc));
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, w, h);
          const id = cx.getImageData(0, 0, w, h), d = id.data;
          const light = (i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; const mn = Math.min(r, g, b), mx = Math.max(r, g, b); return d[i + 3] < 20 || (mn > 222 && mx - mn < 32); };
          const gone = new Uint8Array(w * h);
          if (mode === 'all') { for (let k = 0; k < w * h; k++) if (light(k * 4)) gone[k] = 1; }
          else {
            const st = [];
            for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
            for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
            while (st.length) { const k = st.pop(); if (gone[k] || !light(k * 4)) continue; gone[k] = 1; const x = k % w, y = (k / w) | 0;
              if (x > 0) st.push(k - 1); if (x < w - 1) st.push(k + 1); if (y > 0) st.push(k - w); if (y < h - 1) st.push(k + w); }
          }
          let x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const k = y * w + x, i = k * 4;
            if (gone[k]) { d[i + 3] = 0; continue; }
            // tepi halus: piksel terang yang berbatasan dengan latar dibuat setengah transparan
            const nb = (x > 0 && gone[k - 1]) || (x < w - 1 && gone[k + 1]) || (y > 0 && gone[k - w]) || (y < h - 1 && gone[k + w]);
            if (nb) { const mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mn > 180) d[i + 3] = Math.round(d[i + 3] * Math.min(1, (255 - mn) / 75)); }
            if (d[i + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
          if (x1 < 0) return res(dataURL);
          cx.putImageData(id, 0, 0);
          const pad = 4, cw = x1 - x0 + 1 + pad * 2, ch = y1 - y0 + 1 + pad * 2;
          const out = document.createElement('canvas'); out.width = cw; out.height = ch;
          out.getContext('2d').drawImage(cv, x0 - pad, y0 - pad, cw, ch, 0, 0, cw, ch);
          res(out.toDataURL('image/png'));
        } catch { res(dataURL); }
      };
      img.onerror = () => res(dataURL);
      img.src = dataURL;
    });
  }
  function download(name, content, type = 'application/json') {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  async function openAttachment(att) {
    if (!att) return;
    const w = window.open('', '_blank');
    if (!w) return toast('Popup diblokir browser', 'err');
    try {
      let url = att.data;
      if (att.file && att.file.startsWith('sb:')) { w.location.href = await Cloud.signedUrl(att.file); return; }
      if (att.file) { const f = await Store.readAttachment(att.file); url = URL.createObjectURL(new Blob([f], { type: att.type || f.type })); }
      if (!url) throw new Error(att.omitted ? 'Lampiran tidak disertakan pada cadangan otomatis' : 'Lampiran tidak ditemukan');
      if (att.file) { w.location.href = url; return; }
      if (att.type && att.type.startsWith('image/')) w.document.write(`<title>${esc(att.name)}</title><img src="${url}" style="max-width:100%">`);
      else w.document.write(`<title>${esc(att.name)}</title><iframe src="${url}" style="border:0;width:100%;height:100vh"></iframe>`);
    } catch (e) { w.close(); toast('Gagal membuka lampiran: ' + e.message + (att.file ? ' (berkas ' + att.file + ' tidak ada di folder database)' : ''), 'err'); }
  }

  // Alamat situs publik (untuk kode QR & tautan portal). Di aplikasi Windows halaman dimuat dari app://, jadi pakai alamat web.
  const PUBLIC_URL = 'https://marlon666-coder.github.io/managementpenagihan/';
  function appURL() {
    if (/^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname)) return location.href.split('#')[0];
    return (window.METHA_CONFIG && window.METHA_CONFIG.publicUrl) || (/^https?:$/.test(location.protocol) ? location.href.split('#')[0] : PUBLIC_URL);
  }
  const DOWNLOAD_URL = 'https://github.com/Marlon666-coder/managementpenagihan/releases/latest/download/METHA-Penagihan-Setup.exe';

  async function sha256(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  return { TZ, esc, toInt, num, rp, rpS, fmtN, short, terbilang, today, nowISO, nowWita, fmtDT, d, dLong, BULAN, addDays, addMonths, diffDays, monthKey, monthLabel,
    DEFAULT_LOGO, appURL, DOWNLOAD_URL, logoImg, clearWhite, uid, by, sum, debounce, readDataURL, countUp, reduced, initials, waNumber, $, $$, toast, modal, confirm, prompt, formData, bindMoney, opt, fileToDataURL, download, openAttachment, sha256 };
})();
