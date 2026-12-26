-- Count the AI week planner (ai-planner Edge Function) in ai_usage too, so its daily limit (20 plans per user,
-- supabase/functions/_shared/http.ts) works. Without this the counter refuses the name and the planner is not limited.
alter table public.ai_usage drop constraint if exists ai_usage_fn_check;
alter table public.ai_usage add constraint ai_usage_fn_check
  check (fn in ('agent', 'ai-planner', 'coach-vision', 'food-recognize', 'live-token'));
