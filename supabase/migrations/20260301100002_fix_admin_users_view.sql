CREATE OR REPLACE VIEW admin_users AS
SELECT
  p.id,
  u.email,
  p.tier,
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
