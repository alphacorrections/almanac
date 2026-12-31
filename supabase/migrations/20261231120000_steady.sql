-- Keeps Almanac running when something around it doesn't.
-- Every step here is quick and gives up rather than waits: if a table is busy for more than 5 seconds, this change stops, nothing
-- is half done, and it can simply be run again.
set lock_timeout = '5s';
set statement_timeout = '60s';

-- 1. A journal page can be up to about 370 KB of writing and drawing (it was about 150 KB). "not valid" covers new rows straight
--    away without reading the old ones, so the table is only locked for a moment. The next file checks the old ones.
alter table public.items add constraint items_data_size check (pg_column_size(data) < 500000) not valid;
alter table public.items drop constraint if exists items_data_check;

-- 2. A reminder is claimed first and marked sent only once a phone was reached, so one that's interrupted isn't lost.
alter table public.nudges add column if not exists claimed_at timestamptz;

-- 3. When reminders last ran. The push function writes it every minute, and its health check reads it.
create table if not exists public.pulse (
  id        int primary key default 1 check (id = 1),
  ticked_at timestamptz not null default now(),
  due       int not null default 0,
  sent      int not null default 0
);
alter table public.pulse enable row level security;
revoke all on public.pulse from anon, authenticated;

-- 4. The every-minute job keeps a log line each time and never clears it: about 240 MB a year. Three days is plenty.
select cron.schedule('almanac-tidy', '23 9 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);

-- 5. The every-minute job waited 5 seconds for an answer. It now waits up to 50, so a slow push service doesn't cut it off.
select cron.schedule(
  'almanac-push',
  '* * * * *',
  $$select net.http_post(
      url := 'https://carftlszmgdytcpmyguh.supabase.co/functions/v1/push',
      body := '{"tick":true}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-almanac-tick', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'almanac_tick_key')),
      timeout_milliseconds := 50000
    )$$
);

reset lock_timeout;
reset statement_timeout;
