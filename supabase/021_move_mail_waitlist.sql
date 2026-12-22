-- 021: (Α) Email στον μαθητή όταν μετακινείς εσύ το μάθημά του, (Β) λίστα αναμονής για κλεισμένες ώρες.
-- Τρέχει μία φορά στο SQL Editor, μετά το 020. Ασφαλές να ξανατρέξει.

-- ═════════ Α. EMAIL ΟΤΑΝ ΜΕΤΑΚΙΝΕΙ ΤΟ ADMIN ═════════
-- Δεν φεύγει αμέσως: περιμένει 3 λεπτά ησυχίας. Έτσι πολλά συρσίματα γίνονται ένα email,
-- και αν πατήσεις «Αναίρεση» (γυρίσει στην αρχική ώρα) δεν φεύγει κανένα.
alter table public.lessons add column if not exists note_start timestamptz;
alter table public.lessons add column if not exists note_end   timestamptz;
alter table public.lessons add column if not exists note_at    timestamptz;
create index if not exists lessons_note_idx on public.lessons (note_at) where note_at is not null;

create or replace function private.track_admin_move() returns trigger
language plpgsql security definer set search_path = public, private as $$
begin
  if new.starts_at is not distinct from old.starts_at and new.ends_at is not distinct from old.ends_at then return new; end if;
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') or not public.is_admin()
     or coalesce(current_setting('app.skip_move_mail', true), '') = '1' then return new; end if;
  if new.kind <> 'lesson' or coalesce(new.student_email, '') = '' or new.status is distinct from old.status
     or new.status not in ('pending', 'booked', 'approved') or old.starts_at <= now() then return new; end if;

  new.note_start := coalesce(old.note_start, old.starts_at);
  new.note_end   := coalesce(old.note_end, old.ends_at);
  new.note_at    := now();
  if new.starts_at = new.note_start and new.ends_at = new.note_end then
    new.note_start := null; new.note_end := null; new.note_at := null;
  end if;
  return new;
end $$;
drop trigger if exists track_admin_move on public.lessons;
create trigger track_admin_move before update of starts_at, ends_at on public.lessons
  for each row execute function private.track_admin_move();

-- Η αποδοχή αιτήματος αλλαγής στέλνει ήδη δικό της email, οπότε δεν μετράει και ως μετακίνηση
create or replace function public.decide_lesson_change(p_change uuid, p_accept boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c public.lesson_changes%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into c from public.lesson_changes where id = p_change and status = 'pending' for update;
  if not found then raise exception 'not_found'; end if;
  if p_accept then
    perform set_config('app.skip_move_mail', '1', true);
    update public.lessons set starts_at = c.new_starts_at, ends_at = c.new_ends_at,
           note_start = null, note_end = null, note_at = null
     where id = c.lesson_id and status in ('pending', 'booked', 'approved');
    if not found then raise exception 'lesson_gone'; end if;
    perform set_config('app.skip_move_mail', '', true);
  end if;
  update public.lesson_changes
     set status = case when p_accept then 'accepted' else 'declined' end,
         admin_note = nullif(trim(p_note), ''), decided_at = now()
   where id = c.id;
end $$;
revoke all on function public.decide_lesson_change(uuid, boolean, text) from public;
grant execute on function public.decide_lesson_change(uuid, boolean, text) to authenticated;

-- ═════════ Β. ΛΙΣΤΑ ΑΝΑΜΟΝΗΣ ═════════
create table if not exists public.waitlist (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  free_since  timestamptz,               -- πρώτη φορά που βρέθηκε ελεύθερη
  notified_at timestamptz,
  ip_hash     text,
  created_at  timestamptz not null default now(),
  unique (email, starts_at)
);
create index if not exists waitlist_open_idx on public.waitlist (starts_at) where notified_at is null;
alter table public.waitlist enable row level security;
drop policy if exists waitlist_admin on public.waitlist;
create policy waitlist_admin on public.waitlist for select using (public.is_admin());
grant select on public.waitlist to authenticated;

create or replace function private.is_busy(p_start timestamptz, p_end timestamptz)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lessons l where l.status in ('booked', 'approved') and l.starts_at < p_end and l.ends_at > p_start)
      or exists (select 1 from public.external_busy e where e.starts_at < p_end and e.ends_at > p_start)
$$;

-- Δημόσιο (και χωρίς λογαριασμό). Όρια: 10 ανοιχτές ώρες ανά email, 15 εγγραφές τη μέρα ανά δίκτυο, 300 συνολικά.
create or replace function public.join_waitlist(p_start timestamptz, p_end timestamptz, p_email text)
returns void language plpgsql security definer set search_path = public, private as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_hash text; v_ip text;
begin
  if char_length(v_email) > 200 or v_email !~ '^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$' then raise exception 'bad_email'; end if;
  if p_start is null or p_end is null or p_end <= p_start or p_end - p_start > interval '12 hours'
     or p_start > now() + interval '400 days' then raise exception 'bad_slot'; end if;
  if p_start < now() + interval '3 hours' then raise exception 'too_soon'; end if;
  if not private.is_busy(p_start, p_end) then raise exception 'slot_free'; end if;

  begin
    v_ip := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  exception when others then v_ip := '';
  end;
  v_hash := md5('wait:' || coalesce(v_ip, ''));
  if (select count(*) from public.waitlist where email = v_email and notified_at is null and starts_at > now()) >= 10
     or (select count(*) from public.waitlist where ip_hash = v_hash and created_at > now() - interval '1 day') >= 15
     or (select count(*) from public.waitlist where created_at > now() - interval '1 day') >= 300 then
    raise exception 'rate_limit';
  end if;

  insert into public.waitlist (email, starts_at, ends_at, ip_hash) values (v_email, p_start, p_end, v_hash)
  on conflict (email, starts_at) do update set ends_at = excluded.ends_at, free_since = null, notified_at = null;
end $$;
revoke all on function public.join_waitlist(timestamptz, timestamptz, text) from public;
grant execute on function public.join_waitlist(timestamptz, timestamptz, text) to anon, authenticated;

-- ═════════ Ο ΕΛΕΓΧΟΣ ΚΑΘΕ 2 ΛΕΠΤΑ ═════════
create or replace function private.flush_notices() returns void
language plpgsql security definer set search_path = public, private as $$
declare r record;
begin
  -- Α. Μετακινήσεις σου που ησύχασαν
  for r in update public.lessons l set note_start = null, note_end = null, note_at = null
             from (select id, note_start as os, note_end as oe from public.lessons
                    where note_at is not null and note_at < now() - interval '3 minutes' for update skip locked) o
            where l.id = o.id
           returning l.id, o.os, o.oe, l.starts_at, l.ends_at, l.status
  loop
    if r.status in ('pending', 'booked', 'approved') and r.starts_at > now() then
      perform private.notify('lesson_moved_by_admin', concat_ws(':', r.id,
        extract(epoch from r.os)::bigint, extract(epoch from r.oe)::bigint,
        extract(epoch from r.starts_at)::bigint, extract(epoch from r.ends_at)::bigint));
    end if;
  end loop;

  -- Β. Αναμονή: κοιτάει αν η ώρα είναι ελεύθερη, όπως κι αν ελευθερώθηκε (ακύρωση, μετακίνηση, Google Calendar).
  -- Ειδοποιεί αφού μείνει ελεύθερη 4 λεπτά, ώστε ένα λάθος σου που αναιρείς να μη στείλει τίποτα.
  update public.waitlist w set free_since = case when private.is_busy(w.starts_at, w.ends_at) then null else coalesce(w.free_since, now()) end
   where w.notified_at is null and w.starts_at > now()
     and (w.free_since is null) = (not private.is_busy(w.starts_at, w.ends_at));
  for r in update public.waitlist w set notified_at = now()
            where w.notified_at is null and w.free_since < now() - interval '4 minutes' and w.starts_at > now() + interval '1 hour'
           returning w.id
  loop
    perform private.notify('slot_free', r.id::text || ':' || extract(epoch from now())::bigint);
  end loop;

  delete from public.waitlist where starts_at < now() - interval '1 day'; -- τα email δεν κρατιούνται
end $$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('site-notices', '*/2 * * * *', 'select private.flush_notices()');
  end if;
end $$;
