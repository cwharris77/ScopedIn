-- Admin metrics function: returns aggregated counts for dashboard
-- Called by admin API with service role; no RLS on function
CREATE OR REPLACE FUNCTION public.get_admin_metrics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  since_7d timestamptz := now() - interval '7 days';
  since_30d timestamptz := now() - interval '30 days';
BEGIN
  SELECT jsonb_build_object(
    'userCount', (SELECT count(*)::int FROM user_profiles),
    'taskCount', (SELECT count(*)::int FROM tasks),
    'completedTaskCount', (SELECT count(*)::int FROM tasks WHERE status = 'completed'),
    'newUsers7d', (SELECT count(*)::int FROM user_profiles WHERE created_at >= since_7d),
    'newUsers30d', (SELECT count(*)::int FROM user_profiles WHERE created_at >= since_30d),
    'tierFree', (SELECT count(*)::int FROM user_profiles WHERE tier = 'free'),
    'tierPro', (SELECT count(*)::int FROM user_profiles WHERE tier = 'pro'),
    'completedTasks7d', (SELECT count(*)::int FROM tasks WHERE status = 'completed' AND completed_at >= since_7d),
    'completedTasks30d', (SELECT count(*)::int FROM tasks WHERE status = 'completed' AND completed_at >= since_30d),
    'activeUsers7d', (SELECT count(DISTINCT user_id)::int FROM tasks WHERE status = 'completed' AND completed_at >= since_7d),
    'activeUsers30d', (SELECT count(DISTINCT user_id)::int FROM tasks WHERE status = 'completed' AND completed_at >= since_30d),
    'avgAccuracy', (SELECT round(avg(accuracy)::numeric, 1) FROM daily_logs WHERE accuracy IS NOT NULL),
    'projectCount', (SELECT count(*)::int FROM projects),
    'tagCount', (SELECT count(*)::int FROM tags)
  ) INTO result;
  RETURN result;
END;
$$;
