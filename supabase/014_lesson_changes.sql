-- 014: «Τα μαθήματά μου» και αιτήματα αλλαγής ώρας από τον μαθητή.
-- Τρέξε το στο SQL Editor (ασφαλές να ξανατρέξει).
--
-- Ένα μάθημα «ανήκει» στον συνδεδεμένο χρήστη αν το έκλεισε ο ίδιος (user_id)
-- ή αν το πέρασε το admin με το email του (student_email = email του Google λογαριασμού του).

create or replace function public.my_email()
returns text language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.owns_lesson(p_user uuid, p_email text)
returns boolean language sql stable as $$
  -- coalesce: μια σύγκριση με NULL δεν πρέπει ποτέ να περνάει σαν «ναι»
  select coalesce(
    auth.uid() is not null
    and (coalesce(p_user = auth.uid(), false)
         or coalesce(public.my_email() <> '' and lower(p_email) = public.my_email(), false)),
    false)
$$;

-- Ελάχιστη προειδοποίηση για αλλαγή ώρας (η νέα ώρα πρέπει να είναι τουλάχιστον τόσο μπροστά)
create or replace function public.change_min_notice() returns interval language sql immutable as $$ select interval '12 hours' $$;

-- ───────── Πίνακας αιτημάτων αλλαγής ─────────
create table if not exists public.lesson_changes (
  id             uuid primary key default gen_random_uuid(),
  lesson_id      uuid not null references public.lessons(id) on delete cascade,
  requested_by   uuid references public.profiles(id) on delete set null,
  old_starts_at  timestamptz not null,
  old_ends_at    timestamptz not null,
  new_starts_at  timestamptz not null,
  new_ends_at    timestamptz not null,
  message        text,
  status         text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  admin_note     text,
  created_at     timestamptz not null default now(),
  decided_at     timestamptz
);
create unique index if not exists lesson_changes_one_pending on public.lesson_changes (lesson_id) where status = 'pending';
create index if not exists lesson_changes_status_idx on public.lesson_changes (status, created_at desc);

alter table public.lesson_changes enable row level security;
drop policy if exists lesson_changes_select on public.lesson_changes;
create policy lesson_changes_select on public.lesson_changes for select
  using (public.is_admin() or requested_by = auth.uid());
drop policy if exists lesson_changes_admin on public.lesson_changes;
create policy lesson_changes_admin on public.lesson_changes for all
  using (public.is_admin()) with check (public.is_admin());

-- ───────── Τα μαθήματά μου ─────────
drop function if exists public.my_lessons();
create or replace function public.my_lessons()
returns table (
  id uuid, starts_at timestamptz, ends_at timestamptz, status text, subject text, student_name text,
  change_id uuid, change_status text, change_starts_at timestamptz, change_ends_at timestamptz,
  change_message text, change_admin_note text, change_decided_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select l.id, l.starts_at, l.ends_at, l.status, l.subject, l.student_name,
         c.id, c.status, c.new_starts_at, c.new_ends_at, c.message, c.admin_note, c.decided_at
  from public.lessons l
  left join lateral (
    select * from public.lesson_changes c
     where c.lesson_id = l.id and (c.status = 'pending' or c.decided_at > now() - interval '7 days')
     order by (c.status = 'pending') desc, c.created_at desc limit 1
  ) c on true
  where l.kind = 'lesson'
    and public.owns_lesson(l.user_id, l.student_email)
    and l.ends_at > now() - interval '60 days'
    and (l.status in ('pending', 'booked', 'approved') or (l.status = 'cancelled' and l.starts_at > now() - interval '7 days'))
    and not coalesce(l.purge, false)
  order by l.starts_at
$$;
revoke all on function public.my_lessons() from public;
grant execute on function public.my_lessons() to authenticated;

-- ───────── Αίτημα αλλαγής ώρας ─────────
-- Ίδια διάρκεια με το αρχικό. Αν το μάθημα είναι ακόμα αίτημα (pending), αλλάζει απευθείας.
create or replace function public.request_lesson_change(p_lesson uuid, p_start timestamptz, p_message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  l public.lessons%rowtype;
  v_end timestamptz;
  v_id uuid;
begin
  select * into l from public.lessons where id = p_lesson for update;
  if not found or l.kind <> 'lesson' or not public.owns_lesson(l.user_id, l.student_email) then
    raise exception 'not_your_lesson';
  end if;
  if l.status not in ('pending', 'booked', 'approved') or l.starts_at <= now() then
    raise exception 'not_changeable';
  end if;
  if p_start < now() + public.change_min_notice() then
    raise exception 'too_soon';
  end if;
  v_end := p_start + (l.ends_at - l.starts_at);
  if p_start = l.starts_at then raise exception 'same_time'; end if;

  if exists (select 1 from public.lessons o
              where o.id <> l.id and o.status in ('booked', 'approved')
                and o.starts_at < v_end and o.ends_at > p_start)
     or exists (select 1 from public.external_busy e where e.starts_at < v_end and e.ends_at > p_start) then
    raise exception 'slot_taken';
  end if;

  -- Αίτημα που δεν έχει εγκριθεί ακόμα: απλά αλλάζει η ώρα του
  if l.status = 'pending' then
    update public.lessons set starts_at = p_start, ends_at = v_end,
           notes = concat_ws(E'\n', notes, nullif(trim(p_message), ''))
     where id = l.id;
    return null;
  end if;

  update public.lesson_changes set status = 'withdrawn', decided_at = now()
   where lesson_id = l.id and status = 'pending';
  insert into public.lesson_changes (lesson_id, requested_by, old_starts_at, old_ends_at, new_starts_at, new_ends_at, message)
  values (l.id, auth.uid(), l.starts_at, l.ends_at, p_start, v_end, nullif(trim(p_message), ''))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_lesson_change(uuid, timestamptz, text) from public;
grant execute on function public.request_lesson_change(uuid, timestamptz, text) to authenticated;

create or replace function public.withdraw_lesson_change(p_change uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.lesson_changes set status = 'withdrawn', decided_at = now()
   where id = p_change and requested_by = auth.uid() and status = 'pending';
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.withdraw_lesson_change(uuid) from public;
grant execute on function public.withdraw_lesson_change(uuid) to authenticated;

-- ───────── Απόφαση από το admin ─────────
-- Αποδοχή: το μάθημα μετακινείται (η βάση αρνείται αν η ώρα πιάστηκε στο μεταξύ) και το sync ενημερώνει το Google.
create or replace function public.decide_lesson_change(p_change uuid, p_accept boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c public.lesson_changes%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into c from public.lesson_changes where id = p_change and status = 'pending' for update;
  if not found then raise exception 'not_found'; end if;
  if p_accept then
    update public.lessons set starts_at = c.new_starts_at, ends_at = c.new_ends_at
     where id = c.lesson_id and status in ('pending', 'booked', 'approved');
    if not found then raise exception 'lesson_gone'; end if;
  end if;
  update public.lesson_changes
     set status = case when p_accept then 'accepted' else 'declined' end,
         admin_note = nullif(trim(p_note), ''), decided_at = now()
   where id = c.id;
end $$;
revoke all on function public.decide_lesson_change(uuid, boolean, text) from public;
grant execute on function public.decide_lesson_change(uuid, boolean, text) to authenticated;

-- ───────── Ακύρωση από τον μαθητή (κανόνας 48 ωρών), και για μαθήματα που πέρασε το admin με το email του ─────────
create or replace function public.cancel_my_lesson(lesson_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.lessons l
     set status = 'cancelled'
   where l.id = lesson_id
     and public.owns_lesson(l.user_id, l.student_email)
     and l.kind = 'lesson'
     and l.status in ('pending', 'booked', 'approved')
     and (l.status = 'pending' or l.starts_at >= now() + interval '48 hours');
  if not found then
    raise exception 'Cannot cancel: not your lesson or less than 48 hours ahead';
  end if;
  update public.lesson_changes set status = 'withdrawn', decided_at = now()
   where lesson_changes.lesson_id = cancel_my_lesson.lesson_id and status = 'pending';
end $$;
revoke all on function public.cancel_my_lesson(uuid) from public;
grant execute on function public.cancel_my_lesson(uuid) to authenticated;
