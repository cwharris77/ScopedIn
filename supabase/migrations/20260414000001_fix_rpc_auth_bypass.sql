-- Security fix: replace client-supplied p_user_id with auth.uid() in all
-- SECURITY DEFINER RPCs. The old functions trusted p_user_id from the client,
-- allowing any authenticated user who knew another user's UUID to mutate
-- their tasks (IDOR via RLS bypass).

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Drop old function signatures (parameter lists changed)
-- ═══════════════════════════════════════════════════════════════════════════

DROP FUNCTION IF EXISTS public.start_task(uuid, uuid);
DROP FUNCTION IF EXISTS public.pause_task(uuid, uuid);
DROP FUNCTION IF EXISTS public.complete_task(uuid, uuid, text);

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. Recreate task RPCs using auth.uid() instead of p_user_id
-- ═══════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.start_task(p_task_id uuid)
RETURNS SETOF tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid     uuid := auth.uid();
  v_running tasks%ROWTYPE;
  v_target  tasks%ROWTYPE;
  v_delta   int;
  v_now     timestamptz := now();
BEGIN
  -- Find any currently running task for this user (not the target itself)
  SELECT * INTO v_running
  FROM tasks
  WHERE user_id = v_uid
    AND status = 'running'
    AND id <> p_task_id
  LIMIT 1
  FOR UPDATE;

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

  -- Start the target task
  UPDATE tasks SET
    status     = 'running',
    started_at = v_now
  WHERE id = p_task_id
    AND user_id = v_uid
  RETURNING * INTO v_target;

  -- Open a new session only when the task was successfully updated
  IF v_target.id IS NOT NULL THEN
    INSERT INTO task_sessions (task_id, user_id, started_at)
    VALUES (p_task_id, v_uid, v_now);
  END IF;

  RETURN QUERY SELECT * FROM tasks WHERE id = p_task_id AND user_id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.start_task(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.start_task(uuid) TO authenticated;


CREATE OR REPLACE FUNCTION public.pause_task(p_task_id uuid)
RETURNS tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_task  tasks%ROWTYPE;
  v_delta int;
  v_now   timestamptz := now();
BEGIN
  SELECT * INTO v_task
  FROM tasks
  WHERE id = p_task_id AND user_id = v_uid AND status = 'running';

  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'Task not found or not running';
  END IF;

  v_delta := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_task.started_at))::int);

  UPDATE tasks SET
    status         = 'paused',
    started_at     = NULL,
    actual_seconds = COALESCE(actual_seconds, 0) + v_delta
  WHERE id = p_task_id AND user_id = v_uid
  RETURNING * INTO v_task;

  -- Close the open session
  UPDATE task_sessions SET ended_at = v_now
  WHERE task_id = p_task_id
    AND ended_at IS NULL;

  RETURN v_task;
END;
$$;

REVOKE ALL ON FUNCTION public.pause_task(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.pause_task(uuid) TO authenticated;


CREATE OR REPLACE FUNCTION public.complete_task(
  p_task_id          uuid,
  p_completion_notes text DEFAULT NULL
)
RETURNS tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_task  tasks%ROWTYPE;
  v_delta int := 0;
  v_now   timestamptz := now();
BEGIN
  SELECT * INTO v_task
  FROM tasks
  WHERE id = p_task_id AND user_id = v_uid;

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
  WHERE id = p_task_id AND user_id = v_uid
  RETURNING * INTO v_task;

  -- Close any open session
  UPDATE task_sessions SET ended_at = v_now
  WHERE task_id = p_task_id
    AND ended_at IS NULL;

  RETURN v_task;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_task(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.complete_task(uuid, text) TO authenticated;

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. Lock down credit RPCs — only service role should call these
-- ═══════════════════════════════════════════════════════════════════════════

REVOKE EXECUTE ON FUNCTION public.consume_ai_credit_and_save(uuid, text, int, jsonb, jsonb, jsonb) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_ai_credits_if_expired(uuid, text) FROM authenticated;
