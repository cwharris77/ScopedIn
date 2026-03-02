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
  v_tier_free      int;
  v_tier_pro       int;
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
    count(*) FILTER (WHERE created_at >= since_30d)::int,
    count(*) FILTER (WHERE tier = 'free')::int,
    count(*) FILTER (WHERE tier = 'pro')::int
  INTO v_user_count, v_new_users_7d, v_new_users_30d, v_tier_free, v_tier_pro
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
    'tierFree',            v_tier_free,
    'tierPro',             v_tier_pro,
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
