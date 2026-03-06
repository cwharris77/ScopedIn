-- Add denormalized subtask counts to tasks for efficient display on task cards.
ALTER TABLE public.tasks
  ADD COLUMN subtask_count int NOT NULL DEFAULT 0,
  ADD COLUMN subtask_completed_count int NOT NULL DEFAULT 0;

-- Trigger to keep counts in sync
CREATE OR REPLACE FUNCTION public.sync_subtask_counts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE tasks SET
    subtask_count = (SELECT COUNT(*) FROM subtasks WHERE task_id = COALESCE(NEW.task_id, OLD.task_id)),
    subtask_completed_count = (SELECT COUNT(*) FROM subtasks WHERE task_id = COALESCE(NEW.task_id, OLD.task_id) AND completed = true)
  WHERE id = COALESCE(NEW.task_id, OLD.task_id);
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_sync_subtask_counts
AFTER INSERT OR UPDATE OR DELETE ON public.subtasks
FOR EACH ROW EXECUTE FUNCTION public.sync_subtask_counts();

-- Backfill counts for existing subtasks
UPDATE tasks t SET
  subtask_count = (SELECT COUNT(*) FROM subtasks s WHERE s.task_id = t.id),
  subtask_completed_count = (SELECT COUNT(*) FROM subtasks s WHERE s.task_id = t.id AND s.completed = true)
WHERE EXISTS (SELECT 1 FROM subtasks s WHERE s.task_id = t.id);
