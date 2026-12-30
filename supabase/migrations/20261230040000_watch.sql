-- Sleep from a watch. An iPhone Shortcut reads last night's sleep from Apple Health and sends it to the
-- sleep function with this person's key. Only a fingerprint (SHA-256) of the key is kept.
-- One key per person: making a new one stops the old one.
-- No policies and no grants: only the sleep function reads or writes this.
create table public.watch_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  hash    text not null unique,
  tz      text not null default 'America/New_York',
  made_at timestamptz not null default now(),
  used_at timestamptz,
  said    text not null default ''
);
alter table public.watch_keys enable row level security;
revoke all on public.watch_keys from anon, authenticated;
