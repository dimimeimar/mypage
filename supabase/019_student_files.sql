-- 019: Αρχεία μαθητών (Supabase Storage).
-- Εσύ στέλνεις αρχεία σε μαθητές από τον admin. Ο μαθητής τα βλέπει στο «Τα μαθήματά μου»
-- και ανεβάζει τα δικά του (λύσεις ασκήσεων κ.λπ.). Κάθε αρχείο το βλέπουν μόνο ο μαθητής και εσύ.
-- Τρέχει μία φορά στο SQL Editor, μετά το 018. Ασφαλές να ξανατρέξει.
--
-- Όρια μαθητή: 20 MB ανά αρχείο, 150 MB συνολικά, 15 αρχεία ανά 24 ώρες.
-- Όρια admin: 25 MB ανά αρχείο (όριο του bucket). Επιτρεπτοί τύποι: βλ. public.file_ext_ok().

-- ───────── Bucket (ιδιωτικό) ─────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('student-files', 'student-files', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;

-- ───────── Πίνακας με τα στοιχεία κάθε αρχείου ─────────
-- path: <student_id>/from-teacher/<id>-<όνομα>  ή  <student_id>/from-student/<id>-<όνομα>
create table if not exists public.student_files (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles(id) on delete cascade,
  path        text not null unique,
  file_name   text not null check (char_length(file_name) between 1 and 160),
  size_bytes  bigint not null check (size_bytes > 0),
  mime        text,
  note        text check (note is null or char_length(note) <= 500),
  from_admin  boolean not null,
  uploaded_by uuid not null,
  batch_id    uuid,
  uploaded    boolean not null default false,
  seen_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists student_files_student_idx on public.student_files (student_id, created_at desc);
create index if not exists student_files_batch_idx on public.student_files (batch_id);

alter table public.student_files enable row level security;
drop policy if exists student_files_read on public.student_files;
create policy student_files_read on public.student_files for select
  using (public.is_admin() or student_id = auth.uid());
grant select on public.student_files to authenticated;
-- Εισαγωγή, αλλαγή και διαγραφή μόνο μέσα από τις συναρτήσεις παρακάτω.

create or replace function public.file_ext_ok(p_name text)
returns boolean language sql immutable as $$
  select lower(coalesce(substring(p_name from '\.([A-Za-z0-9]{1,8})$'), '')) = any (array[
    'pdf','doc','docx','odt','rtf','txt','md','csv','xls','xlsx','ods','ppt','pptx','odp',
    'png','jpg','jpeg','gif','webp','heic',
    'zip','rar','7z',
    'py','java','c','h','cpp','hpp','cs','js','jsx','ts','json','sql','ipynb','vhd','vhdl','lua','gd','xml','yaml','yml'
  ]);
$$;

-- ───────── Δικαιώματα στο Storage ─────────
drop policy if exists student_files_obj_read on storage.objects;
create policy student_files_obj_read on storage.objects for select to authenticated
  using (bucket_id = 'student-files' and (public.is_admin() or split_part(name, '/', 1) = auth.uid()::text));

drop policy if exists student_files_obj_insert on storage.objects;
create policy student_files_obj_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'student-files'
    and exists (
      select 1 from public.student_files f
       where f.path = storage.objects.name and f.uploaded_by = auth.uid()
         and not f.uploaded and f.created_at > now() - interval '1 hour'
    )
  );

drop policy if exists student_files_obj_delete on storage.objects;
create policy student_files_obj_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'student-files'
    and (public.is_admin() or (split_part(name, '/', 1) = auth.uid()::text and split_part(name, '/', 2) = 'from-student'))
  );

-- ───────── 1. Ξεκίνημα ανεβάσματος: ελέγχει όρια και δίνει τη διαδρομή ─────────
-- Ο admin δίνει p_student. Ο μαθητής αφήνει p_student κενό (ανεβάζει στον εαυτό του).
create or replace function public.begin_file_upload(p_student uuid, p_name text, p_size bigint, p_mime text, p_note text, p_batch uuid)
returns table (id uuid, path text) language plpgsql security definer set search_path = public as $$
declare
  me       uuid := auth.uid();
  admin    boolean := public.is_admin();
  student  uuid := case when public.is_admin() then p_student else auth.uid() end;
  v_name   text := left(regexp_replace(btrim(coalesce(p_name, '')), '[/\\\x00-\x1f]', '_', 'g'), 160);
  v_safe   text;
  v_id     uuid := gen_random_uuid();
  v_path   text;
  used     bigint;
begin
  if me is null then raise exception 'login required'; end if;
  if student is null or not exists (select 1 from public.profiles where profiles.id = student) then raise exception 'unknown student'; end if;
  if v_name = '' or not public.file_ext_ok(v_name) then raise exception 'file_type'; end if;
  if p_size is null or p_size <= 0 or p_size > (case when admin then 26214400 else 20971520 end) then raise exception 'file_too_large'; end if;

  -- καθάρισμα από ανεβάσματα που δεν ολοκληρώθηκαν
  delete from public.student_files where not uploaded and created_at < now() - interval '1 day';

  if not admin then
    if (select count(*) from public.student_files f where f.uploaded_by = me and f.created_at > now() - interval '24 hours') >= 15 then
      raise exception 'daily_limit';
    end if;
    select coalesce(sum(f.size_bytes), 0) into used from public.student_files f
     where f.student_id = me and not f.from_admin and (f.uploaded or f.created_at > now() - interval '1 hour');
    if used + p_size > 157286400 then raise exception 'quota'; end if;
  end if;

  v_safe := regexp_replace(v_name, '[^A-Za-z0-9._-]+', '_', 'g');
  v_path := student::text || case when admin then '/from-teacher/' else '/from-student/' end || v_id::text || '-' || right(v_safe, 80);
  insert into public.student_files (id, student_id, path, file_name, size_bytes, mime, note, from_admin, uploaded_by, batch_id)
  values (v_id, student, v_path, v_name, p_size, left(p_mime, 120), nullif(left(btrim(coalesce(p_note, '')), 500), ''), admin, me, p_batch);
  return query select v_id, v_path;
end $$;
revoke all on function public.begin_file_upload(uuid, text, bigint, text, text, uuid) from public;
grant execute on function public.begin_file_upload(uuid, text, bigint, text, text, uuid) to authenticated;

-- ───────── 2. Ολοκλήρωση: επιβεβαιώνει ότι το αρχείο ανέβηκε, κρατά το πραγματικό μέγεθος ─────────
create or replace function public.finish_file_upload(p_id uuid)
returns void language plpgsql security definer set search_path = public, storage as $$
declare f public.student_files; real_size bigint;
begin
  select * into f from public.student_files where student_files.id = p_id and uploaded_by = auth.uid() and not uploaded;
  if not found then raise exception 'not found'; end if;
  select (o.metadata ->> 'size')::bigint into real_size from storage.objects o where o.bucket_id = 'student-files' and o.name = f.path;
  if real_size is null then raise exception 'not uploaded'; end if;
  update public.student_files set uploaded = true, size_bytes = greatest(real_size, 1) where student_files.id = p_id;
end $$;
revoke all on function public.finish_file_upload(uuid) from public;
grant execute on function public.finish_file_upload(uuid) to authenticated;

-- ───────── 3. Τέλος παρτίδας: ένα email για όλα τα αρχεία που ανέβηκαν μαζί ─────────
-- Μαθητής → email σε σένα. Admin → ένα email σε κάθε μαθητή της παρτίδας.
create or replace function public.files_done(p_batch uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare s uuid;
begin
  if auth.uid() is null or p_batch is null then return; end if;
  for s in select distinct student_id from public.student_files where batch_id = p_batch and uploaded and uploaded_by = auth.uid() loop
    perform private.notify(case when public.is_admin() then 'files_to_student' else 'files_from_student' end, p_batch::text || ':' || s::text);
  end loop;
end $$;
revoke all on function public.files_done(uuid) from public;
grant execute on function public.files_done(uuid) to authenticated;

-- ───────── Ο μαθητής άνοιξε ένα αρχείο που του έστειλες (για το σήμα «Νέο») ─────────
create or replace function public.mark_file_seen(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.student_files set seen_at = now()
   where id = p_id and student_id = auth.uid() and from_admin and seen_at is null;
$$;
revoke all on function public.mark_file_seen(uuid) from public;
grant execute on function public.mark_file_seen(uuid) to authenticated;

-- ───────── Διαγραφή (το αρχείο από το Storage το σβήνει πρώτα η σελίδα) ─────────
create or replace function public.delete_student_file(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.student_files
   where id = p_id and (public.is_admin() or (student_id = auth.uid() and not from_admin));
  if not found then raise exception 'not found'; end if;
end $$;
revoke all on function public.delete_student_file(uuid) from public;
grant execute on function public.delete_student_file(uuid) to authenticated;

-- ───────── Πόσο χώρο πιάνει ο καθένας (admin) ─────────
create or replace function public.admin_file_usage()
returns table (student_id uuid, files bigint, bytes bigint, from_student bigint, unseen bigint)
language sql stable security definer set search_path = public as $$
  select f.student_id, count(*), sum(f.size_bytes),
         count(*) filter (where not f.from_admin),
         count(*) filter (where f.from_admin and f.seen_at is null)
    from public.student_files f
   where f.uploaded and public.is_admin()
   group by f.student_id;
$$;
revoke all on function public.admin_file_usage() from public;
grant execute on function public.admin_file_usage() to authenticated;
