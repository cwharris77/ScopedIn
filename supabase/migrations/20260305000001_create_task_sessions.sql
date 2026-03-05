-- Phase 5: task_sessions table
-- Tracks individual work sessions so the detail view can show a work log.
-- Sessions are additive/display only — tasks.actual_seconds remains the
-- source of truth for total elapsed time.

-- ─── Table ───────────────────────────────────────────────────────────────────

CREATE TABLE public.task_sessions (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id    uuid        NOT NULL REFERENCES public.tasks(id)      ON DELETE CASCADE,
  user_id    uuid        NOT NULL REFERENCES auth.users(id)         ON DELETE CASCADE,
  started_at timestamptz NOT NULL,
  ended_at   timestamptz            -- NULL while session is in progress
);

CREATE INDEX idx_task_sessions_task_id ON public.task_sessions(task_id);
CREATE INDEX idx_task_sessions_user_id ON public.task_sessions(user_id);

-- ─── RLS ─────────────────────────────────────────────────────────────────────

ALTER TABLE public.task_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own task sessions"
  ON public.task_sessions FOR SELECT
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert their own task sessions"
  ON public.task_sessions FOR INSERT
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update their own task sessions"
  ON public.task_sessions FOR UPDATE
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete their own task sessions"
  ON public.task_sessions FOR DELETE
  USING ((SELECT auth.uid()) = user_id);

-- ─── Updated RPCs ─────────────────────────────────────────────────────────────

-- start_task: pause any running task (closing its session), open a new session.
CREATE OR REPLACE FUNCTION public.start_task(p_task_id uuid, p_user_id uuid)
RETURNS SETOF tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_running tasks%ROWTYPE;
  v_target  tasks%ROWTYPE;
  v_delta   int;
  v_now     timestamptz := now();
BEGIN
  -- Find any currently running task for this user (not the target itself)
  SELECT * INTO v_running
  FROM tasks
  WHERE user_id = p_user_id
    AND status = 'running'
    AND id <> p_task_id
  LIMIT 1;

  -- Pause the running task if found
  IF v_running.id IS NOT NULL THEN
    v_delta := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_running.started_at))::int);

    UPDATE tasks SET
      status         = 'paused',
      started_at     = NULL,
      actual_seconds = COALESCE(actual_seconds, 0) + v_delta
    WHERE id = v_running.id
    RETURNING * INTO v_running;

    -- Close the open session for the paused task
    UPDATE task_sessions SET ended_at = v_now
    WHERE task_id = v_running.id
      AND ended_at IS NULL;

    RETURN NEXT v_running;
  END IF;

  -- Start the target task (capture affected row to conditionally create session)
  UPDATE tasks SET
    status     = 'running',
    started_at = v_now
  WHERE id = p_task_id
    AND user_id = p_user_id
  RETURNING * INTO v_target;

  -- Open a new session only when the task was successfully updated
  IF v_target.id IS NOT NULL THEN
    INSERT INTO task_sessions (task_id, user_id, started_at)
    VALUES (p_task_id, p_user_id, v_now);
  END IF;

  RETURN QUERY SELECT * FROM tasks WHERE id = p_task_id AND user_id = p_user_id;
END;
$$;

-- pause_task: close the open session, update elapsed time.
CREATE OR REPLACE FUNCTION public.pause_task(p_task_id uuid, p_user_id uuid)
RETURNS tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task  tasks%ROWTYPE;
  v_delta int;
  v_now   timestamptz := now();
BEGIN
  SELECT * INTO v_task
  FROM tasks
  WHERE id = p_task_id AND user_id = p_user_id AND status = 'running';

  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'Task not found or not running';
  END IF;

  v_delta := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_task.started_at))::int);

  UPDATE tasks SET
    status         = 'paused',
    started_at     = NULL,
    actual_seconds = COALESCE(actual_seconds, 0) + v_delta
  WHERE id = p_task_id AND user_id = p_user_id
  RETURNING * INTO v_task;

  -- Close the open session (most recent if somehow multiple are open)
  UPDATE task_sessions SET ended_at = v_now
  WHERE task_id = p_task_id
    AND ended_at IS NULL;

  RETURN v_task;
END;
$$;

-- complete_task: close the open session, finalize elapsed time.
CREATE OR REPLACE FUNCTION public.complete_task(
  p_task_id          uuid,
  p_user_id          uuid,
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
  v_now   timestamptz := now();
BEGIN
  SELECT * INTO v_task
  FROM tasks
  WHERE id = p_task_id AND user_id = p_user_id;

  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'Task not found';
  END IF;

  -- Accumulate elapsed time if the task was still running at completion
  IF v_task.status = 'running' AND v_task.started_at IS NOT NULL THEN
    v_delta := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_task.started_at))::int);
  END IF;

  UPDATE tasks SET
    status           = 'completed',
    started_at       = NULL,
    actual_seconds   = COALESCE(actual_seconds, 0) + v_delta,
    completed_at     = v_now,
    completion_notes = p_completion_notes
  WHERE id = p_task_id AND user_id = p_user_id
  RETURNING * INTO v_task;

  -- Close any open session
  UPDATE task_sessions SET ended_at = v_now
  WHERE task_id = p_task_id
    AND ended_at IS NULL;

  RETURN v_task;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.start_task(uuid, uuid)         FROM anon;
GRANT  EXECUTE ON FUNCTION public.start_task(uuid, uuid)         TO authenticated;

REVOKE EXECUTE ON FUNCTION public.pause_task(uuid, uuid)          FROM anon;
GRANT  EXECUTE ON FUNCTION public.pause_task(uuid, uuid)          TO authenticated;

REVOKE EXECUTE ON FUNCTION public.complete_task(uuid, uuid, text) FROM anon;
GRANT  EXECUTE ON FUNCTION public.complete_task(uuid, uuid, text) TO authenticated;
