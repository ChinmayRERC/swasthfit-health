-- Chinnu HealthAI (Rust edition) database schema.
-- Every table has row-level security tied to auth.uid() (audit S1 / C1).
-- The Rust server calls PostgREST with the *user's* JWT, so these policies are what
-- actually protect the data. Run in the Supabase SQL editor.

-- If upgrading from the old schema, remove the old "allow all" policy first.
drop policy if exists "Allow all" on public.meals;
drop policy if exists "allow all" on public.meals;

create table if not exists public.meals (
  id          bigserial primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  meal_type   text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  name        text not null check (char_length(name) between 1 and 120),
  calories    numeric not null default 0 check (calories between 0 and 10000),
  protein     numeric not null default 0 check (protein between 0 and 1000),
  carbs       numeric not null default 0 check (carbs between 0 and 1000),
  fat         numeric not null default 0 check (fat between 0 and 1000),
  fiber       numeric not null default 0 check (fiber between 0 and 500),
  quantity    text check (char_length(quantity) <= 60),
  source      text not null default 'manual' check (source in ('manual','camera','search')),
  created_at  timestamptz not null default now()
);
-- Food photos are no longer stored (audit S10). Drop the old column if it exists.
alter table public.meals drop column if exists image_data;
alter table public.meals drop column if exists recognized_at;
create index if not exists meals_user_created on public.meals (user_id, created_at desc);

create table if not exists public.health_state (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  state      jsonb not null,
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists health_state_touch on public.health_state;
create trigger health_state_touch before update on public.health_state
  for each row execute function public.touch_updated_at();

alter table public.meals enable row level security;
alter table public.meals force row level security;
alter table public.health_state enable row level security;
alter table public.health_state force row level security;

drop policy if exists meals_select_own on public.meals;
drop policy if exists meals_insert_own on public.meals;
drop policy if exists meals_update_own on public.meals;
drop policy if exists meals_delete_own on public.meals;
create policy meals_select_own on public.meals for select to authenticated using ((select auth.uid()) = user_id);
create policy meals_insert_own on public.meals for insert to authenticated with check ((select auth.uid()) = user_id);
create policy meals_update_own on public.meals for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy meals_delete_own on public.meals for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists state_select_own on public.health_state;
drop policy if exists state_insert_own on public.health_state;
drop policy if exists state_update_own on public.health_state;
drop policy if exists state_delete_own on public.health_state;
create policy state_select_own on public.health_state for select to authenticated using ((select auth.uid()) = user_id);
create policy state_insert_own on public.health_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy state_update_own on public.health_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy state_delete_own on public.health_state for delete to authenticated using ((select auth.uid()) = user_id);

-- The anon role gets nothing.
revoke all on public.meals, public.health_state from anon;
grant select, insert, update, delete on public.meals, public.health_state to authenticated;
grant usage, select on sequence public.meals_id_seq to authenticated;
