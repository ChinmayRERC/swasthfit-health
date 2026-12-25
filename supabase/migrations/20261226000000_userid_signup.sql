-- For the userid-signup Edge Function, which creates accounts that have a user ID and no email.

-- Hourly counters that cap how many such accounts can be made from one network and in total.
create table public.signup_throttle (
  bucket text not null, -- 'ip:<address>' or 'all'
  hour timestamptz not null,
  count integer not null default 0,
  primary key (bucket, hour)
);
alter table public.signup_throttle enable row level security; -- no policies: only the server (service role) uses it

-- Counts one sign-up for this address and for everyone; true while both are within their hourly caps.
create or replace function public.signup_allowed(ip text, per_ip integer, total integer) returns boolean
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  h timestamptz := date_trunc('hour', now());
  mine integer;
  everyone integer;
begin
  insert into public.signup_throttle (bucket, hour, count) values ('ip:' || signup_allowed.ip, h, 1)
  on conflict (bucket, hour) do update set count = public.signup_throttle.count + 1 returning count into mine;
  insert into public.signup_throttle (bucket, hour, count) values ('all', h, 1)
  on conflict (bucket, hour) do update set count = public.signup_throttle.count + 1 returning count into everyone;
  delete from public.signup_throttle where hour < now() - interval '2 days';
  return mine <= signup_allowed.per_ip and everyone <= signup_allowed.total;
end $$;
revoke all on function public.signup_allowed(text, integer, integer) from public, anon, authenticated;
grant execute on function public.signup_allowed(text, integer, integer) to service_role;

-- The id of an account with this email that was never confirmed and never signed in, if there is one.
-- Before this function existed, user-ID sign-ups waited for a confirmation email that could never arrive;
-- such an account was never usable and holds no data, so the next person choosing that user ID gets it.
create or replace function public.unconfirmed_account(addr text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users
  where email = lower(addr) and email_confirmed_at is null and last_sign_in_at is null
  limit 1
$$;
revoke all on function public.unconfirmed_account(text) from public, anon, authenticated;
grant execute on function public.unconfirmed_account(text) to service_role;
