-- Server change time for incremental sync (src/lib/sync.ts).
-- updated_at comes from the device: its own clock, and an edit made offline is uploaded later with its earlier
-- time. So "rows newer than my last sync" can't be asked with updated_at without missing such edits.
-- changed_at is stamped by the database on every insert and update, so a device can download only the rows that
-- changed since its last pull, instead of all of them on every app open (which also stopped at 1,000 rows).
create or replace function public.set_changed_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.changed_at := clock_timestamp();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['meals', 'workouts', 'sessions', 'daily_logs'] loop
    execute format('alter table public.%I add column if not exists changed_at timestamptz', t);
    execute format('update public.%I set changed_at = updated_at where changed_at is null', t);
    execute format('alter table public.%I alter column changed_at set default clock_timestamp(), alter column changed_at set not null', t);
    execute format('drop trigger if exists set_changed_at on public.%I', t);
    execute format('create trigger set_changed_at before insert or update on public.%I for each row execute function public.set_changed_at()', t);
    execute format('create index if not exists %I on public.%I (user_id, changed_at)', t || '_user_changed_at_idx', t);
  end loop;
end $$;
