-- Η Ψηφιακή Γραμματεία: αποθήκευση και της απάντησης, και δικαίωμα διαγραφής για τον admin.
alter table public.assistant_log add column if not exists answer text;

drop policy if exists assistant_log_admin_delete on public.assistant_log;
create policy assistant_log_admin_delete on public.assistant_log for delete to authenticated using (public.is_admin());
