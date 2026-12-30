-- pAIge's daily counters, so one API key can't be run up without limit:
-- how many messages each person has sent today, and how many the whole app has.
-- No policies and no grants: only the server function reads or writes these.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  n       int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

create table public.ai_total (
  day date primary key,
  n   int not null default 0
);
alter table public.ai_total enable row level security;
revoke all on public.ai_total from anon, authenticated;
