-- 020: Σωστή μηνιαία αναφορά, μετακίνηση μαθήματος από το ημερολόγιο, διορθώσεις ελέγχου.
-- Τρέχει μία φορά στο SQL Editor, μετά το 019. Ασφαλές να ξανατρέξει.
--
-- Α. Η αναφορά και τα στατιστικά μετράνε ΚΑΙ όσα γράφεις κατευθείαν στο Google Calendar
--    (πριν μετρούσαν μόνο κρατήσεις του site και το εισαγμένο ιστορικό).
-- Β. Όποιος μόλις έκλεισε (έως 15 λεπτά) μετακινεί μόνος του την κράτηση, και χωρίς λογαριασμό.
-- Γ. Έλεγχος: όρια στις δημόσιες κρατήσεις, προστασία εσωτερικών πεδίων, όχι παλιό πρόγραμμα δημόσια.

-- ═════════ Α. ΑΝΑΦΟΡΑ ═════════

-- Κλειδί ονόματος: «Δημήτρης κατς», «ΔΗΜΗΤΡΗΣ ΚΑΤΣ» και «δημήτρης κατσ » είναι ο ίδιος μαθητής
create or replace function public.report_key(p text)
returns text language sql immutable as $$
  select btrim(regexp_replace(
    translate(lower(translate(coalesce(p, ''),
        'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩΆΈΉΊΌΎΏΪΫ', 'αβγδεζηθικλμνξοπρστυφχψωαεηιουωιυ')),
      'άέήίόύώϊϋΐΰς', 'αεηιουωιυιυσ'),
    '\s+', ' ', 'g'));
$$;

-- Οι τιμές που έχεις ήδη γράψει περνάνε στο νέο κλειδί
insert into public.student_rates (student_key, rate, updated_at)
select distinct on (public.report_key(student_key)) public.report_key(student_key), rate, updated_at
  from public.student_rates where student_key <> '*' and public.report_key(student_key) <> student_key
 order by public.report_key(student_key), updated_at desc
on conflict (student_key) do nothing;
delete from public.student_rates where student_key <> '*' and public.report_key(student_key) <> student_key;

-- Τι έχεις πει εσύ για έναν τίτλο: δεν είναι μάθημα / είναι μάθημα / ανήκει σε άλλον μαθητή
create table if not exists public.report_titles (
  title_key  text primary key,
  is_lesson  boolean,
  merge_into text,
  updated_at timestamptz not null default now()
);
alter table public.report_titles enable row level security;
drop policy if exists report_titles_admin on public.report_titles;
create policy report_titles_admin on public.report_titles for all
  using (public.is_admin()) with check (public.is_admin());

-- Τίτλοι που εξ ορισμού δεν είναι μαθήματα (αλλάζει ανά τίτλο μέσα από την αναφορά)
create or replace function public.report_not_lesson(p_key text)
returns boolean language sql immutable as $$
  select p_key = '' or (' ' || p_key || ' ') ~
    '[ .,:-](closed|κλειστο|κλειστα|busy|airport|αεροδρομιο|flight|πτηση|ταξιδι|trip|anniversary|επετειοσ|birthday|γενεθλια|διακοπεσ|holiday|holidays|vacation|αργια|γιατροσ|οδοντιατροσ|doctor|dentist|δεη|κτεο|συνεργειο)[ .,:-]'
$$;

-- Όλα τα γεγονότα μιας περιόδου από τις τρεις πηγές, χωρίς διπλά.
create schema if not exists private;
create or replace function private.all_events(p_from timestamptz, p_to timestamptz)
returns table (k text, name text, email text, starts_at timestamptz, ends_at timestamptz, hours numeric, counts boolean, src text)
language sql stable security definer set search_path = public, private as $$
  with site as (
    select public.report_key(l.student_name) as tk, btrim(l.student_name) as name, l.student_email as email, l.starts_at, l.ends_at
      from public.lessons l
     where l.kind = 'lesson' and l.status in ('approved', 'booked') and not coalesce(l.purge, false)
       and l.starts_at >= p_from and l.starts_at < p_to
  ),
  google as (
    select distinct on (e.starts_at, public.report_key(e.title))
           public.report_key(e.title) as tk, btrim(coalesce(e.title, '')) as name, e.starts_at, e.ends_at
      from public.external_busy e
     where e.starts_at >= p_from and e.starts_at < p_to
       and not exists (select 1 from public.lessons s where s.kind = 'lesson' and s.status in ('approved', 'booked')
                        and s.starts_at = e.starts_at and s.ends_at = e.ends_at)
     order by e.starts_at, public.report_key(e.title), e.seen_at desc
  ),
  hist as (
    select public.report_key(h.title) as tk, btrim(h.title) as name, h.starts_at, h.ends_at, h.is_lesson
      from public.history_events h
     where h.starts_at >= p_from and h.starts_at < p_to
       and not exists (select 1 from public.lessons s where s.kind = 'lesson' and s.status in ('approved', 'booked')
                        and s.starts_at = h.starts_at and s.ends_at = h.ends_at)
       and not exists (select 1 from google g where g.starts_at = h.starts_at and g.tk = public.report_key(h.title))
  ),
  allb as (
    select tk, name, email, starts_at, ends_at, true as dflt, 'site' as src from site
    union all
    select g.tk, g.name, null, g.starts_at, g.ends_at, not public.report_not_lesson(g.tk), 'google' from google g
    union all
    select h.tk, h.name, null, h.starts_at, h.ends_at, h.is_lesson and not public.report_not_lesson(h.tk), 'history' from hist h
  )
  select coalesce(t.merge_into, a.tk), a.name, a.email, a.starts_at, a.ends_at,
         extract(epoch from (a.ends_at - a.starts_at))::numeric / 3600,
         coalesce(t.is_lesson, a.dflt), a.src
    from allb a left join public.report_titles t on t.title_key = a.tk
$$;
revoke all on function private.all_events(timestamptz, timestamptz) from public;

create or replace function public.admin_month_report(p_month date)
returns jsonb language plpgsql stable security definer set search_path = public, private as $$
declare
  m_from timestamptz := (date_trunc('month', p_month)::timestamp) at time zone 'Europe/Athens';
  m_to   timestamptz := ((date_trunc('month', p_month) + interval '1 month')::timestamp) at time zone 'Europe/Athens';
  r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  with ev as (select *, e.ends_at <= now() as done from private.all_events(m_from, m_to) e),
  per as (
    select k, counts,
           -- το όνομα που φαίνεται: του ίδιου του μαθητή (όχι του συγχωνευμένου τίτλου), με κεφαλαίο αρχικό αν υπάρχει
           (array_agg(name order by (public.report_key(name) = k) desc, (left(name, 1) <> lower(left(name, 1)) and name <> upper(name)) desc, starts_at desc))[1] as name,
           (array_agg(email order by starts_at desc) filter (where email is not null))[1] as email,
           array_agg(distinct public.report_key(name)) filter (where public.report_key(name) <> k) as merged,
           count(*) as lessons,
           round(sum(hours), 2) as hours,
           count(*) filter (where done) as lessons_done,
           round(coalesce(sum(hours) filter (where done), 0), 2) as hours_done,
           jsonb_agg(jsonb_build_object('start', starts_at, 'hours', round(hours, 2), 'done', done, 'title', name) order by starts_at) as items
      from ev group by k, counts
  )
  select jsonb_build_object(
    'month', to_char(p_month, 'YYYY-MM'),
    'default_rate', (select rate from public.student_rates where student_key = '*'),
    'students', coalesce((select jsonb_agg(jsonb_build_object(
        'key', p.k, 'name', p.name, 'email', p.email, 'merged', coalesce(to_jsonb(p.merged), '[]'::jsonb),
        'lessons', p.lessons, 'hours', p.hours, 'lessons_done', p.lessons_done, 'hours_done', p.hours_done,
        'rate', sr.rate, 'items', p.items) order by p.hours desc, p.name)
        from per p left join public.student_rates sr on sr.student_key = p.k where p.counts), '[]'::jsonb),
    'ignored', coalesce((select jsonb_agg(jsonb_build_object(
        'key', p.k, 'name', p.name, 'lessons', p.lessons, 'hours', p.hours) order by p.hours desc)
        from per p where not p.counts), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_month_report(date) from public;
grant execute on function public.admin_month_report(date) to authenticated;

-- «Δεν είναι μάθημα» / «Είναι μάθημα»
create or replace function public.report_set_lesson(p_key text, p_is_lesson boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.report_titles (title_key, is_lesson) values (p_key, p_is_lesson)
  on conflict (title_key) do update set is_lesson = excluded.is_lesson, updated_at = now();
  update public.report_titles set is_lesson = p_is_lesson, updated_at = now() where merge_into = p_key;
end $$;
revoke all on function public.report_set_lesson(text, boolean) from public;
grant execute on function public.report_set_lesson(text, boolean) to authenticated;

-- Συγχώνευση: ο τίτλος p_key μετράει στον μαθητή p_into. p_into null = χωρίζονται ξανά όσα είχαν ενωθεί στον p_key.
create or replace function public.report_merge(p_key text, p_into text)
returns void language plpgsql security definer set search_path = public as $$
declare target text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_into is null then
    update public.report_titles set merge_into = null, updated_at = now() where merge_into = p_key;
    return;
  end if;
  target := coalesce((select merge_into from public.report_titles where title_key = p_into), p_into);
  if target = p_key then raise exception 'same_student'; end if;
  insert into public.report_titles (title_key, merge_into) values (p_key, target)
  on conflict (title_key) do update set merge_into = excluded.merge_into, updated_at = now();
  update public.report_titles set merge_into = target, updated_at = now() where merge_into = p_key;
end $$;
revoke all on function public.report_merge(text, text) from public;
grant execute on function public.report_merge(text, text) to authenticated;

-- Στατιστικά από την ίδια πηγή με την αναφορά, ώστε να μη διαφωνούν ποτέ
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public, private as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  with allb as (
    select e.starts_at, e.ends_at, e.hours from private.all_events('2000-01-01', '2100-01-01') e where e.counts
  ),
  done as (select starts_at at time zone 'Europe/Athens' as ts, hours from allb where ends_at <= now()),
  ahead as (select hours from allb where ends_at > now())
  select jsonb_build_object(
    'totals', (select jsonb_build_object('lessons', count(*), 'hours', round(coalesce(sum(hours), 0), 1)) from done),
    'upcoming', (select jsonb_build_object('lessons', count(*), 'hours', round(coalesce(sum(hours), 0), 1)) from ahead),
    'monthly', (select coalesce(jsonb_agg(x order by x.k), '[]'::jsonb) from (
        select to_char(ts, 'YYYY-MM') as k, count(*) as lessons, round(sum(hours), 1) as hours from done group by 1) x),
    'weekday', (select coalesce(jsonb_agg(x order by x.k), '[]'::jsonb) from (
        select extract(isodow from ts)::int as k, count(*) as lessons, round(sum(hours), 1) as hours from done group by 1) x),
    'hour', (select coalesce(jsonb_agg(x order by x.k), '[]'::jsonb) from (
        select extract(hour from ts)::int as k, count(*) as lessons from done group by 1) x)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_stats() from public;
grant execute on function public.admin_stats() to authenticated;

-- ═════════ Β. ΜΕΤΑΚΙΝΗΣΗ ΑΠΟ ΤΟ ΗΜΕΡΟΛΟΓΙΟ ═════════

-- Η προηγούμενη ώρα, όταν τη μετακίνησε ο μαθητής (φαίνεται στο πρόγραμμα του admin)
alter table public.lessons add column if not exists moved_from timestamptz;

create or replace function public.recent_window() returns interval language sql immutable as $$ select interval '15 minutes' $$;

create or replace function public.slot_taken(p_lesson uuid, p_start timestamptz, p_end timestamptz)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lessons o where o.id <> p_lesson and o.status in ('booked', 'approved')
                  and o.starts_at < p_end and o.ends_at > p_start)
      or exists (select 1 from public.external_busy e where e.starts_at < p_end and e.ends_at > p_start)
$$;
revoke all on function public.slot_taken(uuid, timestamptz, timestamptz) from public, anon, authenticated;

-- Η μόλις γινόμενη κράτηση (έως 15 λεπτά): αλλάζει ώρα αμέσως, με το μυστικό token του browser που την έκανε
create or replace function public.move_recent_lesson(p_id uuid, p_token uuid, p_start timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare l public.lessons%rowtype; v_end timestamptz;
begin
  select * into l from public.lessons
   where id = p_id and cancel_token is not null and cancel_token = p_token and kind = 'lesson'
     and status in ('pending', 'booked', 'approved') and created_at > now() - public.recent_window()
   for update;
  if not found then raise exception 'window_closed'; end if;
  if p_start = l.starts_at then raise exception 'same_time'; end if;
  v_end := p_start + (l.ends_at - l.starts_at);
  -- Επιβεβαιωμένη άμεση κράτηση: ισχύει πάντα ο κανόνας των 48 ωρών
  if p_start <= now() or (l.status <> 'pending' and p_start < now() + interval '48 hours') then raise exception 'too_soon'; end if;
  if public.slot_taken(l.id, p_start, v_end) then raise exception 'slot_taken'; end if;
  update public.lessons set starts_at = p_start, ends_at = v_end, moved_from = coalesce(moved_from, l.starts_at) where id = l.id;
exception when exclusion_violation then raise exception 'slot_taken';
end $$;
revoke all on function public.move_recent_lesson(uuid, uuid, timestamptz) from public;
grant execute on function public.move_recent_lesson(uuid, uuid, timestamptz) to anon, authenticated;

-- Και η ακύρωση στα ίδια 15 λεπτά (ήταν 10)
create or replace function public.cancel_recent_lesson(p_id uuid, p_token uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.lessons set status = 'cancelled'
   where id = p_id and cancel_token is not null and cancel_token = p_token and kind = 'lesson'
     and status in ('pending', 'booked', 'approved') and created_at > now() - public.recent_window();
  if not found then raise exception 'cancel_window_closed'; end if;
end $$;
revoke all on function public.cancel_recent_lesson(uuid, uuid) from public;
grant execute on function public.cancel_recent_lesson(uuid, uuid) to anon, authenticated;

-- Ίδιο με το 014, και κρατά την προηγούμενη ώρα όταν ένα αίτημα που δεν έχει εγκριθεί αλλάζει απευθείας
create or replace function public.request_lesson_change(p_lesson uuid, p_start timestamptz, p_message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare l public.lessons%rowtype; v_end timestamptz; v_id uuid; v_msg text := left(nullif(trim(p_message), ''), 500);
begin
  select * into l from public.lessons where id = p_lesson for update;
  if not found or l.kind <> 'lesson' or not public.owns_lesson(l.user_id, l.student_email) then raise exception 'not_your_lesson'; end if;
  if l.status not in ('pending', 'booked', 'approved') or l.starts_at <= now() then raise exception 'not_changeable'; end if;
  if p_start < now() + public.change_min_notice() then raise exception 'too_soon'; end if;
  if p_start = l.starts_at then raise exception 'same_time'; end if;
  v_end := p_start + (l.ends_at - l.starts_at);
  if public.slot_taken(l.id, p_start, v_end) then raise exception 'slot_taken'; end if;

  if l.status = 'pending' then
    update public.lessons set starts_at = p_start, ends_at = v_end, moved_from = coalesce(moved_from, l.starts_at),
           notes = concat_ws(E'\n', notes, v_msg)
     where id = l.id;
    return null;
  end if;

  update public.lesson_changes set status = 'withdrawn', decided_at = now() where lesson_id = l.id and status = 'pending';
  insert into public.lesson_changes (lesson_id, requested_by, old_starts_at, old_ends_at, new_starts_at, new_ends_at, message)
  values (l.id, auth.uid(), l.starts_at, l.ends_at, p_start, v_end, v_msg)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_lesson_change(uuid, timestamptz, text) from public;
grant execute on function public.request_lesson_change(uuid, timestamptz, text) to authenticated;

-- Email σε σένα όταν ένας μαθητής μετακινεί μόνος του (πριν γινόταν σιωπηλά). Όχι όταν μετακινείς εσύ ή το Google sync.
create or replace function private.lessons_moved_mail() returns trigger
language plpgsql security definer set search_path = public, private as $$
begin
  if new.kind = 'lesson' and new.starts_at is distinct from old.starts_at
     and coalesce(auth.role(), '') in ('anon', 'authenticated') and not public.is_admin() then
    perform private.notify('lesson_moved_by_student',
      new.id::text || ':' || extract(epoch from old.starts_at)::bigint || ':' || extract(epoch from new.starts_at)::bigint);
  end if;
  return new;
exception when others then
  raise warning 'lessons_moved_mail failed: %', sqlerrm;
  return new;
end $$;
drop trigger if exists lessons_moved_mail on public.lessons;
create trigger lessons_moved_mail after update of starts_at on public.lessons
  for each row execute function private.lessons_moved_mail();

-- ═════════ Γ. ΔΙΟΡΘΩΣΕΙΣ ΕΛΕΓΧΟΥ ═════════

-- Η κράτηση είναι δημόσια (χωρίς λογαριασμό) και στέλνει email. Εδώ μπαίνουν όρια και
-- καθαρίζονται τα εσωτερικά πεδία, ώστε κανείς να μη στέλνει μαζικά email ή να πειράζει το Google Calendar.
create or replace function private.guard_booking() returns trigger
language plpgsql security definer set search_path = public, private as $$
begin
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') or public.is_admin() then return new; end if;

  new.gcal_event_id := null; new.gcal_synced_at := null; new.gcal_synced_start := null; new.gcal_synced_end := null;
  new.purge := false; new.moved_from := null; new.created_at := now();
  if new.series_id is not null and (auth.uid() is null or exists (
       select 1 from public.lessons s where s.series_id = new.series_id and s.user_id is distinct from auth.uid())) then
    new.series_id := null;
  end if;
  new.student_name := left(btrim(new.student_name), 120);
  new.student_email := left(lower(btrim(new.student_email)), 200);
  new.notes := left(new.notes, 2000);

  if new.ends_at - new.starts_at < interval '30 minutes' or new.ends_at - new.starts_at > interval '4 hours'
     or new.starts_at > now() + interval '400 days' then
    raise exception 'bad_duration';
  end if;

  if new.series_id is null then
    if (select count(*) from public.lessons l where l.created_at > now() - interval '24 hours' and l.series_id is null
          and (l.student_email = new.student_email or (auth.uid() is not null and l.user_id = auth.uid()))) >= 15
       or (auth.uid() is null and (select count(*) from public.lessons l
             where l.created_at > now() - interval '1 hour' and l.user_id is null and l.cancel_token is not null) >= 30) then
      raise exception 'rate_limit';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_booking on public.lessons;
create trigger guard_booking before insert on public.lessons
  for each row execute function private.guard_booking();

-- Το Google πρόγραμμα κρατιέται πλέον μόνιμα για την αναφορά, οπότε το δημόσιο ημερολόγιο
-- δείχνει το πολύ 15 μέρες πίσω, ό,τι κι αν ζητήσει κανείς.
create or replace function public.public_busy(from_ts timestamptz, to_ts timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz, status text, title text)
language sql stable security definer set search_path = public as $$
  select l.starts_at, l.ends_at,
         case l.status when 'pending' then 'pending' else 'busy' end,
         case l.status when 'pending' then null else coalesce(l.student_name, l.subject) end
  from public.lessons l
  where l.starts_at < to_ts and l.ends_at > greatest(from_ts, now() - interval '15 days')
    and l.status in ('pending', 'booked', 'approved')
  union all
  select e.starts_at, e.ends_at, 'busy', e.title
  from public.external_busy e
  where e.starts_at < to_ts and e.ends_at > greatest(from_ts, now() - interval '15 days')
$$;
revoke all on function public.public_busy(timestamptz, timestamptz) from public;
grant execute on function public.public_busy(timestamptz, timestamptz) to anon, authenticated;
