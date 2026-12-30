-- Two people, one table: neither can see or touch the other's rows.
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
insert into auth.users (id, email) values (:A, 'a@test'), (:B, 'b@test');
create function pg_temp.ok(t boolean, m text) returns void language plpgsql as $$ begin if t is true then raise notice 'ok - %', m; else raise exception 'NOT OK - %', m; end if; end $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when insufficient_privilege or check_violation then return true; end $$;
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', false), set_config('request.jwt.claim.sub', :A, false);
insert into public.items (id, kind, data, edited_at) values ('t1', 'task', '{"title":"A"}', now());
select pg_temp.ok((select count(*) = 1 from public.items), 'A sees own row');
select pg_temp.ok(pg_temp.denied($q$insert into public.items (user_id, id, kind, edited_at) values ('00000000-0000-0000-0000-00000000000b','x','task',now())$q$), 'A cannot add a row for B');
select pg_temp.ok(pg_temp.denied('delete from public.items'), 'nobody hard-deletes');
insert into public.items (id, kind, data, edited_at) values ('log.leaf.mood.2026-12-29', 'log', '{"v":"happy"}', now()), ('lock.1', 'lock', '{}', now());
select pg_temp.ok((select count(*) = 3 from public.items), 'new kinds of things are allowed');
select pg_temp.ok(pg_temp.denied($q$insert into public.items (id, kind, edited_at) values ('x1', 'Not A Kind', now())$q$), 'a kind must be a short lowercase word');
-- upsert, as the app sends it: older edit loses, newer edit wins
insert into public.items (id, kind, data, edited_at) values ('t1','task','{"title":"old"}', now() - interval '1 day') on conflict (user_id, id) do update set data = excluded.data, edited_at = excluded.edited_at;
select pg_temp.ok((select data->>'title' = 'A' from public.items where id='t1'), 'older edit ignored');
insert into public.items (id, kind, data, edited_at) values ('t1','task','{"title":"new"}', now() + interval '1 second') on conflict (user_id, id) do update set data = excluded.data, edited_at = excluded.edited_at;
select pg_temp.ok((select data->>'title' = 'new' from public.items where id='t1'), 'newer edit wins');
insert into public.items (id, kind, edited_at) values ('t2','task', now() + interval '3 years');
select pg_temp.ok((select edited_at < now() + interval '10 minutes' from public.items where id='t2'), 'future clock pulled back');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', false), set_config('request.jwt.claim.sub', :B, false);
select pg_temp.ok((select count(*) = 0 from public.items), 'B sees nothing of A');
update public.items set data = '{"title":"hacked"}', edited_at = now() + interval '1 minute';
insert into public.items (id, kind, data, edited_at) values ('t1','task','{"title":"B"}', now());
select pg_temp.ok((select count(*) = 1 from public.items), 'B can use the same id as A');
reset role;
select pg_temp.ok((select data->>'title' = 'new' from public.items where id='t1' and user_id = :A), 'A row untouched by B');
set role anon;
select pg_temp.ok(pg_temp.denied('select * from public.items'), 'signed out sees nothing');
