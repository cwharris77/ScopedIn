-- supabase/migrations/20260313000001_suggestion_requests.sql

-- Rate-limit tracking for suggest-task edge function
create table suggestion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index idx_suggestion_requests_user_created
  on suggestion_requests(user_id, created_at desc);

-- RLS: SELECT for the authenticated user; INSERT is via RPC only (no direct insert policy)
alter table suggestion_requests enable row level security;

create policy "users can view own suggestion requests"
  on suggestion_requests
  for select
  using ((select auth.uid()) = user_id);

-- Atomic check-and-insert to prevent race conditions.
-- Uses auth.uid() internally — p_tier is the only caller-supplied parameter.
create or replace function check_suggestion_rate_limit(
  p_tier text,
  p_limit int default 20
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_count int;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Pro tier: unlimited suggestions
  if p_tier = 'pro' then
    insert into suggestion_requests(user_id) values (v_user_id);
    return jsonb_build_object('allowed', true);
  end if;

  -- Serialize concurrent requests from the same user to prevent race conditions
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  -- Free tier: count requests in the last hour
  select count(*) into v_count
  from suggestion_requests
  where user_id = v_user_id
    and created_at > now() - interval '1 hour';

  if v_count >= p_limit then
    return jsonb_build_object('allowed', false);
  end if;

  insert into suggestion_requests(user_id) values (v_user_id);
  return jsonb_build_object('allowed', true);
end;
$$;
