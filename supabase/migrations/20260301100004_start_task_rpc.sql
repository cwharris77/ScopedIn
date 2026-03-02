CREATE OR REPLACE FUNCTION public.start_task(p_task_id uuid, p_user_id uuid)
RETURNS SETOF tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_running tasks%ROWTYPE;
  v_delta   int;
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
    v_delta := GREATEST(0, EXTRACT(EPOCH FROM (now() - v_running.started_at))::int);

    UPDATE tasks SET
      status         = 'paused',
      started_at     = NULL,
      actual_seconds = COALESCE(actual_seconds, 0) + v_delta
    WHERE id = v_running.id
    RETURNING * INTO v_running;

    RETURN NEXT v_running;
  END IF;

  -- Start the target task
  RETURN QUERY
    UPDATE tasks SET
      status     = 'running',
      started_at = now()
    WHERE id = p_task_id
      AND user_id = p_user_id
    RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.start_task(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.start_task(uuid, uuid) TO authenticated;
