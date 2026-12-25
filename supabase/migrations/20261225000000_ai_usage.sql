-- Daily AI usage per user and function, so one account can't use up the shared Gemini quota.
-- Edge Functions call ai_count() as the signed-in user; it adds one and returns today's total.
create table public.ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  fn text not null check (fn in ('agent', 'coach-vision', 'food-recognize', 'live-token')),
  count integer not null default 0,
  primary key (user_id, day, fn)
);
alter table public.ai_usage enable row level security;
-- Users may see their own counts; only ai_count() changes them.
create policy "read own usage" on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.ai_count(fn text) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.ai_usage (user_id, day, fn, count) values (auth.uid(), current_date, fn, 1)
  on conflict (user_id, day, fn) do update set count = public.ai_usage.count + 1
  returning count into n;
  return n;
end $$;
revoke all on function public.ai_count(text) from public, anon;
grant execute on function public.ai_count(text) to authenticated;
