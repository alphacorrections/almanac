-- Almanac keeps everything a person makes in one table, one row per thing.
-- Each row belongs to one person, and only that person can see or change it.
create table public.items (
  user_id   uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id        text        not null check (char_length(id) between 1 and 80),
  kind      text        not null check (kind in ('task', 'idea', 'goal', 'sticker', 'setting', 'page')),
  data      jsonb       not null default '{}'::jsonb check (pg_column_size(data) < 200000),
  deleted   boolean     not null default false,
  edited_at timestamptz not null,                          -- when it was changed on the phone
  synced_at timestamptz not null default clock_timestamp(), -- when it reached the server
  primary key (user_id, id)
);

create index items_sync on public.items (user_id, synced_at);

-- The newest edit wins. An older edit arriving late (a phone that was offline) is ignored.
create function public.items_touch() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  -- A phone with a wrong clock can't stamp an edit far in the future and block later ones.
  if new.edited_at > clock_timestamp() + interval '5 minutes' then
    new.edited_at := clock_timestamp();
  end if;
  if tg_op = 'UPDATE' and new.edited_at < old.edited_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

create trigger items_touch before insert or update on public.items
  for each row execute function public.items_touch();

alter table public.items enable row level security;

create policy "own items: read"   on public.items for select to authenticated using ((select auth.uid()) = user_id);
create policy "own items: add"    on public.items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own items: change" on public.items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- No delete: removing something marks it deleted, so the other device hears about it.
revoke all on public.items from anon, authenticated;
grant select, insert, update on public.items to authenticated;
