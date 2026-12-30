-- Spotify: only what's needed to make a playlist someone asks for. The key that lets Almanac do that stays on the
-- server and is deleted when they disconnect. state is a one-time code that ties the trip to Spotify back to them.
-- No policies and no grants: only the spotify function reads or writes this.
create table public.spotify_links (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  refresh  text,
  name     text not null default '',
  state    text unique,
  state_at timestamptz,
  made_at  timestamptz not null default now()
);
alter table public.spotify_links enable row level security;
revoke all on public.spotify_links from anon, authenticated;
