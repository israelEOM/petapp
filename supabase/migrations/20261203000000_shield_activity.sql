-- Streak shields: a shield covering a missed day is an activity of kind 'shield' (no health item,
-- no XP). Widen the kind check. The health_item_id rule is unchanged: only 'health' rows carry one,
-- so shield rows have a null health_item_id.
-- The activities_notify trigger fires for shields too; notify-activity returns early for them.

-- The two checks from 20261119010000_family.sql were created unnamed (Postgres calls them
-- activities_kind_check and activities_check); drop whatever check constraints the table has so
-- this works whatever they were called, then add both back with fixed names.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.activities'::regclass and contype = 'c'
  loop
    execute format('alter table public.activities drop constraint %I', c.conname);
  end loop;
end;
$$;

alter table public.activities
  add constraint activities_kind_check check (kind in ('food', 'water', 'walk', 'play', 'health', 'shield')),
  add constraint activities_health_item_check check ((kind = 'health') = (health_item_id is not null));
