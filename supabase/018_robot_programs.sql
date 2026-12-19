-- 018: Loona Lab. Τα παιδιά αποθηκεύουν προγράμματα (blocks) με το μικρό τους όνομα, χωρίς λογαριασμό.
-- Μόνο ο admin τα βλέπει και τα σβήνει. Τρέχει μία φορά στο SQL Editor. Ασφαλές να ξανατρέξει.

create table if not exists public.robot_programs (
  id         uuid primary key default gen_random_uuid(),
  kid_name   text not null check (char_length(kid_name) between 1 and 40),
  title      text check (title is null or char_length(title) <= 60),
  program    jsonb not null,
  blocks     int not null default 0,
  ip_hash    text,
  created_at timestamptz not null default now()
);
create index if not exists robot_programs_created_idx on public.robot_programs (created_at desc);
create index if not exists robot_programs_ip_idx on public.robot_programs (ip_hash, created_at desc);

alter table public.robot_programs enable row level security;
drop policy if exists robot_programs_admin_read on public.robot_programs;
create policy robot_programs_admin_read on public.robot_programs for select using (public.is_admin());
drop policy if exists robot_programs_admin_delete on public.robot_programs;
create policy robot_programs_admin_delete on public.robot_programs for delete using (public.is_admin());
grant select, delete on public.robot_programs to authenticated;
-- Καμία πολιτική insert: η αποθήκευση γίνεται μόνο μέσα από τη συνάρτηση παρακάτω, που ελέγχει τα όρια.

-- Όρια: πρόγραμμα έως 100 KB και 400 blocks, 120 αποθηκεύσεις την ώρα ανά δίκτυο
-- (μια τάξη βγαίνει συνήθως από την ίδια IP) και 600 τη μέρα συνολικά.
create or replace function public.save_robot_program(p_name text, p_title text, p_program jsonb, p_blocks int)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_name  text := left(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'), 40);
  v_title text := nullif(left(regexp_replace(btrim(coalesce(p_title, '')), '\s+', ' ', 'g'), 60), '');
  v_ip    text;
  v_hash  text;
  v_id    uuid;
begin
  if v_name = '' or v_name !~ '[[:alpha:]]' then raise exception 'name required'; end if;
  if p_program is null or jsonb_typeof(p_program) <> 'object' then raise exception 'invalid program'; end if;
  if octet_length(p_program::text) > 100000 then raise exception 'program too large'; end if;
  if p_blocks is null or p_blocks < 1 or p_blocks > 400 then raise exception 'invalid program'; end if;

  begin
    v_ip := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  exception when others then v_ip := '';
  end;
  v_hash := md5('loona:' || coalesce(v_ip, ''));

  if (select count(*) from public.robot_programs where ip_hash = v_hash and created_at > now() - interval '1 hour') >= 120
     or (select count(*) from public.robot_programs where created_at > now() - interval '1 day') >= 600 then
    raise exception 'rate_limit';
  end if;

  insert into public.robot_programs (kid_name, title, program, blocks, ip_hash)
  values (v_name, v_title, p_program, p_blocks, v_hash)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.save_robot_program(text, text, jsonb, int) from public;
grant execute on function public.save_robot_program(text, text, jsonb, int) to anon, authenticated;
