-- =====================================================================
--  CV. METHA — Sistem Manajemen Penagihan
--  Skrip database Supabase (PostgreSQL). Jalankan SEKALI di:
--  Supabase → SQL Editor → New query → tempel seluruh isi → Run.
--  Aman dijalankan ulang (idempoten) untuk memperbarui fungsi.
--
--  Prinsip:
--  • Tabel tidak bisa dibaca/ditulis langsung dari internet (RLS tanpa policy).
--  • Semua akses lewat fungsi server (RPC) yang memeriksa hak akses.
--  • Setiap perubahan divalidasi ulang di server: total faktur dihitung ulang,
--    alokasi pembayaran ≤ sisa tagihan, faktur terbit tidak bisa diubah/dihapus,
--    nomor dokumen tidak boleh ganda, saldo kredit tidak boleh negatif.
--  • Setiap perubahan tercatat permanen di server_log.
--  • Nilai uang dihitung dengan NUMERIC (bukan FLOAT).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tabel ----------
create table if not exists public.records (
  coll text not null,               -- nama koleksi: customers, invoices, payments, ...
  id text not null,
  doc jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (coll, id)
);
create index if not exists records_no_idx on public.records ((doc->>'no')) where doc ? 'no';
create index if not exists records_customer_idx on public.records (coll, (doc->>'customerId'));
create unique index if not exists records_username_uq on public.records (lower(doc->>'username')) where coll = 'users';

create table if not exists public.meta (
  k text primary key,
  version bigint not null default 0,
  initialized boolean not null default false
);
insert into public.meta (k) values ('main') on conflict do nothing;

create table if not exists public.server_log (
  seq bigserial primary key,
  at timestamptz not null default now(),
  uid uuid,
  username text,
  action text,
  changes jsonb
);

alter table public.records enable row level security;
alter table public.meta enable row level security;
alter table public.server_log enable row level security;
revoke all on public.records, public.meta, public.server_log from anon, authenticated;
revoke all on sequence public.server_log_seq_seq from anon, authenticated;

-- ---------- Pembantu ----------
create or replace function public.me() returns jsonb language sql stable security definer set search_path = public as $$
  select doc from public.records where coll = 'users' and id = auth.uid()::text
$$;

create or replace function public.is_active_user() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (doc->>'active')::boolean and coalesce(doc->>'role','') <> '' from public.records where coll = 'users' and id = auth.uid()::text), false)
$$;

create or replace function public.has_perm(p text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select (r.doc->'perms'->>p)::boolean
    from public.records u join public.records r on r.coll = 'roles' and r.id = u.doc->>'role'
    where u.coll = 'users' and u.id = auth.uid()::text and (u.doc->>'active')::boolean
  ), false)
$$;

-- Jika pengguna memiliki 2FA aktif, sesi wajib sudah terverifikasi (aal2)
create or replace function public.aal_ok() returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified') then
    return coalesce(auth.jwt()->>'aal', '') = 'aal2';
  end if;
  return true;
end $$;

create or replace function public.num(v jsonb) returns numeric language sql immutable as $$
  select case when v is null or jsonb_typeof(v) = 'null' then 0
              when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric
              else coalesce(nullif(regexp_replace(v #>> '{}', '[^0-9.\-]', '', 'g'), '')::numeric, 0) end
$$;

-- Perhitungan total faktur/penawaran — identik dengan perhitungan aplikasi
create or replace function public.calc_total(d jsonb) returns numeric language plpgsql immutable as $$
declare it jsonb; gross numeric; disc numeric; sub numeric := 0; gd numeric; dpp numeric; tax numeric;
begin
  for it in select * from jsonb_array_elements(coalesce(d->'items', '[]'::jsonb)) loop
    gross := round(public.num(it->'qty') * public.num(it->'price'));
    if it->>'discType' = '%' then disc := round(gross * public.num(it->'disc') / 100);
    else disc := round(public.num(it->'disc')); end if;
    disc := least(disc, gross);
    sub := sub + gross - disc;
  end loop;
  if d->>'discType' = '%' then gd := round(sub * public.num(d->'disc') / 100); else gd := round(public.num(d->'disc')); end if;
  dpp := greatest(0, sub - gd);
  tax := round(dpp * public.num(d->'taxRate') / 100);
  return dpp + tax + round(public.num(d->'extraFee'));
end $$;

-- ---------- Status untuk layar awal (boleh tanpa login) ----------
create or replace function public.app_status() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'initialized', (select initialized from public.meta where k = 'main'),
    'hasUsers', exists (select 1 from public.records where coll = 'users'),
    'company', (select doc->'company'->>'name' from public.records where coll = 'settings' and id = 'main'))
$$;

create or replace function public.username_email(p_username text) returns text language sql stable security definer set search_path = public as $$
  select doc->>'email' from public.records where coll = 'users' and lower(doc->>'username') = lower(trim(p_username)) limit 1
$$;

create or replace function public.state_version() returns bigint language sql stable security definer set search_path = public as $$
  select version from public.meta where k = 'main'
$$;

-- ---------- Muat seluruh data (sesuai hak akses) ----------
create or replace function public.load_state() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare st jsonb; v_cost boolean;
begin
  if not public.is_active_user() then raise exception 'Akun Anda belum aktif atau belum diberi peran oleh administrator'; end if;
  if not public.aal_ok() then raise exception 'MFA_REQUIRED'; end if;
  v_cost := public.has_perm('cost.view');
  select coalesce(jsonb_object_agg(coll, arr), '{}'::jsonb) into st from (
    select coll, jsonb_agg(case when coll = 'products' and not v_cost then doc - 'cost' else doc end) arr
    from public.records where coll not in ('settings', 'roles', 'kv', 'invites', 'auditLogs', 'notifLog', 'emailLog') group by coll) x;
  st := st || jsonb_build_object(
    'settings', (select doc from public.records where coll = 'settings' and id = 'main'),
    'roles', coalesce((select jsonb_object_agg(id, doc) from public.records where coll = 'roles'), '{}'::jsonb),
    'invites', case when public.has_perm('user.manage') then coalesce((select jsonb_agg(doc) from public.records where coll = 'invites'), '[]'::jsonb) else '[]'::jsonb end,
    'auditLogs', coalesce((select jsonb_agg(doc order by doc->>'at' desc) from (select doc from public.records where coll = 'auditLogs' order by doc->>'at' desc limit 3000) a), '[]'::jsonb),
    'notifLog', coalesce((select jsonb_agg(doc order by doc->>'at' desc) from (select doc from public.records where coll = 'notifLog' order by doc->>'at' desc limit 60) a), '[]'::jsonb),
    'emailLog', coalesce((select jsonb_agg(doc order by doc->>'at' desc) from (select doc from public.records where coll = 'emailLog' order by doc->>'at' desc limit 300) a), '[]'::jsonb));
  st := st || coalesce((select jsonb_object_agg(id, doc->'v') from public.records where coll = 'kv'), '{}'::jsonb);
  return jsonb_build_object('version', (select version from public.meta where k = 'main'), 'uid', auth.uid(), 'state', st);
end $$;

-- ---------- Persetujuan direktur ----------
create or replace function public.ap_cfg() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select doc->'approval' from public.records where coll = 'settings' and id = 'main'), '{}'::jsonb)
$$;

-- Persentase potongan (potongan baris + potongan faktur) terhadap nilai kotor — identik dengan aplikasi
create or replace function public.disc_pct(d jsonb) returns numeric language plpgsql immutable as $$
declare it jsonb; g numeric; disc numeric; gross numeric := 0; sub numeric := 0; gd numeric;
begin
  for it in select * from jsonb_array_elements(coalesce(d->'items', '[]'::jsonb)) loop
    g := round(public.num(it->'qty') * public.num(it->'price'));
    if it->>'discType' = '%' then disc := round(g * public.num(it->'disc') / 100); else disc := round(public.num(it->'disc')); end if;
    gross := gross + g; sub := sub + g - least(disc, g);
  end loop;
  if gross = 0 then return 0; end if;
  if d->>'discType' = '%' then gd := round(sub * public.num(d->'disc') / 100); else gd := round(public.num(d->'disc')); end if;
  return ((gross - sub) + gd) / gross * 100;
end $$;

create or replace function public.ap_issue_check(nd jsonb) returns void language plpgsql stable security definer set search_path = public as $$
declare c jsonb := public.ap_cfg(); lim numeric;
begin
  if not coalesce((c->>'enabled')::boolean, false) or public.has_perm('approve') then return; end if;
  lim := public.num(c->'invoiceLimit');
  if lim > 0 and public.calc_total(nd) >= lim then
    raise exception 'Faktur senilai % memerlukan persetujuan direktur', public.calc_total(nd); end if;
  if coalesce(c->>'discountPct', '') <> '' and public.disc_pct(nd) > public.num(c->'discountPct') + 0.0000001 then
    raise exception 'Faktur dengan diskon di atas % persen memerlukan persetujuan direktur', public.num(c->'discountPct'); end if;
end $$;

create or replace function public.ap_cancel_check() returns void language plpgsql stable security definer set search_path = public as $$
declare c jsonb := public.ap_cfg();
begin
  if coalesce((c->>'enabled')::boolean, false) and coalesce((c->>'cancel')::boolean, false) and not public.has_perm('approve') then
    raise exception 'Pembatalan transaksi memerlukan persetujuan direktur'; end if;
  if not (public.has_perm('trx.cancel') or public.has_perm('approve')) then raise exception 'Anda tidak memiliki hak akses (trx.cancel)'; end if;
end $$;

-- ---------- Aturan per koleksi ----------
create or replace function public.need(p text) returns void language plpgsql stable as $$
begin
  if not public.has_perm(p) then raise exception 'Anda tidak memiliki hak akses (%)', p; end if;
end $$;

create or replace function public.same_except(a jsonb, b jsonb, keys text[]) returns boolean language sql immutable as $$
  select (a - keys) = (b - keys)
$$;

create or replace function public.check_change(c text, i text, od jsonb, nd jsonb, v_me jsonb) returns void language plpgsql security definer set search_path = public as $$
declare cancel_keys text[] := array['status', 'cancelReason', 'cancelledAt', 'cancelledBy'];
begin
  if nd is not null and nd->>'id' is not null and nd->>'id' <> i and c not in ('settings', 'kv', 'roles', 'invites') then
    raise exception 'ID dokumen tidak cocok';
  end if;
  case c
  when 'customers' then perform public.need('customer.add'); if nd is null then raise exception 'Pelanggan tidak dapat dihapus, gunakan status Nonaktif'; end if;
  when 'products' then
    perform public.need('master.edit'); if nd is null then raise exception 'Barang/jasa tidak dapat dihapus, gunakan status Nonaktif'; end if;
  when 'contracts', 'recurring' then
    if od is not null and nd is not null and public.same_except(od, nd, array['lastRun']) then
      perform public.need('invoice.draft');  -- pembaruan jadwal berkala otomatis
    else perform public.need('master.edit'); end if;
    if nd is null then raise exception 'Data tidak dapat dihapus'; end if;
  when 'categories', 'bankAccounts' then perform public.need('settings.manage');
  when 'quotations', 'dunning' then perform public.need('invoice.draft'); if nd is null then raise exception 'Dokumen tidak dapat dihapus'; end if;
  when 'expenses' then
    perform public.need('expense.record');
    if nd is null then raise exception 'Pengeluaran tidak dapat dihapus, gunakan pembatalan'; end if;
    if od is not null and od->>'status' = 'batal' then raise exception 'Pengeluaran yang dibatalkan tidak dapat diubah'; end if;
    if nd->>'status' = 'batal' then perform public.need('trx.cancel'); end if;
  when 'invoices' then
    if od is null then
      if nd->>'status' = 'draf' then perform public.need('invoice.draft');
      elsif nd->>'status' = 'terbit' then perform public.need('invoice.issue'); perform public.ap_issue_check(nd);
      else raise exception 'Status faktur baru tidak valid'; end if;
    elsif od->>'status' = 'draf' then
      if nd is null then perform public.need('invoice.draft');
      elsif nd->>'status' = 'draf' then perform public.need('invoice.draft');
      elsif nd->>'status' = 'terbit' then perform public.need('invoice.issue'); perform public.ap_issue_check(nd);
      else raise exception 'Perubahan status faktur tidak valid'; end if;
    elsif od->>'status' = 'terbit' then
      if nd is null then raise exception 'Faktur yang sudah terbit tidak dapat dihapus'; end if;
      if not (nd->>'status' = 'batal' and public.same_except(od, nd, cancel_keys)) then
        raise exception 'Faktur % sudah terbit dan tidak dapat diubah. Gunakan pembatalan atau nota koreksi.', od->>'no';
      end if;
      perform public.ap_cancel_check();
    else raise exception 'Faktur yang dibatalkan tidak dapat diubah'; end if;
    if nd is not null and nd->>'status' = 'terbit' and coalesce(nd->>'no', '') = '' then raise exception 'Faktur terbit wajib bernomor'; end if;
    if nd is not null and od is not null and od->>'no' is not null and nd->>'no' is distinct from od->>'no' then raise exception 'Nomor faktur tidak boleh diubah'; end if;
  when 'payments' then
    if nd is null then raise exception 'Pembayaran tidak dapat dihapus, gunakan koreksi'; end if;
    if od is null then
      perform public.need('payment.record');
      if nd->>'status' <> 'valid' or public.num(nd->'amount') <= 0 then raise exception 'Data pembayaran tidak valid'; end if;
    elsif od->>'status' = 'valid' and nd->>'status' = 'batal' and public.same_except(od, nd, cancel_keys) then perform public.ap_cancel_check();
    elsif od = nd then null;
    else raise exception 'Pembayaran yang sudah dicatat tidak dapat diubah. Gunakan koreksi pembayaran.'; end if;
  when 'allocations' then
    if od is not null then raise exception 'Alokasi pembayaran tidak dapat diubah atau dihapus'; end if;
    perform public.need('payment.record');
    if public.num(nd->'amount') <= 0 then raise exception 'Nominal alokasi tidak valid'; end if;
  when 'receipts' then
    if nd is null then raise exception 'Kwitansi tidak dapat dihapus'; end if;
    if od is null then perform public.need('payment.record');
    elsif od->>'status' = 'valid' and nd->>'status' = 'batal' and public.same_except(od, nd, array['status']) then perform public.ap_cancel_check();
    else raise exception 'Kwitansi tidak dapat diubah'; end if;
  when 'openingBalances' then
    if nd is null then raise exception 'Saldo awal tidak dapat dihapus, gunakan pembatalan'; end if;
    if od is not null and od->>'status' = 'batal' then raise exception 'Saldo awal yang dibatalkan tidak dapat diubah'; end if;
    if nd->>'status' = 'batal' then perform public.need('trx.cancel'); else perform public.need('invoice.issue'); end if;
  when 'creditNotes', 'refunds' then
    if od is not null then raise exception 'Dokumen koreksi tidak dapat diubah'; end if;
    perform public.need('trx.cancel');
    if public.num(nd->'amount') <= 0 then raise exception 'Nominal tidak valid'; end if;
  when 'auditLogs' then
    if od is not null or nd is null then raise exception 'Riwayat aktivitas tidak dapat diubah atau dihapus'; end if;
    if nd->>'user' not in (v_me->>'username', 'sistem') then raise exception 'Riwayat aktivitas harus atas nama pengguna yang masuk'; end if;
  when 'notifLog' then if od is not null then raise exception 'Log notifikasi tidak dapat diubah'; end if;
  when 'emailLog' then raise exception 'Log email hanya dicatat oleh server';
  when 'approvals' then
    if nd is null then raise exception 'Data persetujuan tidak dapat dihapus'; end if;
    if od is null then
      if nd->>'status' <> 'menunggu' or nd->>'requestedBy' is distinct from v_me->>'username' then raise exception 'Permintaan persetujuan tidak valid'; end if;
      if not (public.has_perm('invoice.issue') or public.has_perm('payment.record') or public.has_perm('trx.cancel')) then raise exception 'Anda tidak memiliki hak akses mengajukan persetujuan'; end if;
    elsif od->>'status' = 'menunggu' and nd->>'status' in ('disetujui', 'ditolak')
      and public.same_except(od, nd, array['status', 'decidedBy', 'decidedName', 'decidedAt', 'decisionNote', 'refNo']) then perform public.need('approve');
    elsif od->>'status' = 'menunggu' and nd->>'status' = 'ditarik' and od->>'requestedBy' = v_me->>'username'
      and public.same_except(od, nd, array['status', 'decidedBy', 'decidedAt']) then null;
    else raise exception 'Permintaan persetujuan yang sudah diproses tidak dapat diubah'; end if;
  when 'bankStatements' then
    if not (public.has_perm('payment.record') or public.has_perm('trx.cancel') or public.has_perm('approve')) then raise exception 'Anda tidak memiliki hak akses (payment.record)'; end if;
    if od is not null and nd is not null and not public.same_except(od, nd, array['status', 'paymentId', 'matchedBy', 'matchedAt', 'note']) then
      raise exception 'Isi mutasi bank tidak dapat diubah'; end if;
  -- ---------- Pembelian, utang usaha, persediaan, akuntansi, multi perusahaan ----------
  when 'suppliers' then perform public.need('purchase.manage'); if nd is null then raise exception 'Pemasok tidak dapat dihapus, gunakan status Nonaktif'; end if;
  when 'purchases' then
    if od is null then
      perform public.need('purchase.manage');
      if nd->>'status' not in ('draf', 'diterima') then raise exception 'Status pembelian baru tidak valid'; end if;
    elsif od->>'status' = 'draf' then
      perform public.need('purchase.manage');
      if nd is not null and nd->>'status' not in ('draf', 'diterima') then raise exception 'Perubahan status pembelian tidak valid'; end if;
    elsif od->>'status' = 'diterima' then
      if nd is null then raise exception 'Pembelian yang sudah diterima tidak dapat dihapus'; end if;
      if not (nd->>'status' = 'batal' and public.same_except(od, nd, cancel_keys)) then raise exception 'Pembelian % sudah diterima dan tidak dapat diubah', od->>'no'; end if;
      perform public.need('trx.cancel');
    else raise exception 'Pembelian yang dibatalkan tidak dapat diubah'; end if;
    if nd is not null and nd->>'status' = 'diterima' and coalesce(nd->>'no', '') = '' then raise exception 'Pembelian yang diterima wajib bernomor'; end if;
    if nd is not null and od is not null and od->>'no' is not null and nd->>'no' is distinct from od->>'no' then raise exception 'Nomor pembelian tidak boleh diubah'; end if;
  when 'supplierPayments' then
    if nd is null then raise exception 'Pembayaran pemasok tidak dapat dihapus, gunakan pembatalan'; end if;
    if od is null then
      perform public.need('purchase.pay');
      if nd->>'status' <> 'valid' or public.num(nd->'amount') <= 0 then raise exception 'Data pembayaran pemasok tidak valid'; end if;
      if (select coalesce(sum(public.num(a->'amount')), 0) from jsonb_array_elements(coalesce(nd->'allocations', '[]'::jsonb)) a) <> public.num(nd->'amount') then
        raise exception 'Nominal pembayaran pemasok harus sama dengan total alokasinya'; end if;
    elsif od->>'status' = 'valid' and nd->>'status' = 'batal' and public.same_except(od, nd, cancel_keys) then perform public.need('trx.cancel');
    else raise exception 'Pembayaran pemasok tidak dapat diubah. Gunakan pembatalan.'; end if;
  when 'stockMoves' then
    if od is not null or nd is null then raise exception 'Mutasi stok tidak dapat diubah atau dihapus'; end if;
    if not (public.has_perm('invoice.issue') or public.has_perm('purchase.manage') or public.has_perm('stock.manage') or public.has_perm('trx.cancel') or public.has_perm('approve')) then
      raise exception 'Anda tidak memiliki hak akses mutasi stok'; end if;
  when 'stockAdjustments' then
    if od is not null or nd is null then raise exception 'Penyesuaian stok tidak dapat diubah atau dihapus'; end if;
    perform public.need('stock.manage');
  when 'journals' then
    if nd is null then raise exception 'Jurnal tidak dapat dihapus, gunakan pembatalan'; end if;
    if od is null then
      perform public.need('journal.manage');
      if nd->>'status' <> 'valid' then raise exception 'Status jurnal tidak valid'; end if;
    elsif od->>'status' = 'valid' and nd->>'status' = 'batal' and public.same_except(od, nd, cancel_keys) then perform public.need('trx.cancel');
    else raise exception 'Jurnal yang sudah dicatat tidak dapat diubah. Gunakan pembatalan.'; end if;
  when 'accounts' then perform public.need('journal.manage'); if nd is null then raise exception 'Akun tidak dapat dihapus'; end if;
  when 'companies', 'branches' then perform public.need('settings.manage'); if nd is null then raise exception 'Data tidak dapat dihapus, gunakan status Nonaktif'; end if;
  when 'users' then
    if nd is null or od is null then raise exception 'Akun dibuat/dihapus melalui menu Manajemen Pengguna'; end if;
    if i = auth.uid()::text and public.same_except(od, nd, array['lastLogin', 'pwChangedAt']) then null;
    else
      perform public.need('user.manage');
      if not public.same_except(od, nd, array['name', 'role', 'active', 'lastLogin', 'pwChangedAt', 'branchId']) then raise exception 'Kolom akun ini tidak dapat diubah'; end if;
      if i = auth.uid()::text and (nd->>'role' <> 'admin' or not (nd->>'active')::boolean) then raise exception 'Anda tidak dapat menonaktifkan/menurunkan akun Anda sendiri'; end if;
    end if;
  when 'invites', 'roles' then perform public.need('user.manage');
  when 'settings' then perform public.need('settings.manage'); if nd is null then raise exception 'Pengaturan tidak dapat dihapus'; end if;
  when 'kv' then
    if nd is null then raise exception 'Data sistem tidak dapat dihapus'; end if;
    if i = 'sequences' or i = 'counters' then
      if exists (select 1 from jsonb_each(coalesce(od->'v', '{}'::jsonb)) o where public.num(nd->'v'->o.key) < public.num(o.value)) then
        raise exception 'Nomor urut dokumen tidak boleh mundur'; end if;
    elsif i = 'usedNumbers' then
      if exists (select 1 from jsonb_array_elements_text(coalesce(od->'v', '[]'::jsonb)) o(n) where not (nd->'v' ? o.n)) then
        raise exception 'Nomor dokumen yang pernah terbit tidak boleh dihapus'; end if;
    elsif i = 'expenseCategories' then perform public.need('expense.record');
    elsif i = 'notifReads' then null;
    else raise exception 'Data sistem tidak dikenal'; end if;
  else raise exception 'Koleksi % tidak dikenal', c;
  end case;
end $$;

-- ---------- Pemeriksaan keutuhan keuangan (dijalankan setiap commit) ----------
create or replace function public.check_invariants() returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select n into r from (select doc->>'no' n from public.records
    where coll in ('invoices', 'payments', 'receipts', 'quotations', 'contracts', 'dunning', 'openingBalances', 'creditNotes', 'refunds', 'expenses', 'purchases', 'supplierPayments', 'stockAdjustments', 'journals') and coalesce(doc->>'no', '') <> '') x
    group by n having count(*) > 1 limit 1;
  if found then raise exception 'Nomor dokumen ganda: %', r.n; end if;

  select coalesce(doc->>'no', doc->>'draftNo', id) n, public.calc_total(doc) t, doc->'total' s into r from public.records
    where coll = 'invoices' and public.calc_total(doc) <> public.num(doc->'total') limit 1;
  if found then raise exception 'Total faktur % tidak sesuai perhitungan server (seharusnya %)', r.n, r.t; end if;

  select coalesce(doc->>'no', doc->>'draftNo', id) n, public.calc_total(doc) t into r from public.records
    where coll = 'purchases' and public.calc_total(doc) <> public.num(doc->'total') limit 1;
  if found then raise exception 'Total pembelian % tidak sesuai perhitungan server (seharusnya %)', r.n, r.t; end if;

  -- utang usaha: pembayaran pemasok hanya untuk pembelian yang diterima, pemasok sama, tidak melebihi nilainya
  select coalesce(pu.doc->>'no', a->>'purchaseId') n into r
    from public.records sp cross join lateral jsonb_array_elements(coalesce(sp.doc->'allocations', '[]'::jsonb)) a
    left join public.records pu on pu.coll = 'purchases' and pu.id = a->>'purchaseId'
    where sp.coll = 'supplierPayments' and sp.doc->>'status' <> 'batal'
      and (pu.id is null or pu.doc->>'status' <> 'diterima' or pu.doc->>'supplierId' <> sp.doc->>'supplierId' or public.num(a->'amount') <= 0) limit 1;
  if found then raise exception 'Pembayaran pemasok untuk % tidak valid (pembelian batal/tidak ada/pemasok berbeda)', r.n; end if;
  select pu.doc->>'no' n into r from public.records pu
    where pu.coll = 'purchases' and (select coalesce(sum(public.num(a->'amount')), 0) from public.records sp cross join lateral jsonb_array_elements(coalesce(sp.doc->'allocations', '[]'::jsonb)) a
      where sp.coll = 'supplierPayments' and sp.doc->>'status' <> 'batal' and a->>'purchaseId' = pu.id) > public.num(pu.doc->'total') limit 1;
  if found then raise exception 'Pembayaran ke pembelian % melebihi nilainya', r.n; end if;

  -- jurnal manual harus seimbang
  select j.doc->>'no' n into r from public.records j
    where j.coll = 'journals' and (select coalesce(sum(public.num(l->'debit')), 0) - coalesce(sum(public.num(l->'credit')), 0) from jsonb_array_elements(coalesce(j.doc->'lines', '[]'::jsonb)) l) <> 0 limit 1;
  if found then raise exception 'Jurnal % tidak seimbang', r.n; end if;

  drop table if exists _al;
  create temp table _al on commit drop as
    select a.id, a.doc->>'paymentId' pid, a.doc->>'targetType' tt, a.doc->>'targetId' tid, public.num(a.doc->'amount') amt,
           p.doc->>'customerId' pcust, coalesce(p.doc->>'status', '') pst, public.num(p.doc->'amount') pamt
    from public.records a left join public.records p on p.coll = 'payments' and p.id = a.doc->>'paymentId'
    where a.coll = 'allocations';

  select id into r from _al where pst = '' limit 1;
  if found then raise exception 'Alokasi % merujuk pembayaran yang tidak ada', r.id; end if;

  select pid into r from _al where pst <> 'batal' group by pid, pamt having sum(amt) > pamt limit 1;
  if found then raise exception 'Alokasi melebihi nominal pembayaran'; end if;

  -- target alokasi harus milik pelanggan yang sama & tidak dibayar melebihi nilainya
  select t.id, coalesce(t.doc->>'no', t.id) n into r from _al a
    join public.records t on t.coll = case a.tt when 'INV' then 'invoices' else 'openingBalances' end and t.id = a.tid
    where a.pst <> 'batal' and t.doc->>'customerId' <> a.pcust limit 1;
  if found then raise exception 'Alokasi ke % tidak sesuai pelanggan', r.n; end if;

  select a.tid into r from _al a where a.pst <> 'batal' and not exists (
    select 1 from public.records t where t.coll = case a.tt when 'INV' then 'invoices' else 'openingBalances' end and t.id = a.tid) limit 1;
  if found then raise exception 'Alokasi merujuk faktur/piutang yang tidak ada'; end if;

  select coalesce(t.doc->>'no', t.id) n into r from public.records t
    where t.coll = 'invoices' and t.doc->>'status' <> 'terbit'
      and exists (select 1 from _al a where a.tt = 'INV' and a.tid = t.id and a.pst <> 'batal') limit 1;
  if found then raise exception 'Faktur % memiliki pembayaran, batalkan/koreksi pembayarannya terlebih dahulu', r.n; end if;

  select n into r from (
    select coalesce(t.doc->>'no', t.id) n,
      case when t.coll = 'invoices' then public.num(t.doc->'total') else public.num(t.doc->'amount') end total,
      coalesce((select sum(a.amt) from _al a where a.tid = t.id and a.tt = case when t.coll = 'invoices' then 'INV' else 'OB' end and a.pst <> 'batal'), 0)
      + coalesce((select sum(public.num(c.doc->'amount')) from public.records c where c.coll = 'creditNotes' and c.doc->>'targetId' = t.id and coalesce(c.doc->>'status', 'valid') <> 'batal'), 0) paid
    from public.records t where t.coll in ('invoices', 'openingBalances')) x
  where paid > total limit 1;
  if found then raise exception 'Pembayaran/koreksi untuk % melebihi nilai tagihan', r.n; end if;

  select cust into r from (
    select p.doc->>'customerId' cust, sum(public.num(p.doc->'amount')) - coalesce(sum((select sum(a.amt) from _al a where a.pid = p.id)), 0) unalloc
    from public.records p where p.coll = 'payments' and p.doc->>'status' <> 'batal' group by 1) u
  where unalloc - coalesce((select sum(public.num(f.doc->'amount')) from public.records f where f.coll = 'refunds' and f.doc->>'customerId' = u.cust and coalesce(f.doc->>'status', 'valid') <> 'batal'), 0) < 0 limit 1;
  if found then raise exception 'Saldo kredit pelanggan tidak boleh negatif'; end if;

  -- rekonsiliasi bank: satu pembayaran hanya untuk satu baris mutasi, nominal sama, pembayaran masih berlaku
  select doc->>'paymentId' pid into r from public.records where coll = 'bankStatements' and coalesce(doc->>'paymentId', '') <> '' group by 1 having count(*) > 1 limit 1;
  if found then raise exception 'Satu pembayaran dicocokkan ke lebih dari satu baris mutasi bank'; end if;
  select l.id into r from public.records l left join public.records p on p.coll = 'payments' and p.id = l.doc->>'paymentId'
    where l.coll = 'bankStatements' and coalesce(l.doc->>'paymentId', '') <> ''
      and (p.id is null or p.doc->>'status' = 'batal' or public.num(p.doc->'amount') <> public.num(l.doc->'amount')) limit 1;
  if found then raise exception 'Pencocokan mutasi bank tidak valid (pembayaran batal/tidak ada/nominal berbeda)'; end if;
end $$;

-- ---------- Simpan perubahan (satu transaksi, terkunci, tervalidasi) ----------
create or replace function public.commit(p_base bigint, p_changes jsonb, p_action text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_ver bigint; v_me jsonb; ch jsonb; c text; i text; nd jsonb; od jsonb;
begin
  select version into v_ver from public.meta where k = 'main' for update;
  if v_ver <> p_base then raise exception 'VERSION_CONFLICT'; end if;
  if not public.is_active_user() then raise exception 'Akun Anda tidak aktif'; end if;
  if not public.aal_ok() then raise exception 'MFA_REQUIRED'; end if;
  if jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) = 0 then return v_ver; end if;
  if jsonb_array_length(p_changes) > 5000 then raise exception 'Perubahan terlalu banyak dalam satu kali simpan'; end if;
  v_me := public.me();
  for ch in select * from jsonb_array_elements(p_changes) loop
    c := ch->>'c'; i := ch->>'id'; nd := ch->'doc';
    if nd is not null and jsonb_typeof(nd) = 'null' then nd := null; end if;
    if c is null or i is null then raise exception 'Format perubahan tidak valid'; end if;
    select doc into od from public.records where coll = c and id = i;
    if od is null and nd is null then continue; end if;
    if c = 'products' and od is not null and not public.has_perm('cost.view') and nd is not null and not (nd ? 'cost') and (od ? 'cost') then
      nd := nd || jsonb_build_object('cost', od->'cost');
    end if;
    perform public.check_change(c, i, od, nd, v_me);
    if nd is null then delete from public.records where coll = c and id = i;
    else
      insert into public.records (coll, id, doc, updated_at, updated_by) values (c, i, nd, now(), auth.uid())
      on conflict (coll, id) do update set doc = excluded.doc, updated_at = now(), updated_by = auth.uid();
    end if;
  end loop;
  perform public.check_invariants();
  update public.meta set version = version + 1 where k = 'main' returning version into v_ver;
  insert into public.server_log (uid, username, action, changes) values (auth.uid(), v_me->>'username', p_action, p_changes);
  return v_ver;
end $$;

-- ---------- Inisialisasi database pertama kali (oleh administrator pertama) ----------
create or replace function public.init_db(p_state jsonb) returns bigint language plpgsql security definer set search_path = public as $$
declare v_ver bigint; kk text; v jsonb; e jsonb;
begin
  select version into v_ver from public.meta where k = 'main' for update;
  if (select initialized from public.meta where k = 'main') then raise exception 'Database sudah diinisialisasi'; end if;
  if coalesce(public.me()->>'role', '') <> 'admin' then raise exception 'Hanya administrator pertama yang dapat menyiapkan database'; end if;
  insert into public.records (coll, id, doc) values ('settings', 'main', p_state->'settings') on conflict (coll, id) do update set doc = excluded.doc;
  for kk, v in select * from jsonb_each(coalesce(p_state->'roles', '{}'::jsonb)) loop
    insert into public.records (coll, id, doc) values ('roles', kk, v) on conflict (coll, id) do update set doc = excluded.doc;
  end loop;
  foreach kk in array array['categories', 'bankAccounts', 'auditLogs'] loop
    for e in select * from jsonb_array_elements(coalesce(p_state->kk, '[]'::jsonb)) loop
      insert into public.records (coll, id, doc) values (kk, e->>'id', e) on conflict do nothing;
    end loop;
  end loop;
  foreach kk in array array['sequences', 'counters', 'usedNumbers', 'notifReads', 'expenseCategories'] loop
    if p_state ? kk then insert into public.records (coll, id, doc) values ('kv', kk, jsonb_build_object('v', p_state->kk)) on conflict (coll, id) do update set doc = excluded.doc; end if;
  end loop;
  update public.meta set initialized = true, version = version + 1 where k = 'main' returning version into v_ver;
  insert into public.server_log (uid, username, action) values (auth.uid(), public.me()->>'username', 'Inisialisasi database');
  return v_ver;
end $$;

-- ---------- Pemulihan / pengosongan data (hak "Cadangan database") ----------
create or replace function public.replace_state(p_state jsonb, p_note text default 'Pemulihan data') returns bigint language plpgsql security definer set search_path = public as $$
declare v_ver bigint; kk text; v jsonb; e jsonb;
begin
  select version into v_ver from public.meta where k = 'main' for update;
  if not public.is_active_user() or not public.has_perm('backup.manage') then raise exception 'Anda tidak memiliki hak akses cadangan database'; end if;
  if not public.aal_ok() then raise exception 'MFA_REQUIRED'; end if;
  insert into public.server_log (uid, username, action, changes)
    values (auth.uid(), public.me()->>'username', p_note || ' — salinan data sebelum dipulihkan',
            (select jsonb_agg(jsonb_build_object('c', coll, 'id', id, 'doc', doc)) from public.records where coll not in ('users', 'invites')));
  delete from public.records where coll not in ('users', 'invites');
  insert into public.records (coll, id, doc) values ('settings', 'main', p_state->'settings');
  for kk, v in select * from jsonb_each(coalesce(p_state->'roles', '{}'::jsonb)) loop insert into public.records (coll, id, doc) values ('roles', kk, v); end loop;
  foreach kk in array array['bankAccounts', 'customers', 'categories', 'products', 'contracts', 'quotations', 'invoices', 'payments', 'allocations', 'receipts',
    'openingBalances', 'creditNotes', 'refunds', 'expenses', 'recurring', 'dunning', 'auditLogs', 'notifLog', 'approvals', 'bankStatements', 'emailLog',
    'suppliers', 'purchases', 'supplierPayments', 'stockMoves', 'stockAdjustments', 'journals', 'accounts', 'companies', 'branches'] loop
    for e in select * from jsonb_array_elements(coalesce(p_state->kk, '[]'::jsonb)) loop
      insert into public.records (coll, id, doc) values (kk, e->>'id', e) on conflict (coll, id) do update set doc = excluded.doc;
    end loop;
  end loop;
  foreach kk in array array['sequences', 'counters', 'usedNumbers', 'notifReads', 'expenseCategories'] loop
    if p_state ? kk then insert into public.records (coll, id, doc) values ('kv', kk, jsonb_build_object('v', p_state->kk)); end if;
  end loop;
  perform public.check_invariants();
  update public.meta set version = version + 1, initialized = true where k = 'main' returning version into v_ver;
  return v_ver;
end $$;

-- ---------- Administrasi akun (tanpa perlu service key) ----------
create or replace function public.admin_set_password(p_uid uuid, p_password text) returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.has_perm('user.manage') or not public.aal_ok() then raise exception 'Anda tidak memiliki hak akses mengatur pengguna'; end if;
  if length(p_password) < 8 or p_password !~ '[A-Za-z]' or p_password !~ '[0-9]' then raise exception 'Kata sandi minimal 8 karakter dengan huruf dan angka'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now() where id = p_uid;
  insert into public.server_log (uid, username, action) values (auth.uid(), public.me()->>'username', 'Atur ulang kata sandi ' || p_uid);
end $$;

create or replace function public.admin_reset_mfa(p_uid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_perm('user.manage') or not public.aal_ok() then raise exception 'Anda tidak memiliki hak akses mengatur pengguna'; end if;
  delete from auth.mfa_factors where user_id = p_uid;
  insert into public.server_log (uid, username, action) values (auth.uid(), public.me()->>'username', 'Matikan 2FA ' || p_uid);
end $$;

create or replace function public.user_mfa_list() returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.has_perm('user.manage') then coalesce(jsonb_agg(distinct user_id::text), '[]'::jsonb) else '[]'::jsonb end
  from auth.mfa_factors where status = 'verified'
$$;

-- ---------- Akun baru: profil otomatis ----------
-- Pengguna pertama = administrator. Pengguna berikutnya aktif hanya jika diundang administrator.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare v_inv jsonb; v_role text := ''; v_active boolean := false; v_first boolean;
begin
  v_first := not exists (select 1 from public.records where coll = 'users');
  select doc into v_inv from public.records where coll = 'invites' and id = lower(new.email);
  if v_first then v_role := 'admin'; v_active := true;
  elsif v_inv is not null then v_role := v_inv->>'role'; v_active := true; delete from public.records where coll = 'invites' and id = lower(new.email);
  end if;
  insert into public.records (coll, id, doc) values ('users', new.id::text, jsonb_build_object(
    'id', new.id::text, 'email', lower(new.email),
    'username', lower(coalesce(v_inv->>'username', new.raw_user_meta_data->>'username', split_part(new.email, '@', 1))),
    'name', coalesce(v_inv->>'name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    'role', v_role, 'active', v_active, 'createdAt', now()));
  update public.meta set version = version + 1 where k = 'main';
  insert into public.server_log (uid, username, action) values (new.id, lower(new.email), case when v_active then 'Akun dibuat (' || v_role || ')' else 'Pendaftaran tanpa undangan (nonaktif)' end);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- Portal pelanggan (tanpa login, memakai tautan rahasia) ----------
create or replace function public.portal_view(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c jsonb; s jsonb; recs jsonb;
begin
  if length(coalesce(p_token, '')) < 20 then return null; end if;
  select doc into c from public.records where coll = 'customers' and doc->>'portalToken' = p_token and coalesce(doc->>'status', 'Aktif') = 'Aktif';
  if c is null then return null; end if;
  select doc into s from public.records where coll = 'settings' and id = 'main';
  select coalesce(jsonb_agg(x order by x->>'dueDate'), '[]'::jsonb) into recs from (
    select jsonb_build_object('no', coalesce(t.doc->>'no', '') || case when t.coll = 'openingBalances' and t.doc->>'oldInvoiceNo' is not null then ' (' || (t.doc->>'oldInvoiceNo') || ')' else '' end,
      'date', t.doc->>'date', 'dueDate', coalesce(t.doc->>'dueDate', t.doc->>'date'), 'period', t.doc->>'period',
      'total', case when t.coll = 'invoices' then public.num(t.doc->'total') else public.num(t.doc->'amount') end,
      'paid', coalesce((select sum(public.num(a.doc->'amount')) from public.records a join public.records p on p.coll = 'payments' and p.id = a.doc->>'paymentId' and p.doc->>'status' <> 'batal'
                         where a.coll = 'allocations' and a.doc->>'targetId' = t.id), 0)
            + coalesce((select sum(public.num(k.doc->'amount')) from public.records k where k.coll = 'creditNotes' and k.doc->>'targetId' = t.id and coalesce(k.doc->>'status', 'valid') <> 'batal'), 0)) x
    from public.records t
    where (t.coll = 'invoices' and t.doc->>'status' = 'terbit' or t.coll = 'openingBalances' and coalesce(t.doc->>'status', '') <> 'batal') and t.doc->>'customerId' = c->>'id') y;
  return jsonb_build_object('customer', jsonb_build_object('name', c->>'name', 'code', c->>'code', 'pic', c->>'pic'),
    'company', jsonb_build_object('name', s->'company'->>'name', 'phone', s->'company'->>'phone', 'email', s->'company'->>'email', 'whatsapp', s->'company'->>'whatsapp', 'logo', s->'company'->>'logo'),
    'banks', coalesce((select jsonb_agg(jsonb_build_object('bank', doc->>'bank', 'number', doc->>'number', 'holder', doc->>'holder')) from public.records where coll = 'bankAccounts' and (doc->>'active')::boolean and not coalesce((doc->>'cash')::boolean, false)), '[]'::jsonb),
    'items', recs, 'asOf', now());
end $$;

-- ---------- Hak eksekusi fungsi ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.app_status(), public.username_email(text), public.portal_view(text) to anon, authenticated;
grant execute on function public.state_version(), public.load_state(), public.commit(bigint, jsonb, text), public.init_db(jsonb), public.replace_state(jsonb, text),
  public.admin_set_password(uuid, text), public.admin_reset_mfa(uuid), public.user_mfa_list() to authenticated;
-- Fungsi email (dari email.sql) tetap bisa dipakai bila schema.sql dijalankan ulang
do $$ begin
  if to_regprocedure('public.email_send(text,jsonb,text)') is not null then
    grant execute on function public.email_send(text, jsonb, text), public.email_test(text), public.email_set_key(text), public.email_status() to authenticated;
  end if;
end $$;

-- ---------- Penyimpanan lampiran (Supabase Storage, privat) ----------
insert into storage.buckets (id, name, public, file_size_limit) values ('lampiran', 'lampiran', false, 5242880) on conflict (id) do nothing;
drop policy if exists "metha lampiran baca" on storage.objects;
drop policy if exists "metha lampiran unggah" on storage.objects;
create policy "metha lampiran baca" on storage.objects for select to authenticated using (bucket_id = 'lampiran' and public.is_active_user());
create policy "metha lampiran unggah" on storage.objects for insert to authenticated with check (bucket_id = 'lampiran' and public.is_active_user());
grant execute on function public.is_active_user() to authenticated;

-- ---------- Pembaruan data lama (aman dijalankan berulang) ----------
-- Hak "approve" (persetujuan direktur) untuk peran Administrator & Direktur
update public.records set doc = jsonb_set(doc, '{perms,approve}', 'true'::jsonb)
  where coll = 'roles' and id in ('admin', 'direktur') and not coalesce(doc->'perms' ? 'approve', false);
-- Hak pembelian, persediaan & akuntansi untuk Administrator, Direktur & Keuangan
do $$ declare pk text; begin
  foreach pk in array array['purchase.manage', 'purchase.pay', 'stock.manage', 'accounting.view', 'journal.manage'] loop
    update public.records set doc = jsonb_set(doc, array['perms', pk], 'true'::jsonb)
      where coll = 'roles' and id in ('admin', 'direktur', 'keuangan') and not coalesce(doc->'perms' ? pk, false);
    update public.records set doc = jsonb_set(doc, array['perms', pk], 'false'::jsonb)
      where coll = 'roles' and id not in ('admin', 'direktur', 'keuangan') and not coalesce(doc->'perms' ? pk, false);
  end loop;
end $$;
update public.meta set version = version + 1 where k = 'main';

-- Selesai. Database siap dipakai.
select 'Skrip METHA berhasil dijalankan' as hasil;
