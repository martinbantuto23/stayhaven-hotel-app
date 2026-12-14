-- Enable the pg_cron extension in Supabase Dashboard > Database > Extensions,
-- then run this in SQL Editor AFTER workflow.sql.
-- Runs shortly after midnight UTC. Change schedule for your property timezone.
SELECT cron.schedule(
  'stayhaven-complete-bookings',
  '5 0 * * *',
  $$ SELECT public.archive_completed_bookings(); $$
);

-- Verify the job:
SELECT jobname, schedule, command FROM cron.job
WHERE jobname = 'stayhaven-complete-bookings';
