-- Διάγνωση: τι έγινε με ένα μάθημα. Άλλαξε το όνομα στο like.
select id, student_name, status, starts_at, created_at, gcal_event_id, gcal_synced_at
from public.lessons
where student_name ilike '%κατερίν%' and starts_at >= '2026-12-01' and starts_at < '2026-12-08'
order by starts_at;

-- Εγκεκριμένα που ΔΕΝ έχουν περάσει ακόμα στο Google
select id, student_name, starts_at, created_at
from public.lessons
where status = 'approved' and gcal_event_id is null and ends_at > now()
order by starts_at;

-- Τελευταίες εκτελέσεις του sync (cron)
select r.start_time, r.status, r.return_message
from cron.job_run_details r join cron.job j using (jobid)
order by r.start_time desc limit 10;
