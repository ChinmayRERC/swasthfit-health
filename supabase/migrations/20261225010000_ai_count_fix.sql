-- Fix for 20261225000000_ai_usage.sql: inside ai_count() the input "fn" clashed with the column "fn", so every call
-- failed with "column reference fn is ambiguous" (and the Edge Functions then didn't limit anyone).
-- Same name and signature (the functions call rpc('ai_count', { fn })); columns win, and the input is named explicitly.
create or replace function public.ai_count(fn text) returns integer
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare n integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.ai_usage (user_id, day, fn, count) values (auth.uid(), current_date, ai_count.fn, 1)
  on conflict (user_id, day, fn) do update set count = public.ai_usage.count + 1
  returning count into n;
  return n;
end $$;
revoke all on function public.ai_count(text) from public, anon;
grant execute on function public.ai_count(text) to authenticated;
