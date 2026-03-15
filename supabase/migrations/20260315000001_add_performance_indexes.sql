-- Performance indexes to speed up common query patterns.

-- task_tags: RLS policies join on tasks(id, user_id) — composite index speeds the correlated subquery
CREATE INDEX IF NOT EXISTS idx_tasks_id_user_id ON public.tasks (id, user_id);

-- task_tags: queries by task_id (get_task_view RPC, useTaskTags hook)
-- PK is (task_id, tag_id) but a standalone task_id index helps single-column lookups
CREATE INDEX IF NOT EXISTS idx_task_tags_task_id ON public.task_tags (task_id);

-- daily_logs trigger: recalc_daily_log filters completed tasks by user + date
-- Partial index only includes completed tasks for faster aggregation
CREATE INDEX IF NOT EXISTS idx_tasks_user_completed_status
  ON public.tasks (user_id, completed_at DESC)
  WHERE status = 'completed';

-- get_task_view RPC: siblings query orders by (project_id, created_at DESC)
CREATE INDEX IF NOT EXISTS idx_tasks_project_created
  ON public.tasks (project_id, created_at DESC)
  WHERE project_id IS NOT NULL;

-- task_sessions: find open session for a task (pause_task RPC)
CREATE INDEX IF NOT EXISTS idx_task_sessions_open
  ON public.task_sessions (task_id)
  WHERE ended_at IS NULL;
