-- Restrict get_admin_metrics() to service_role only.
-- The project's default privileges (20260208050048_remote_schema.sql:314-316) grant
-- ALL ON FUNCTIONS to anon and authenticated, so without explicit revocation any
-- logged-in user can call this SECURITY DEFINER function and read aggregate admin data.
-- The admin_users view uses the same pattern (REVOKE ALL … FROM anon, authenticated).
REVOKE EXECUTE ON FUNCTION public.get_admin_metrics() FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.get_admin_metrics() TO service_role;
