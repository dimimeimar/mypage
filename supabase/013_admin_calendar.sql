-- 013: Ημερολόγιο διαχείρισης, οριστική διαγραφή μαθήματος, σωστά στατιστικά.
-- Τρέξε το στο SQL Editor (ασφαλές να ξανατρέξει).

-- 1. Οριστική διαγραφή: το admin σημαδεύει purge = true (και status = cancelled ώστε η ώρα να ελευθερωθεί αμέσως).
--    Το gcal-sync σβήνει πρώτα το event από το Google Calendar και μετά τη γραμμή από τη βάση.
alter table public.lessons add column if not exists purge boolean not null default false;
create index if not exists lessons_purge_idx on public.lessons (purge) where purge;

-- 2. Στατιστικά: μόνο μαθήματα που έχουν ήδη γίνει (τελείωσαν πριν από τώρα).
--    Τα μελλοντικά μετράνε ξεχωριστά ως «προγραμματισμένα», ώστε να μη φαίνονται ώρες του 2027 σαν να έγιναν.
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  with allb as (
    select starts_at, ends_at, hours::numeric as hours
      from public.history_events where is_lesson
    union all
    select starts_at, ends_at, extract(epoch from (ends_at - starts_at)) / 3600
      from public.lessons where kind = 'lesson' and status = 'approved'
  ),
  done as (
    select starts_at at time zone 'Europe/Athens' as ts, hours from allb where ends_at <= now()
  ),
  ahead as (
    select hours from allb where ends_at > now()
  )
  select jsonb_build_object(
    'totals', (select jsonb_build_object('lessons', count(*), 'hours', round(coalesce(sum(hours), 0), 1)) from done),
    'upcoming', (select jsonb_build_object('lessons', count(*), 'hours', round(coalesce(sum(hours), 0), 1)) from ahead),
    'monthly', (select coalesce(jsonb_agg(x order by x.k), '[]'::jsonb) from (
        select to_char(ts, 'YYYY-MM') as k, count(*) as lessons, round(sum(hours), 1) as hours
        from done group by 1) x),
    'weekday', (select coalesce(jsonb_agg(x order by x.k), '[]'::jsonb) from (
        select extract(isodow from ts)::int as k, count(*) as lessons, round(sum(hours), 1) as hours
        from done group by 1) x),
    'hour', (select coalesce(jsonb_agg(x order by x.k), '[]'::jsonb) from (
        select extract(hour from ts)::int as k, count(*) as lessons
        from done group by 1) x)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_stats() from public;
grant execute on function public.admin_stats() to authenticated;
