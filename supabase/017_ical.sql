-- 017: Συνδρομή ημερολογίου (iCal) για τους μαθητές.
-- Κάθε μαθητής παίρνει έναν μυστικό σύνδεσμο. Το Google / Apple / Outlook Calendar τον διαβάζει
-- περιοδικά και δείχνει τα μαθήματά του, ενημερωμένα. Τρέχει μία φορά στο SQL Editor, μετά το 016.

alter table public.profiles add column if not exists ical_token uuid unique;

-- Ο συνδεδεμένος χρήστης παίρνει τον σύνδεσμό του (δημιουργείται την πρώτη φορά).
-- p_reset = true: νέος σύνδεσμος, ο παλιός σταματά να δουλεύει (αν τον μοιράστηκε κατά λάθος).
create or replace function public.my_ical_token(p_reset boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select ical_token into t from public.profiles where id = auth.uid();
  if t is null or p_reset then
    t := gen_random_uuid();
    update public.profiles set ical_token = t where id = auth.uid();
  end if;
  return t;
end $$;
revoke all on function public.my_ical_token(boolean) from public;
grant execute on function public.my_ical_token(boolean) to authenticated;

-- Τα μαθήματα για έναν σύνδεσμο. Μόνο η Edge Function «ical» (service role) την καλεί.
-- Ίδιος κανόνας ιδιοκτησίας με το «Τα μαθήματά μου»: ίδιος λογαριασμός ή ίδιο email.
create or replace function public.ical_feed(p_token uuid)
returns table (id uuid, starts_at timestamptz, ends_at timestamptz, status text, subject text, updated_at timestamptz, full_name text)
language sql stable security definer set search_path = public as $$
  select l.id, l.starts_at, l.ends_at, l.status, l.subject, l.updated_at, p.full_name
    from public.profiles p
    join public.lessons l
      on l.kind = 'lesson'
     and (l.user_id = p.id or (coalesce(p.email, '') <> '' and lower(l.student_email) = lower(p.email)))
   where p_token is not null and p.ical_token = p_token
     and l.status in ('pending', 'booked', 'approved')
     and not coalesce(l.purge, false)
     and l.ends_at > now() - interval '90 days'
     and l.starts_at < now() + interval '400 days'
   order by l.starts_at
$$;
revoke all on function public.ical_feed(uuid) from public, anon, authenticated;
grant execute on function public.ical_feed(uuid) to service_role;
