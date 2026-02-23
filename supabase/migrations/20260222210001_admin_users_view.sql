-- Creates a view that joins user_profiles with auth.users emails.
-- Only accessible via service role (used by the admin PostgREST proxy).
CREATE OR REPLACE VIEW admin_users AS
SELECT
  p.id,
  u.email,
  p.tier,
  p.created_at,
  (
    SELECT count(*)::int
    FROM tasks t
    WHERE t.user_id = p.id
  ) AS task_count,
  (
    SELECT count(*)::int
    FROM projects pr
    WHERE pr.user_id = p.id
  ) AS project_count
FROM user_profiles p
LEFT JOIN auth.users u ON u.id = p.id;

-- Only service role can access this view
REVOKE ALL ON admin_users FROM anon, authenticated;
GRANT SELECT ON admin_users TO service_role;
