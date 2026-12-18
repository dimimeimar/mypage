-- 015: Email από το Gmail σου (μέσω της function send-email) και εβδομαδιαίες σειρές μαθημάτων.
-- Τρέξε το στο SQL Editor (ασφαλές να ξανατρέξει). Θέλει πρώτα τα 013 και 014.
--
-- ΜΕΤΑ το τρέξιμο, μία φορά, βάλε το ίδιο μυστικό με το SYNC_SECRET της function (όχι σε αρχείο, μόνο στο SQL Editor):
--   update private.settings set value = 'ΤΟ_SYNC_SECRET_ΣΟΥ' where key = 'sync_secret';

create extension if not exists pg_net;

-- ───────── Ρυθμίσεις που διαβάζει μόνο η βάση (το schema private δεν βγαίνει στο API) ─────────
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.settings (key text primary key, value text not null);
insert into private.settings (key, value) values
  ('functions_url', 'https://zmcoilcrhzhxnancbitm.supabase.co/functions/v1'),
  ('sync_secret', 'CHANGE_ME')
on conflict (key) do nothing;

-- ───────── Ημερολόγιο αποστολών: κάθε email φεύγει μία φορά ─────────
create table if not exists public.email_log (
  id         bigint generated always as identity primary key,
  kind       text not null,
  ref        text not null,
  recipient  text not null,
  created_at timestamptz not null default now(),
  error      text,
  unique (kind, ref, recipient)
);
alter table public.email_log enable row level security;
drop policy if exists email_log_admin on public.email_log;
create policy email_log_admin on public.email_log for select using (public.is_admin());

-- Στέλνει «κάτι συνέβη» στη function. Ποτέ δεν αφήνει να αποτύχει η ίδια η κράτηση αν κάτι πάει στραβά εδώ.
-- Το pg_net στέλνει μόνο αφού ολοκληρωθεί επιτυχώς η συναλλαγή.
create or replace function private.notify(p_kind text, p_ref text)
returns void language plpgsql security definer set search_path = public, private as $$
declare v_url text; v_secret text;
begin
  select value into v_url from private.settings where key = 'functions_url';
  select value into v_secret from private.settings where key = 'sync_secret';
  if v_url is null or v_secret is null or v_secret = 'CHANGE_ME' then return; end if;
  perform net.http_post(
    url := v_url || '/send-email',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', v_secret),
    body := jsonb_build_object('kind', p_kind, 'ref', p_ref)
  );
exception when others then
  raise warning 'notify % % failed: %', p_kind, p_ref, sqlerrm;
end $$;

-- Ένα email ανά σειρά (όχι ένα ανά εβδομάδα) μέσα στην ίδια συναλλαγή
create or replace function private.notify_once(p_kind text, p_ref text)
returns void language plpgsql security definer set search_path = public, private as $$
declare k text := 'app.n_' || md5(p_kind || p_ref);
begin
  if current_setting(k, true) = '1' then return; end if;
  perform set_config(k, '1', true);
  perform private.notify(p_kind, p_ref);
exception when others then
  raise warning 'notify_once % % failed: %', p_kind, p_ref, sqlerrm;
end $$;

-- ───────── Σειρές ─────────
alter table public.lessons add column if not exists series_id uuid;
create index if not exists lessons_series_idx on public.lessons (series_id) where series_id is not null;

-- ───────── Triggers: τι στέλνεται και πότε ─────────
-- Από το admin (εσύ) δεν σου στέλνει τίποτα για δικές σου ενέργειες· στέλνει στον μαθητή.
-- Από το gcal-sync (αλλαγές που έκανες στο Google) δεν στέλνει τίποτα.
create or replace function private.lessons_mail() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare
  admin_act boolean := public.is_admin();
  -- Μαθητής/επισκέπτης/admin από το site: anon ή authenticated. Οτιδήποτε άλλο (gcal-sync, SQL Editor): σιωπή.
  system_act boolean := coalesce(auth.role(), '') not in ('anon', 'authenticated');
  ref text := coalesce(new.series_id::text, new.id::text);
  series boolean := new.series_id is not null;
begin
  if new.kind <> 'lesson' or system_act then return new; end if;

  if tg_op = 'INSERT' then
    if not admin_act and new.status in ('pending', 'booked', 'approved') then
      perform private.notify_once(case when series then 'series_created' else 'lesson_created' end, ref);
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if admin_act and old.status in ('pending', 'booked') and new.status = 'approved' then
      perform private.notify_once(case when series then 'series_approved' else 'lesson_approved' end, ref);
    elsif admin_act and old.status = 'pending' and new.status = 'rejected' then
      perform private.notify_once(case when series then 'series_rejected' else 'lesson_rejected' end, ref);
    elsif new.status = 'cancelled' and old.status in ('pending', 'booked', 'approved') and not coalesce(new.purge, false) then
      if admin_act then
        perform private.notify('lesson_cancelled_by_admin', new.id::text);
      else
        perform private.notify('lesson_cancelled_by_student', new.id::text);
      end if;
    end if;
  end if;
  return new;
exception when others then
  raise warning 'lessons_mail failed: %', sqlerrm;
  return new;
end $$;

drop trigger if exists lessons_mail on public.lessons;
create trigger lessons_mail after insert or update of status on public.lessons
  for each row execute function private.lessons_mail();

create or replace function private.changes_mail() returns trigger
language plpgsql security definer set search_path = public, private as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform private.notify('change_requested', new.id::text);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status in ('accepted', 'declined') then
    perform private.notify('change_decided', new.id::text);
  end if;
  return new;
exception when others then
  raise warning 'changes_mail failed: %', sqlerrm;
  return new;
end $$;

drop trigger if exists changes_mail on public.lesson_changes;
create trigger changes_mail after insert or update of status on public.lesson_changes
  for each row execute function private.changes_mail();

-- ───────── Κράτηση σειράς από μαθητή: κάθε εβδομάδα, ίδια μέρα και ώρα ─────────
-- Μόνο για συνδεδεμένους. Κλείνει όσες εβδομάδες είναι ελεύθερες και επιστρέφει ποιες δεν μπήκαν.
-- Άμεση έγκριση (approved) μόνο για μαθητές με δικαίωμα άμεσης κράτησης και για ώρες ≥48 ώρες μπροστά.
create or replace function public.book_series(
  p_start timestamptz, p_minutes int, p_weeks int,
  p_name text, p_email text, p_notes text default null
)
returns table (starts_at timestamptz, ok boolean, reason text)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_direct boolean;
  v_series uuid := gen_random_uuid();
  v_open int;
  i int;
  s timestamptz;
  e timestamptz;
begin
  if v_uid is null then raise exception 'login_required'; end if;
  if p_weeks < 2 or p_weeks > 26 then raise exception 'bad_weeks'; end if;
  if p_minutes < 30 or p_minutes > 240 then raise exception 'bad_duration'; end if;
  if p_start <= now() then raise exception 'past'; end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_email), '') = '' then raise exception 'missing_fields'; end if;

  -- Δικλείδα κατάχρησης: όχι πάνω από 60 μελλοντικά αιτήματα σε αναμονή ανά λογαριασμό
  select count(*) into v_open from public.lessons l
   where l.user_id = v_uid and l.status = 'pending' and l.starts_at > now();
  if v_open + p_weeks > 60 then raise exception 'too_many_pending'; end if;

  select coalesce(p.can_book_direct, false) into v_direct from public.profiles p where p.id = v_uid;

  for i in 0 .. p_weeks - 1 loop
    -- Ίδια τοπική ώρα κάθε εβδομάδα, και όταν αλλάζει η θερινή ώρα
    s := ((p_start at time zone 'Europe/Athens') + make_interval(weeks => i)) at time zone 'Europe/Athens';
    e := s + make_interval(mins => p_minutes);
    if exists (select 1 from public.lessons o where o.status in ('booked', 'approved') and o.starts_at < e and o.ends_at > s)
       or exists (select 1 from public.external_busy x where x.starts_at < e and x.ends_at > s) then
      starts_at := s; ok := false; reason := 'slot_taken'; return next;
      continue;
    end if;
    begin
      insert into public.lessons (kind, status, user_id, series_id, student_name, student_email, notes, starts_at, ends_at)
      values ('lesson',
              case when v_direct and s >= now() + interval '48 hours' then 'approved' else 'pending' end,
              v_uid, v_series, trim(p_name), lower(trim(p_email)), nullif(trim(p_notes), ''), s, e);
      starts_at := s; ok := true; reason := null; return next;
    exception when exclusion_violation then
      starts_at := s; ok := false; reason := 'slot_taken'; return next;
    end;
  end loop;
end $$;
revoke all on function public.book_series(timestamptz, int, int, text, text, text) from public;
grant execute on function public.book_series(timestamptz, int, int, text, text, text) to authenticated;
