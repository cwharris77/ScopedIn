-- Scheduled cleanup of anonymous users older than 30 days.
-- Runs daily at 03:00 UTC via pg_cron.
--
-- All public tables with user_id have ON DELETE CASCADE → auth.users, so a
-- single DELETE from auth.users cleans up the full graph (tasks, tags,
-- projects, task_tags, user_profiles, goals, milestones, daily_logs, etc.).

CREATE EXTENSION IF NOT EXISTS pg_cron;

GRANT USAGE ON SCHEMA cron TO postgres;

CREATE OR REPLACE FUNCTION public.cleanup_anonymous_users()
RETURNS void AS $$
BEGIN
  DELETE FROM auth.users
  WHERE is_anonymous = true
    AND created_at < NOW() - INTERVAL '30 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';
-- search_path = '' requires all references to be fully schema-qualified
-- (they are: auth.users). Eliminates search-path injection surface.

-- Block direct PostgREST/RPC calls from anon and authenticated roles.
-- Note: pg_cron runs as the postgres superuser and is unaffected by these REVOKEs.
REVOKE ALL ON FUNCTION public.cleanup_anonymous_users() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cleanup_anonymous_users() FROM anon;
REVOKE ALL ON FUNCTION public.cleanup_anonymous_users() FROM authenticated;

-- Idempotent scheduling: unschedule first so db reset doesn't duplicate the job.
DO $$
BEGIN
  PERFORM cron.unschedule('cleanup-anonymous-users');
EXCEPTION WHEN others THEN
  NULL;
END $$;

SELECT cron.schedule(
  'cleanup-anonymous-users',
  '0 3 * * *',
  $$ SELECT public.cleanup_anonymous_users(); $$
);
