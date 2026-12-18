-- 016: Μηνιαία αναφορά (μόνο admin): ώρες και έσοδα ανά μαθητή για έναν μήνα.
-- Τρέχει μία φορά στο SQL Editor, μετά το 015. Ασφαλές να ξανατρέξει.

-- Τιμή ανά ώρα για κάθε μαθητή. Κλειδί: το όνομα όπως εμφανίζεται στο μάθημα, σε πεζά χωρίς κενά στις άκρες.
-- Η γραμμή με key '*' είναι η προεπιλεγμένη τιμή για όσους δεν έχουν δική τους.
create table if not exists public.student_rates (
  student_key text primary key,
  rate        numeric(8,2) not null check (rate >= 0),
  updated_at  timestamptz not null default now()
);
alter table public.student_rates enable row level security;
drop policy if exists student_rates_admin on public.student_rates;
create policy student_rates_admin on public.student_rates for all
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.report_key(p text)
returns text language sql immutable as $$
  select lower(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'));
$$;

-- p_month: οποιαδήποτε μέρα του μήνα. Ώρα Ελλάδας.
-- Μετράει τα μαθήματα του site (approved/booked) και το εισαγμένο ιστορικό από το Google Calendar.
-- Κάθε μάθημα έχει done = true αν έχει ήδη τελειώσει.
create or replace function public.admin_month_report(p_month date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  m_from timestamptz := (date_trunc('month', p_month)::timestamp) at time zone 'Europe/Athens';
  m_to   timestamptz := ((date_trunc('month', p_month) + interval '1 month')::timestamp) at time zone 'Europe/Athens';
  def    numeric := (select rate from public.student_rates where student_key = '*');
  r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  with items as (
    select public.report_key(student_name) as k, btrim(student_name) as name, student_email as email,
           starts_at, extract(epoch from (ends_at - starts_at)) / 3600 as hours, ends_at <= now() as done
      from public.lessons
     where kind = 'lesson' and status in ('approved', 'booked')
       and starts_at >= m_from and starts_at < m_to
    union all
    select public.report_key(coalesce(nullif(student_guess, ''), title)), btrim(coalesce(nullif(student_guess, ''), title)), null,
           starts_at, hours, ends_at <= now()
      from public.history_events
     where is_lesson and starts_at >= m_from and starts_at < m_to
  ),
  per as (
    select k,
           (array_agg(name order by (name <> lower(name)) desc, starts_at desc))[1] as name,
           (array_agg(email order by starts_at desc) filter (where email is not null))[1] as email,
           count(*) as lessons,
           round(sum(hours)::numeric, 2) as hours,
           count(*) filter (where done) as lessons_done,
           round(coalesce(sum(hours) filter (where done), 0)::numeric, 2) as hours_done,
           jsonb_agg(jsonb_build_object('start', starts_at, 'hours', round(hours::numeric, 2), 'done', done) order by starts_at) as items
      from items group by k
  )
  select jsonb_build_object(
    'month', to_char(date_trunc('month', p_month), 'YYYY-MM'),
    'default_rate', def,
    'students', coalesce(jsonb_agg(jsonb_build_object(
        'key', p.k, 'name', p.name, 'email', p.email,
        'lessons', p.lessons, 'hours', p.hours,
        'lessons_done', p.lessons_done, 'hours_done', p.hours_done,
        'rate', sr.rate, 'items', p.items) order by p.hours desc, p.name), '[]'::jsonb)
  ) into r
  from per p left join public.student_rates sr on sr.student_key = p.k;
  return r;
end $$;
revoke all on function public.admin_month_report(date) from public;
grant execute on function public.admin_month_report(date) to authenticated;

-- Αποθήκευση τιμής (null = διαγραφή, ο μαθητής παίρνει την προεπιλεγμένη)
create or replace function public.set_student_rate(p_key text, p_rate numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_key is null or p_key = '' then raise exception 'key required'; end if;
  if p_rate is null then
    delete from public.student_rates where student_key = p_key;
  else
    insert into public.student_rates (student_key, rate) values (p_key, p_rate)
    on conflict (student_key) do update set rate = excluded.rate, updated_at = now();
  end if;
end $$;
revoke all on function public.set_student_rate(text, numeric) from public;
grant execute on function public.set_student_rate(text, numeric) to authenticated;
