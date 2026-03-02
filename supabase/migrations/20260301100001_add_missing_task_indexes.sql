-- Index for the default useTasks sort: ORDER BY created_at DESC
CREATE INDEX idx_tasks_user_created ON public.tasks (user_id, created_at DESC);

-- Index for due date queries; sparse because most tasks won't have a due date
CREATE INDEX idx_tasks_user_due ON public.tasks (user_id, due_date)
  WHERE due_date IS NOT NULL;
