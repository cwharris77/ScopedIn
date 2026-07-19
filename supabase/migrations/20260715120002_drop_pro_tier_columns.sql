-- Pro tier and RevenueCat are being removed entirely; no one ever paid for Pro.
-- Drops tier/subscription columns from user_profiles and updates everything that
-- referenced them (RLS policy, admin_users view, get_admin_metrics RPC).

BEGIN;

-- "Users cannot modify subscription fields" locked tier/subscription_* columns against
-- client writes. Those columns are gone, so the policy is dropped rather than rewritten —
-- there's nothing left for it to protect.
DROP POLICY IF EXISTS "Users cannot modify subscription fields" ON public.user_profiles;

-- admin_users view depends on user_profiles.tier — must be dropped before the column,
-- and recreated (not CREATE OR REPLACE, which can't remove a column from a view).
DROP VIEW IF EXISTS admin_users;

ALTER TABLE public.user_profiles
  DROP COLUMN IF EXISTS tier,
  DROP COLUMN IF EXISTS subscription_provider,
  DROP COLUMN IF EXISTS subscription_expires_at,
  DROP COLUMN IF EXISTS revenuecat_app_user_id;

-- handle_new_anon_user (20260320203522_anonymous_demo_seed.sql) inserted a 'pro' tier row
-- for anon demo users. That column is gone; anon users now get full capability by default
-- like everyone else, so the tier upsert is simply dropped.
CREATE OR REPLACE FUNCTION public.handle_new_anon_user()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_anonymous IS TRUE THEN
    -- Guard against duplicate seeding (e.g. double-fire in test/seed scripts)
    IF NOT EXISTS (SELECT 1 FROM public.tasks WHERE user_id = NEW.id) THEN
      PERFORM public.seed_demo_tasks(NEW.id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- admin_users view: recreated without the tier column.
CREATE VIEW admin_users AS
SELECT
  p.id,
  u.email,
  p.created_at,
  coalesce(tc.task_count, 0)    AS task_count,
  coalesce(pc.project_count, 0) AS project_count
FROM user_profiles p
LEFT JOIN auth.users u ON u.id = p.id
LEFT JOIN (
  SELECT user_id, count(*)::int AS task_count
  FROM tasks
  GROUP BY user_id
) tc ON tc.user_id = p.id
LEFT JOIN (
  SELECT user_id, count(*)::int AS project_count
  FROM projects
  GROUP BY user_id
) pc ON pc.user_id = p.id;

REVOKE ALL ON admin_users FROM anon, authenticated;
GRANT SELECT ON admin_users TO service_role;

-- get_admin_metrics: drop tierFree/tierPro from the result.
CREATE OR REPLACE FUNCTION public.get_admin_metrics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  since_7d  timestamptz := now() - interval '7 days';
  since_30d timestamptz := now() - interval '30 days';
  v_user_count     int;
  v_new_users_7d   int;
  v_new_users_30d  int;
  v_task_count            int;
  v_completed_task_count  int;
  v_completed_tasks_7d    int;
  v_completed_tasks_30d   int;
  v_active_users_7d       int;
  v_active_users_30d      int;
  v_avg_accuracy          numeric;
  v_project_count int;
  v_tag_count     int;
BEGIN
  -- Single pass over user_profiles
  SELECT
    count(*)::int,
    count(*) FILTER (WHERE created_at >= since_7d)::int,
    count(*) FILTER (WHERE created_at >= since_30d)::int
  INTO v_user_count, v_new_users_7d, v_new_users_30d
  FROM user_profiles;

  -- Single pass over tasks
  SELECT
    count(*)::int,
    count(*) FILTER (WHERE status = 'completed')::int,
    count(*) FILTER (WHERE status = 'completed' AND completed_at >= since_7d)::int,
    count(*) FILTER (WHERE status = 'completed' AND completed_at >= since_30d)::int,
    count(DISTINCT CASE WHEN status = 'completed' AND completed_at >= since_7d  THEN user_id END)::int,
    count(DISTINCT CASE WHEN status = 'completed' AND completed_at >= since_30d THEN user_id END)::int
  INTO v_task_count, v_completed_task_count, v_completed_tasks_7d, v_completed_tasks_30d,
       v_active_users_7d, v_active_users_30d
  FROM tasks;

  SELECT round(avg(accuracy)::numeric, 1)
  INTO v_avg_accuracy
  FROM daily_logs
  WHERE accuracy IS NOT NULL;

  SELECT count(*)::int INTO v_project_count FROM projects;
  SELECT count(*)::int INTO v_tag_count FROM tags;

  result := jsonb_build_object(
    'userCount',           v_user_count,
    'taskCount',           v_task_count,
    'completedTaskCount',  v_completed_task_count,
    'newUsers7d',          v_new_users_7d,
    'newUsers30d',         v_new_users_30d,
    'completedTasks7d',    v_completed_tasks_7d,
    'completedTasks30d',   v_completed_tasks_30d,
    'activeUsers7d',       v_active_users_7d,
    'activeUsers30d',      v_active_users_30d,
    'avgAccuracy',         v_avg_accuracy,
    'projectCount',        v_project_count,
    'tagCount',            v_tag_count
  );
  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_admin_metrics() FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.get_admin_metrics() TO service_role;

COMMIT;
