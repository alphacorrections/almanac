-- Almanac keeps more kinds of things now: pages, trackers, lists, savings jars, the journal's lock.
-- Any short lowercase name is a kind, so the next new kind of thing doesn't need a database change.
alter table public.items drop constraint items_kind_check;
alter table public.items add constraint items_kind_check check (kind ~ '^[a-z]{1,24}$');
