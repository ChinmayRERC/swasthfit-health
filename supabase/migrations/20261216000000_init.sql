-- SwasthFit cloud schema (synopsis 5.3). The browser store is the primary copy; these tables mirror it after sign-in.
-- Each row holds one store item as JSON (same shape as src/types), owned by the signed-in user.
-- Row-Level Security: every table allows a user to see and change only their own rows.

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.meals (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.workouts (like public.meals including all);
create table public.sessions (like public.meals including all);

create table public.daily_logs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

-- LIKE does not copy foreign keys
alter table public.workouts add foreign key (user_id) references auth.users on delete cascade;
alter table public.sessions add foreign key (user_id) references auth.users on delete cascade;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'meals', 'workouts', 'sessions', 'daily_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
