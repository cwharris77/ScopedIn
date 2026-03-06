-- Add denormalized subtask counts to tasks for efficient display on task cards.
ALTER TABLE public.tasks
  ADD COLUMN subtask_count int NOT NULL DEFAULT 0,
  ADD COLUMN subtask_completed_count int NOT NULL DEFAULT 0;

-- Index to speed COUNT queries in the trigger
CREATE INDEX IF NOT EXISTS idx_subtasks_task_id_completed ON public.subtasks(task_id, completed);

-- Trigger to keep counts in sync (updates both source and destination when subtask is moved)
CREATE OR REPLACE FUNCTION public.sync_subtask_counts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected_ids uuid[];
BEGIN
  affected_ids := ARRAY_REMOVE(ARRAY[OLD.task_id, NEW.task_id], NULL);
  affected_ids := (SELECT array_agg(DISTINCT x) FROM unnest(affected_ids) x WHERE x IS NOT NULL);

  UPDATE tasks t SET
    subtask_count = (SELECT COUNT(*) FROM subtasks s WHERE s.task_id = t.id),
    subtask_completed_count = (SELECT COUNT(*) FROM subtasks s WHERE s.task_id = t.id AND s.completed = true)
  WHERE t.id = ANY(affected_ids);
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_sync_subtask_counts
AFTER INSERT OR UPDATE OF task_id, completed OR DELETE ON public.subtasks
FOR EACH ROW EXECUTE FUNCTION public.sync_subtask_counts();

-- Backfill counts for existing subtasks
UPDATE tasks t SET
  subtask_count = (SELECT COUNT(*) FROM subtasks s WHERE s.task_id = t.id),
  subtask_completed_count = (SELECT COUNT(*) FROM subtasks s WHERE s.task_id = t.id AND s.completed = true)
WHERE EXISTS (SELECT 1 FROM subtasks s WHERE s.task_id = t.id);
