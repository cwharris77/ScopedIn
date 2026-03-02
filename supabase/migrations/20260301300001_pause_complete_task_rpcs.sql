-- Server-side elapsed time calculation for pause and complete.
-- Eliminates susceptibility to client clock drift and Android timer throttling
-- when the app is backgrounded between task start and pause/complete.
-- Follows the same SECURITY DEFINER pattern as start_task.

CREATE OR REPLACE FUNCTION public.pause_task(p_task_id uuid, p_user_id uuid)
RETURNS tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task tasks%ROWTYPE;
  v_delta int;
BEGIN
  SELECT * INTO v_task
  FROM tasks
  WHERE id = p_task_id AND user_id = p_user_id AND status = 'running';

  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'Task not found or not running';
  END IF;

  v_delta := GREATEST(0, EXTRACT(EPOCH FROM (now() - v_task.started_at))::int);

  UPDATE tasks SET
    status         = 'paused',
    started_at     = NULL,
    actual_seconds = COALESCE(actual_seconds, 0) + v_delta
  WHERE id = p_task_id AND user_id = p_user_id
  RETURNING * INTO v_task;

  RETURN v_task;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_task(
  p_task_id         uuid,
  p_user_id         uuid,
  p_completion_notes text DEFAULT NULL
)
RETURNS tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task  tasks%ROWTYPE;
  v_delta int := 0;
BEGIN
  SELECT * INTO v_task
  FROM tasks
  WHERE id = p_task_id AND user_id = p_user_id;

  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'Task not found';
  END IF;

  -- Accumulate elapsed time if the task was still running at completion
  IF v_task.status = 'running' AND v_task.started_at IS NOT NULL THEN
    v_delta := GREATEST(0, EXTRACT(EPOCH FROM (now() - v_task.started_at))::int);
  END IF;

  UPDATE tasks SET
    status            = 'completed',
    started_at        = NULL,
    actual_seconds    = COALESCE(actual_seconds, 0) + v_delta,
    completed_at      = now(),
    completion_notes  = p_completion_notes
  WHERE id = p_task_id AND user_id = p_user_id
  RETURNING * INTO v_task;

  RETURN v_task;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.pause_task(uuid, uuid) FROM anon;
GRANT  EXECUTE ON FUNCTION public.pause_task(uuid, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.complete_task(uuid, uuid, text) FROM anon;
GRANT  EXECUTE ON FUNCTION public.complete_task(uuid, uuid, text) TO authenticated;
