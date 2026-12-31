-- Checks the rows that were there before the new size rule. On its own, because this way nobody is kept waiting: people can go on
-- reading and saving while it runs.
set lock_timeout = '5s';
alter table public.items validate constraint items_data_size;
reset lock_timeout;
