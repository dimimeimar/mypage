-- Λογαριασμοί και παράθυρο μετανοίας. Τρέξε το στο SQL Editor (μετά το 009).

-- 1) Ακύρωση ΤΗΣ ΜΟΛΙΣ ΚΡΑΤΗΣΗΣ μέσα σε 10 λεπτά, για οποιονδήποτε (και χωρίς login).
--    Ο κάτοχος της κράτησης κρατά ένα μυστικό token (το φτιάχνει ο browser του και το στέλνει μαζί με την κράτηση).
alter table public.lessons add column if not exists cancel_token uuid;

create or replace function public.cancel_recent_lesson(p_id uuid, p_token uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.lessons
     set status = 'cancelled'
   where id = p_id
     and cancel_token is not null and cancel_token = p_token
     and kind = 'lesson'
     and status in ('pending','booked','approved')
     and created_at > now() - interval '10 minutes';
  if not found then
    raise exception 'cancel_window_closed';
  end if;
end $$;
revoke all on function public.cancel_recent_lesson(uuid, uuid) from public;
grant execute on function public.cancel_recent_lesson(uuid, uuid) to anon, authenticated;

-- 2) Λίστα χρηστών για το admin: συνδεδεμένοι + whitelisted που δεν έχουν συνδεθεί ακόμα, με στατιστικά μαθημάτων.
--    Επιστρέφει κενό σε όποιον δεν είναι admin.
create or replace function public.admin_users()
returns table (
  id uuid, email text, full_name text, role text, can_book_direct boolean,
  whitelisted boolean, note text, signed_in boolean,
  created_at timestamptz, last_sign_in_at timestamptz,
  lessons_total int, hours numeric, upcoming int, last_lesson_at timestamptz
)
language sql stable security definer set search_path = public as $$
  with people as (
    select p.id as pid, lower(p.email) as pemail, p.full_name as pname, p.role as prole,
           p.can_book_direct as pdirect, p.created_at as pcreated
      from public.profiles p
    union all
    select null::uuid, lower(w.email), null, 'student', true, w.created_at
      from public.whitelist_emails w
     where not exists (select 1 from public.profiles p where lower(p.email) = lower(w.email))
  )
  select pe.pid, pe.pemail, pe.pname, pe.prole, pe.pdirect,
         exists (select 1 from public.whitelist_emails w where lower(w.email) = pe.pemail),
         (select w.note from public.whitelist_emails w where lower(w.email) = pe.pemail limit 1),
         pe.pid is not null,
         pe.pcreated,
         (select u.last_sign_in_at from auth.users u where u.id = pe.pid),
         s.total, s.hrs, s.upc, s.last_at
    from people pe
    left join lateral (
      select count(*)::int as total,
             coalesce(round(sum(extract(epoch from (l.ends_at - l.starts_at)) / 3600)::numeric, 1), 0) as hrs,
             (count(*) filter (where l.starts_at > now()))::int as upc,
             max(l.starts_at) as last_at
        from public.lessons l
       where l.kind = 'lesson' and l.status in ('approved','booked')
         and (l.user_id = pe.pid or lower(l.student_email) = pe.pemail)
    ) s on true
   where public.is_admin();
$$;
revoke all on function public.admin_users() from public;
grant execute on function public.admin_users() to authenticated;
