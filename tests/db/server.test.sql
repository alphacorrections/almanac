-- The server's own tables: nobody signed in through the app can read or write them.
create function pg_temp.ok(t boolean, m text) returns void language plpgsql as $$ begin if t is true then raise notice 'ok - %', m; else raise exception 'NOT OK - %', m; end if; end $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when insufficient_privilege then return true; end $$;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000c', 'c@test');
insert into public.nudges (user_id, id, at, title) values ('00000000-0000-0000-0000-00000000000c', 't.1', now(), 'Laundry');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', false);
select pg_temp.ok(pg_temp.denied('select * from public.' || t), 'signed in, the app cannot read ' || t) from unnest(array['ai_usage', 'ai_total', 'push_keys', 'push_subs', 'push_queue', 'nudges', 'watch_keys', 'spotify_links', 'people', 'shared_events', 'shared_guests', 'pulse']) t;
select pg_temp.ok(pg_temp.denied($q$insert into public.nudges (user_id, id, at, title) values ('00000000-0000-0000-0000-00000000000c', 'x', now(), 'x')$q$), 'the app cannot write reminders straight to the table');
select pg_temp.ok(pg_temp.denied($q$update public.ai_usage set n = 0$q$), 'the app cannot reset the pAIge counter');
set role anon;
select pg_temp.ok(pg_temp.denied('select * from public.' || t), 'signed out cannot read ' || t) from unnest(array['ai_usage', 'push_keys', 'push_subs', 'nudges', 'watch_keys', 'spotify_links', 'people', 'shared_events', 'shared_guests', 'pulse']) t;
reset role;
select pg_temp.ok((select count(*) = 1 and bool_and(schedule = '* * * * *' and command like '%/functions/v1/push%' and command like '%x-almanac-tick%') from cron.job where jobname = 'almanac-push'), 'the every-minute job is scheduled once, with its key');
select pg_temp.ok((select count(*) = 1 and bool_and(char_length(secret) = 64) from vault.secrets where name = 'almanac_tick_key'), 'the job key is made once');
-- What keeps it running.
select pg_temp.ok((select count(*) = 1 and bool_and(convalidated) from pg_constraint where conname = 'items_data_size') and not exists (select 1 from pg_constraint where conname = 'items_data_check'), 'the new size rule is on, checked, and the old one is gone');
create function pg_temp.fits(n int) returns boolean language plpgsql as $$ begin insert into public.items (user_id, id, kind, data, edited_at) values ('00000000-0000-0000-0000-00000000000c', 'big.' || n, 'page', jsonb_build_object('c', (select string_agg(md5(i::text || random()::text), '') from generate_series(1, n / 32) i)), now()); return true; exception when check_violation then return false; end $$;
select pg_temp.ok(pg_temp.fits(480000) and not pg_temp.fits(520000), 'a big journal page fits, and there is still a limit');
insert into cron.job_run_details (jobid, start_time, end_time) select 1, now() - (h || ' hours')::interval, now() - (h || ' hours')::interval from generate_series(0, 239) h;
do $$ begin execute (select command from cron.job where jobname = 'almanac-tidy'); end $$;
select pg_temp.ok((select count(*) = 72 from cron.job_run_details), 'the job log keeps three days');
select pg_temp.ok((select command like '%timeout_milliseconds := 50000%' from cron.job where jobname = 'almanac-push'), 'the every-minute job waits long enough');
