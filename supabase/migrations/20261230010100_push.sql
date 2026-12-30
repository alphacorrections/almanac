-- Reminders (push notifications).
-- push_keys:  the server's signing key pair, made by the push function the first time it runs.
-- push_subs:  one row per phone or browser that turned reminders on.
-- push_queue: what each device should show next. A push wakes the device; it then asks for its queue.
-- nudges:     each person's upcoming reminders, worked out by their app from their own plan.
-- No policies and no grants: only the push function reads or writes these.
create table public.push_keys (
  id         int primary key default 1 check (id = 1),
  pub        text not null,
  priv       jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;

create table public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  ua         text not null default '',
  created_at timestamptz not null default now(),
  last_ok    timestamptz,
  fails      int not null default 0
);
create index push_subs_user on public.push_subs (user_id);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

create table public.push_queue (
  id         bigint generated always as identity primary key,
  endpoint   text not null references public.push_subs (endpoint) on delete cascade,
  title      text not null,
  body       text not null default '',
  tag        text not null default '',
  url        text not null default '',
  created_at timestamptz not null default now(),
  fetched_at timestamptz
);
create index push_queue_endpoint on public.push_queue (endpoint, fetched_at);
alter table public.push_queue enable row level security;
revoke all on public.push_queue from anon, authenticated;

create table public.nudges (
  user_id uuid not null references auth.users (id) on delete cascade,
  id      text not null check (char_length(id) between 1 and 80),
  at      timestamptz not null,
  title   text not null,
  body    text not null default '',
  tag     text not null default '',
  url     text not null default '',
  sent_at timestamptz,
  primary key (user_id, id)
);
create index nudges_due on public.nudges (at) where sent_at is null;
alter table public.nudges enable row level security;
revoke all on public.nudges from anon, authenticated;

-- Every minute the database asks the push function to send whatever is due.
-- The call carries a random key that the database makes once and keeps in Vault. The function reads
-- the same key and ignores a call without it, so nobody else can trigger a send.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'almanac_tick_key') then
    perform vault.create_secret(
      replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
      'almanac_tick_key',
      'Sent by the every-minute almanac-push job; checked by the push function');
  end if;
end $$;

select cron.unschedule(jobid) from cron.job where jobname = 'almanac-push';
select cron.schedule(
  'almanac-push',
  '* * * * *',
  $$select net.http_post(
      url := 'https://carftlszmgdytcpmyguh.supabase.co/functions/v1/push',
      body := '{"tick":true}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-almanac-tick', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'almanac_tick_key'))
    )$$
);
