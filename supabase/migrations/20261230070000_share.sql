-- Invitations: one person asks another to something, and it shows on both calendars once they say yes.
-- shared_events holds a copy of only what was shared (name, day, time, length, repeats, icon, color). Everyone's own
-- planner stays in public.items, where nobody else can read it. An invitation never opens any of that up.
-- No policies and no grants: only the share function reads or writes these.
create table public.people (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  name     text not null default '' check (char_length(name) <= 40),   -- what the people they invite see
  day      date not null default current_date,                         -- how many people they looked up, and asked, today
  finds    int  not null default 0,
  asks     int  not null default 0
);
alter table public.people enable row level security;
revoke all on public.people from anon, authenticated;

create table public.shared_events (
  owner      uuid not null references auth.users (id) on delete cascade,
  id         text not null check (id ~ '^[A-Za-z0-9-]{8,36}$'),        -- the same id as the to-do in the owner's planner
  data       jsonb not null check (pg_column_size(data) < 8000),
  cancelled  boolean not null default false,
  changed_at timestamptz not null default now(),
  primary key (owner, id)
);
alter table public.shared_events enable row level security;
revoke all on public.shared_events from anon, authenticated;

create table public.shared_guests (
  owner       uuid not null,
  event_id    text not null,
  guest       uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'asked' check (status in ('asked', 'yes', 'no', 'off')),   -- off: taken off the list
  changed_at  timestamptz not null default now(),
  primary key (owner, event_id, guest),
  foreign key (owner, event_id) references public.shared_events (owner, id) on delete cascade,
  check (guest <> owner)
);
create index shared_guests_guest on public.shared_guests (guest);
alter table public.shared_guests enable row level security;
revoke all on public.shared_guests from anon, authenticated;
