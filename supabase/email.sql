-- =====================================================================
--  CV. METHA — Email pengingat tagihan (Brevo, gratis ±300 email/hari)
--  Jalankan SETELAH schema.sql: Supabase → SQL Editor → New query →
--  tempel seluruh isi berkas ini → Run. Aman dijalankan ulang.
--
--  Cara kerja:
--  • Kunci API Brevo disimpan terenkripsi di Supabase Vault (diisi dari
--    menu Pengaturan → Email di aplikasi), tidak pernah dikirim ke browser.
--  • Setiap hari pukul 08.00 WITA (pg_cron) server memeriksa piutang dan
--    mengirim pengingat sesuai tahap yang dipilih (H-7, H-3, H, H+1, H+7 …).
--  • Email dikirim lewat pg_net ke API Brevo; statusnya dicatat di emailLog.
--  • Satu tahap untuk satu tagihan hanya dikirim sekali.
-- =====================================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ---------- Pembantu format ----------
create or replace function public.h(t text) returns text language sql immutable as $$
  select replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;')
$$;
create or replace function public.rp(n numeric) returns text language sql immutable as $$
  select 'Rp' || replace(to_char(round(coalesce(n, 0)), 'FM999,999,999,999,990'), ',', '.')
$$;
create or replace function public.tgl(d date) returns text language sql immutable as $$
  select case when d is null then '-' else extract(day from d)::int || ' ' ||
    (array['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'])[extract(month from d)::int]
    || ' ' || extract(year from d)::int end
$$;
create or replace function public.today_wita() returns date language sql stable as $$
  select (now() at time zone 'Asia/Makassar')::date
$$;
create or replace function public.safe_date(t text) returns date language plpgsql immutable as $$
begin return t::date; exception when others then return null; end $$;

-- ---------- Piutang terbuka (faktur terbit + saldo awal) ----------
create or replace function public.open_receivables() returns table (tt text, tid text, no text, customer_id text, doc_date date, due_date date, total numeric, outstanding numeric)
language sql stable security definer set search_path = public as $$
  select x.tt, x.tid, x.no, x.customer_id, x.doc_date, x.due_date, x.total, x.total - x.paid
  from (
    select case when t.coll = 'invoices' then 'INV' else 'OB' end tt, t.id tid,
      coalesce(t.doc->>'no', '') || case when t.coll = 'openingBalances' and coalesce(t.doc->>'oldInvoiceNo', '') <> '' then ' (' || (t.doc->>'oldInvoiceNo') || ')' else '' end no,
      t.doc->>'customerId' customer_id, public.safe_date(t.doc->>'date') doc_date,
      coalesce(public.safe_date(t.doc->>'dueDate'), public.safe_date(t.doc->>'date')) due_date,
      case when t.coll = 'invoices' then public.num(t.doc->'total') else public.num(t.doc->'amount') end total,
      coalesce((select sum(public.num(a.doc->'amount')) from public.records a
                join public.records p on p.coll = 'payments' and p.id = a.doc->>'paymentId' and p.doc->>'status' <> 'batal'
                where a.coll = 'allocations' and a.doc->>'targetId' = t.id), 0)
      + coalesce((select sum(public.num(k.doc->'amount')) from public.records k where k.coll = 'creditNotes' and k.doc->>'targetId' = t.id and coalesce(k.doc->>'status', 'valid') <> 'batal'), 0) paid
    from public.records t
    where (t.coll = 'invoices' and t.doc->>'status' = 'terbit') or (t.coll = 'openingBalances' and coalesce(t.doc->>'status', '') <> 'batal')
  ) x where x.total - x.paid > 0
$$;

create or replace function public.stage_of(p_due date, p_today date) returns text language sql immutable as $$
  select case p_due - p_today when 7 then 'H-7' when 3 then 'H-3' when 0 then 'H' when -1 then 'H+1' when -7 then 'H+7' when -14 then 'H+14' when -30 then 'H+30' else null end
$$;

-- ---------- Isi email (HTML) ----------
-- p_rows: [{no, date, due, total, outstanding, stage}]
create or replace function public.email_html(p_cust jsonb, p_rows jsonb, p_kind text) returns text
language plpgsql stable security definer set search_path = public as $$
declare s jsonb; co jsonb; em jsonb; url text; prim text; acc text; rows text := ''; banks text := ''; r jsonb; intro text; tot numeric := 0; logo text; due date; st text; d int;
begin
  select doc into s from public.records where coll = 'settings' and id = 'main';
  co := coalesce(s->'company', '{}'::jsonb); em := coalesce(s->'email', '{}'::jsonb);
  url := coalesce(nullif(em->>'appUrl', ''), '');
  prim := coalesce(s->'docColor'->>'primary', '#0f2a4a'); acc := coalesce(s->'docColor'->>'accent', '#c9a227');
  logo := case when coalesce(co->>'logo', '') = '' and url <> '' then '<img src="' || h(url) || 'assets/logo.png" alt="" width="64" style="display:block;margin-bottom:8px">' else '' end;
  for r in select * from jsonb_array_elements(p_rows) loop
    due := public.safe_date(r->>'due'); st := r->>'stage'; d := due - public.today_wita();
    tot := tot + public.num(r->'outstanding');
    rows := rows || '<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb"><b>' || h(r->>'no') || '</b></td>'
      || '<td style="padding:8px;border-bottom:1px solid #e5e7eb">' || h(public.tgl(due)) || '<br><span style="color:' || case when d < 0 then '#b91c1c' else '#6b7280' end || ';font-size:12px">'
      || case when d > 0 then d || ' hari lagi' when d = 0 then 'hari ini' else 'lewat ' || (-d) || ' hari' end || '</span></td>'
      || '<td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right">' || public.rp(public.num(r->'total')) || '</td>'
      || '<td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right"><b>' || public.rp(public.num(r->'outstanding')) || '</b></td></tr>';
  end loop;
  select coalesce(string_agg('<li>' || h(doc->>'bank') || ' ' || h(doc->>'number') || ' a.n. ' || h(doc->>'holder') || '</li>', ''), '') into banks
    from public.records where coll = 'bankAccounts' and coalesce((doc->>'active')::boolean, true) and not coalesce((doc->>'cash')::boolean, false);
  intro := case
    when p_kind = 'faktur' then 'Bersama email ini kami sampaikan tagihan berikut:'
    when p_kind = 'rekap' then 'Berikut rincian tagihan yang masih terbuka per ' || public.tgl(public.today_wita()) || ':'
    when exists (select 1 from jsonb_array_elements(p_rows) x where public.safe_date(x->>'due') < public.today_wita()) then 'Menurut catatan kami, tagihan berikut telah melewati tanggal jatuh tempo. Mohon kiranya dapat segera diselesaikan:'
    else 'Dengan hormat, kami mengingatkan tagihan berikut yang akan/sudah jatuh tempo:' end;
  return '<!doctype html><html><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827">'
    || '<div style="max-width:620px;margin:0 auto;padding:20px"><div style="background:#fff;border-radius:10px;overflow:hidden;border:1px solid #e5e7eb">'
    || '<div style="background:' || h(prim) || ';color:#fff;padding:18px 22px;border-bottom:4px solid ' || h(acc) || '">' || logo
    || '<div style="font-size:18px;font-weight:bold">' || h(co->>'name') || '</div><div style="font-size:12px;opacity:.85">' || h(co->>'tagline') || '</div></div>'
    || '<div style="padding:22px"><p style="margin-top:0">Yth. ' || h(coalesce(nullif(p_cust->>'pic', ''), p_cust->>'name')) || '<br><span style="color:#6b7280">' || h(p_cust->>'name') || '</span></p>'
    || '<p>' || intro || '</p>'
    || '<table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr style="background:#f9fafb;text-align:left">'
    || '<th style="padding:8px">Nomor</th><th style="padding:8px">Jatuh tempo</th><th style="padding:8px;text-align:right">Nilai</th><th style="padding:8px;text-align:right">Sisa tagihan</th></tr></thead><tbody>'
    || rows || '</tbody><tfoot><tr><td colspan="3" style="padding:10px 8px;text-align:right"><b>Total</b></td><td style="padding:10px 8px;text-align:right;font-size:16px"><b>' || public.rp(tot) || '</b></td></tr></tfoot></table>'
    || case when banks <> '' then '<p style="margin-bottom:4px">Pembayaran dapat ditransfer ke:</p><ul style="margin-top:0">' || banks || '</ul><p style="font-size:13px;color:#6b7280">Mohon cantumkan nomor faktur pada berita transfer.</p>' else '' end
    || case when coalesce(p_cust->>'portalToken', '') <> '' and url <> '' then '<p><a href="' || h(url) || '#/portal?t=' || h(p_cust->>'portalToken') || '" style="display:inline-block;background:' || h(acc) || ';color:#111827;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold">Lihat semua tagihan</a></p>' else '' end
    || '<p>Abaikan email ini apabila pembayaran sudah dilakukan. Terima kasih atas kerja samanya.</p>'
    || '<p>Hormat kami,<br><b>' || h(co->>'name') || '</b></p></div>'
    || '<div style="background:#f9fafb;color:#6b7280;font-size:12px;padding:14px 22px">' || h(co->>'address') || '<br>'
    || h(concat_ws(' · ', nullif('Telp. ' || coalesce(co->>'phone', ''), 'Telp. '), nullif('WA ' || coalesce(co->>'whatsapp', ''), 'WA '), nullif(co->>'email', ''))) || '</div>'
    || '</div></div></body></html>';
end $$;

-- ---------- Pengiriman (pg_net → Brevo) ----------
create or replace function public.email_key() returns text language sql stable security definer set search_path = public as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'metha_brevo_key' limit 1
$$;
revoke execute on function public.email_key() from public, anon, authenticated;

create or replace function public.email_dispatch(p_to text, p_name text, p_subject text, p_html text, p_meta jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare k text; em jsonb; co jsonb; v_id text; req bigint; body jsonb; tos jsonb; v_user text;
begin
  k := public.email_key();
  if coalesce(k, '') = '' then raise exception 'Kunci API Brevo belum dipasang (Pengaturan → Email)'; end if;
  select doc->'email', doc->'company' into em, co from public.records where coll = 'settings' and id = 'main';
  if coalesce(em->>'senderEmail', '') = '' then raise exception 'Email pengirim belum diisi (Pengaturan → Email)'; end if;
  if (select count(*) from public.records where coll = 'emailLog' and (doc->>'at')::timestamptz > now() - interval '24 hours') >= 280 then
    raise exception 'Batas harian email gratis (±300/hari) hampir tercapai. Coba lagi besok.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('email', m, 'name', coalesce(p_name, ''))), '[]'::jsonb) into tos
    from (select distinct trim(m) m from regexp_split_to_table(coalesce(p_to, ''), '[,;[:space:]]+') m where trim(m) ~* '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$' limit 5) x;
  if jsonb_array_length(tos) = 0 then raise exception 'Alamat email tujuan tidak valid: %', p_to; end if;
  body := jsonb_build_object('sender', jsonb_build_object('name', coalesce(nullif(em->>'senderName', ''), co->>'name'), 'email', em->>'senderEmail'),
    'to', tos, 'subject', p_subject, 'htmlContent', p_html);
  if coalesce(em->>'replyTo', '') <> '' then body := body || jsonb_build_object('replyTo', jsonb_build_object('email', em->>'replyTo')); end if;
  if coalesce((em->>'bcc')::boolean, false) and coalesce(co->>'email', '') like '%@%' then body := body || jsonb_build_object('bcc', jsonb_build_array(jsonb_build_object('email', co->>'email'))); end if;
  req := net.http_post(url := 'https://api.brevo.com/v3/smtp/email', body := body,
    headers := jsonb_build_object('api-key', k, 'Content-Type', 'application/json', 'accept', 'application/json'), timeout_milliseconds := 15000);
  v_id := 'em' || replace(gen_random_uuid()::text, '-', '');
  v_user := coalesce(public.me()->>'username', 'sistem');
  insert into public.records (coll, id, doc) values ('emailLog', v_id, jsonb_build_object(
    'id', v_id, 'at', now(), 'to', p_to, 'subject', p_subject, 'status', 'antre', 'reqId', req, 'by', v_user) || coalesce(p_meta, '{}'::jsonb));
  return v_id;
end $$;
revoke execute on function public.email_dispatch(text, text, text, text, jsonb) from public, anon, authenticated;

-- Perbarui status pengiriman dari jawaban Brevo
create or replace function public.email_sync() returns int language plpgsql security definer set search_path = public as $$
declare n int := 0; r record;
begin
  for r in select l.id, x.status_code, x.content, x.error_msg from public.records l join net._http_response x on x.id = (l.doc->>'reqId')::bigint
           where l.coll = 'emailLog' and l.doc->>'status' = 'antre' loop
    update public.records set doc = doc || case when r.status_code between 200 and 299 then jsonb_build_object('status', 'terkirim')
      else jsonb_build_object('status', 'gagal', 'error', left(coalesce(r.error_msg, r.content, 'HTTP ' || r.status_code), 300)) end
      where coll = 'emailLog' and id = r.id;
    n := n + 1;
  end loop;
  -- permintaan yang tidak pernah dijawab dalam 6 jam dianggap gagal
  update public.records set doc = doc || jsonb_build_object('status', 'gagal', 'error', 'Tidak ada jawaban dari server email')
    where coll = 'emailLog' and doc->>'status' = 'antre' and (doc->>'at')::timestamptz < now() - interval '6 hours';
  if n > 0 then update public.meta set version = version + 1 where k = 'main'; end if;
  return n;
end $$;
revoke execute on function public.email_sync() from public, anon, authenticated;

-- Susun dan kirim satu email untuk satu pelanggan
create or replace function public.email_customer(p_cust jsonb, p_rows jsonb, p_kind text) returns text
language plpgsql security definer set search_path = public as $$
declare co text; subj text; n int := jsonb_array_length(p_rows); keys jsonb;
begin
  select doc->'company'->>'name' into co from public.records where coll = 'settings' and id = 'main';
  subj := case when p_kind = 'faktur' then 'Tagihan ' || (p_rows->0->>'no') || ' — ' || co
               when p_kind = 'rekap' then 'Rekap tagihan per ' || public.tgl(public.today_wita()) || ' — ' || co
               when n = 1 then 'Pengingat tagihan ' || (p_rows->0->>'no') || ' — ' || co
               else 'Pengingat ' || n || ' tagihan — ' || co end;
  select coalesce(jsonb_agg(x->>'key'), '[]'::jsonb) into keys from jsonb_array_elements(p_rows) x where coalesce(x->>'key', '') <> '';
  return public.email_dispatch(p_cust->>'email', coalesce(nullif(p_cust->>'pic', ''), p_cust->>'name'), subj, public.email_html(p_cust, p_rows, p_kind),
    jsonb_build_object('kind', p_kind, 'customerId', p_cust->>'id', 'customer', p_cust->>'name', 'keys', keys,
      'refs', (select jsonb_agg(x->>'no') from jsonb_array_elements(p_rows) x), 'targets', (select jsonb_agg(x->>'tid') from jsonb_array_elements(p_rows) x)));
end $$;
revoke execute on function public.email_customer(jsonb, jsonb, text) from public, anon, authenticated;

-- ---------- Pengiriman otomatis harian (dipanggil pg_cron) ----------
create or replace function public.email_daily() returns int language plpgsql security definer set search_path = public as $$
declare em jsonb; stages jsonb; T date := public.today_wita(); c record; rows jsonb; n int := 0;
begin
  perform public.email_sync();
  select doc->'email' into em from public.records where coll = 'settings' and id = 'main';
  if not coalesce((em->>'enabled')::boolean, false) or not coalesce((em->>'auto')::boolean, false) or coalesce(public.email_key(), '') = '' then return 0; end if;
  stages := coalesce(em->'stages', '[]'::jsonb);
  for c in select cu.doc from public.records cu
           where cu.coll = 'customers' and coalesce(cu.doc->>'status', 'Aktif') = 'Aktif' and coalesce(cu.doc->>'email', '') like '%@%'
             and not coalesce((cu.doc->>'noEmail')::boolean, false) loop
    select coalesce(jsonb_agg(jsonb_build_object('tid', r.tid, 'no', r.no, 'date', r.doc_date, 'due', r.due_date, 'total', r.total, 'outstanding', r.outstanding,
             'stage', public.stage_of(r.due_date, T), 'key', r.tt || ':' || r.tid || ':' || public.stage_of(r.due_date, T)) order by r.due_date), '[]'::jsonb) into rows
      from public.open_receivables() r
      where r.customer_id = c.doc->>'id' and stages ? coalesce(public.stage_of(r.due_date, T), '-')
        and not exists (select 1 from public.records l where l.coll = 'emailLog' and l.doc->>'status' <> 'gagal' and l.doc->'keys' ? (r.tt || ':' || r.tid || ':' || public.stage_of(r.due_date, T)));
    if jsonb_array_length(rows) > 0 then
      begin
        perform public.email_customer(c.doc, rows, 'pengingat'); n := n + 1;
      exception when others then
        insert into public.server_log (username, action) values ('sistem', 'Email gagal untuk ' || (c.doc->>'name') || ': ' || sqlerrm);
      end;
    end if;
    exit when n >= 250;
  end loop;
  if n > 0 then
    update public.meta set version = version + 1 where k = 'main';
    insert into public.server_log (username, action) values ('sistem', 'Pengingat email otomatis: ' || n || ' email');
  end if;
  return n;
end $$;
revoke execute on function public.email_daily() from public, anon, authenticated;

-- ---------- Dipanggil dari aplikasi ----------
-- Kirim manual: p_kind = 'pengingat' | 'faktur' | 'rekap'; p_targets = ["idFaktur/idSaldoAwal", ...] (kosong = semua tagihan terbuka pelanggan)
create or replace function public.email_send(p_customer text, p_targets jsonb, p_kind text default 'pengingat') returns text
language plpgsql security definer set search_path = public as $$
declare c jsonb; rows jsonb; T date := public.today_wita(); v text;
begin
  if not public.is_active_user() or not public.aal_ok() then raise exception 'Akun tidak aktif'; end if;
  if not (public.has_perm('invoice.issue') or public.has_perm('payment.record')) then raise exception 'Anda tidak memiliki hak akses mengirim email ke pelanggan'; end if;
  if not coalesce((select (doc->'email'->>'enabled')::boolean from public.records where coll = 'settings' and id = 'main'), false) then raise exception 'Fitur email belum diaktifkan (Pengaturan → Email)'; end if;
  select doc into c from public.records where coll = 'customers' and id = p_customer;
  if c is null then raise exception 'Pelanggan tidak ditemukan'; end if;
  if coalesce(c->>'email', '') not like '%@%' then raise exception 'Pelanggan % belum memiliki alamat email', c->>'name'; end if;
  if p_kind not in ('pengingat', 'faktur', 'rekap') then raise exception 'Jenis email tidak dikenal'; end if;
  perform public.email_sync();
  select coalesce(jsonb_agg(jsonb_build_object('tid', r.tid, 'no', r.no, 'date', r.doc_date, 'due', r.due_date, 'total', r.total, 'outstanding', r.outstanding,
           'key', case when p_kind = 'pengingat' and public.stage_of(r.due_date, T) is not null then r.tt || ':' || r.tid || ':' || public.stage_of(r.due_date, T) else null end) order by r.due_date), '[]'::jsonb) into rows
    from public.open_receivables() r
    where r.customer_id = p_customer and (p_targets is null or jsonb_array_length(p_targets) = 0 or p_targets ? r.tid);
  if jsonb_array_length(rows) = 0 then raise exception 'Tidak ada tagihan terbuka untuk dikirim'; end if;
  v := public.email_customer(c, rows, p_kind);
  update public.meta set version = version + 1 where k = 'main';
  return v;
end $$;

create or replace function public.email_test(p_to text) returns text language plpgsql security definer set search_path = public as $$
declare co jsonb; v text;
begin
  if not public.has_perm('settings.manage') or not public.aal_ok() then raise exception 'Anda tidak memiliki hak akses pengaturan'; end if;
  select doc->'company' into co from public.records where coll = 'settings' and id = 'main';
  v := public.email_dispatch(p_to, '', 'Uji coba email — ' || (co->>'name'),
    '<div style="font-family:Arial,sans-serif"><h2>Email berhasil terkirim</h2><p>Ini email uji coba dari aplikasi penagihan ' || public.h(co->>'name') || '. Pengingat tagihan ke pelanggan akan dikirim dengan cara yang sama.</p></div>',
    jsonb_build_object('kind', 'uji'));
  update public.meta set version = version + 1 where k = 'main';
  return v;
end $$;

-- Simpan kunci API Brevo ke Vault (kunci tidak pernah dikembalikan ke aplikasi)
create or replace function public.email_set_key(p_key text) returns void language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if not public.has_perm('settings.manage') or not public.aal_ok() then raise exception 'Anda tidak memiliki hak akses pengaturan'; end if;
  p_key := trim(coalesce(p_key, ''));
  if p_key !~ '^xkeysib-[A-Za-z0-9-]{20,}$' then raise exception 'Format kunci API Brevo tidak dikenal (harus diawali xkeysib-)'; end if;
  select id into sid from vault.secrets where name = 'metha_brevo_key';
  if sid is null then perform vault.create_secret(p_key, 'metha_brevo_key', 'Kunci API Brevo untuk email METHA');
  else perform vault.update_secret(sid, p_key, 'metha_brevo_key', 'Kunci API Brevo untuk email METHA'); end if;
  insert into public.server_log (uid, username, action) values (auth.uid(), public.me()->>'username', 'Kunci API email diperbarui');
end $$;

create or replace function public.email_status() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_user() then raise exception 'Akun tidak aktif'; end if;
  perform public.email_sync();
  return jsonb_build_object(
    'installed', true,
    'keySet', coalesce(public.email_key(), '') <> '',
    'scheduled', exists (select 1 from cron.job where jobname = 'metha-email-harian' and active),
    'sentToday', (select count(*) from public.records where coll = 'emailLog' and (doc->>'at')::timestamptz > now() - interval '24 hours'),
    'failedToday', (select count(*) from public.records where coll = 'emailLog' and doc->>'status' = 'gagal' and (doc->>'at')::timestamptz > now() - interval '24 hours'));
end $$;

revoke execute on function public.email_send(text, jsonb, text), public.email_test(text), public.email_set_key(text), public.email_status() from public, anon;
grant execute on function public.email_send(text, jsonb, text), public.email_test(text), public.email_set_key(text), public.email_status() to authenticated;

-- ---------- Jadwal: setiap hari 00.00 UTC = 08.00 WITA; sinkron status tiap 10 menit ----------
select cron.schedule('metha-email-harian', '0 0 * * *', 'select public.email_daily()');
select cron.schedule('metha-email-sinkron', '*/10 * * * *', 'select public.email_sync()');

select 'Email METHA siap — isi kunci API Brevo di Pengaturan → Email' as hasil;
