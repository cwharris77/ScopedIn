-- Fix P0: daily_logs was intended to be populated by the app client,
-- which was never implemented and would be unreliable anyway.
-- Instead, a trigger on tasks keeps daily_logs in sync automatically.
--
-- Accuracy formula mirrors calculatePerTaskAccuracy() in shared/utils/accuracy.ts:
--   per-task: GREATEST(0, (1 - |actual_seconds - estimated_seconds| / estimated_seconds) * 100)
--   daily: average across tasks with a valid estimate (estimated_minutes > 0)
--   result: rounded to 2 decimal places, NULL if no estimable tasks

-- ---------------------------------------------------------------------------
-- Helper: recalculate one user+date row in daily_logs from scratch
-- Single scan via CTE; conflict resolved by explicit constraint name.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.recalc_daily_log(p_user_id uuid, p_date date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tasks_completed   integer;
  v_total_estimated   integer;
  v_total_actual      integer;
  v_accuracy          numeric(5,2);
BEGIN
  WITH filtered AS (
    SELECT estimated_minutes, actual_seconds
    FROM public.tasks
    WHERE user_id = p_user_id
      AND status = 'completed'
      AND (completed_at AT TIME ZONE 'UTC')::date = p_date
  )
  SELECT
    COUNT(*)::integer,
    COALESCE(SUM(estimated_minutes * 60), 0)::integer,
    COALESCE(SUM(actual_seconds), 0)::integer,
    ROUND(
      AVG(
        CASE WHEN estimated_minutes > 0 THEN
          GREATEST(0,
            (1 - ABS(actual_seconds::numeric - (estimated_minutes * 60)::numeric)
               / (estimated_minutes * 60)::numeric
            ) * 100
          )
        END
      )::numeric, 2
    )
  INTO v_tasks_completed, v_total_estimated, v_total_actual, v_accuracy
  FROM filtered;

  IF v_tasks_completed > 0 THEN
    INSERT INTO public.daily_logs
      (user_id, date, tasks_completed, total_estimated_seconds, total_actual_seconds, accuracy)
    VALUES
      (p_user_id, p_date, v_tasks_completed, v_total_estimated, v_total_actual, v_accuracy)
    ON CONFLICT ON CONSTRAINT daily_logs_user_id_date_key DO UPDATE SET
      tasks_completed         = EXCLUDED.tasks_completed,
      total_estimated_seconds = EXCLUDED.total_estimated_seconds,
      total_actual_seconds    = EXCLUDED.total_actual_seconds,
      accuracy                = EXCLUDED.accuracy;
  ELSE
    -- Task was uncompleted or deleted — remove the row if nothing remains for this date
    DELETE FROM public.daily_logs
    WHERE user_id = p_user_id AND date = p_date;
  END IF;
END;
$$;


-- ---------------------------------------------------------------------------
-- Trigger function: decide which date(s) to sync on INSERT / UPDATE / DELETE
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sync_daily_log_on_task_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'completed' AND NEW.completed_at IS NOT NULL THEN
      PERFORM public.recalc_daily_log(NEW.user_id, (NEW.completed_at AT TIME ZONE 'UTC')::date);
    END IF;

  ELSIF TG_OP = 'UPDATE' THEN
    -- Task just completed
    IF NEW.status = 'completed' AND OLD.status <> 'completed' AND NEW.completed_at IS NOT NULL THEN
      PERFORM public.recalc_daily_log(NEW.user_id, (NEW.completed_at AT TIME ZONE 'UTC')::date);
    END IF;

    -- Task reopened
    IF OLD.status = 'completed' AND NEW.status <> 'completed' AND OLD.completed_at IS NOT NULL THEN
      PERFORM public.recalc_daily_log(OLD.user_id, (OLD.completed_at AT TIME ZONE 'UTC')::date);
    END IF;

    -- completed_at date shifted while task stayed completed (manual correction)
    IF NEW.status = 'completed' AND OLD.status = 'completed'
       AND OLD.completed_at IS NOT NULL AND NEW.completed_at IS NOT NULL
       AND (OLD.completed_at AT TIME ZONE 'UTC')::date <> (NEW.completed_at AT TIME ZONE 'UTC')::date
    THEN
      PERFORM public.recalc_daily_log(OLD.user_id, (OLD.completed_at AT TIME ZONE 'UTC')::date);
      PERFORM public.recalc_daily_log(NEW.user_id, (NEW.completed_at AT TIME ZONE 'UTC')::date);
    END IF;

    -- Timing edit on an already-completed task (date unchanged — date shifts handled above)
    IF NEW.status = 'completed' AND OLD.status = 'completed'
       AND NEW.completed_at IS NOT NULL
       AND (NEW.actual_seconds IS DISTINCT FROM OLD.actual_seconds
            OR NEW.estimated_minutes IS DISTINCT FROM OLD.estimated_minutes)
       AND (OLD.completed_at IS NULL
            OR (OLD.completed_at AT TIME ZONE 'UTC')::date = (NEW.completed_at AT TIME ZONE 'UTC')::date)
    THEN
      PERFORM public.recalc_daily_log(NEW.user_id, (NEW.completed_at AT TIME ZONE 'UTC')::date);
    END IF;

  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.status = 'completed' AND OLD.completed_at IS NOT NULL THEN
      PERFORM public.recalc_daily_log(OLD.user_id, (OLD.completed_at AT TIME ZONE 'UTC')::date);
    END IF;
  END IF;

  RETURN NULL; -- AFTER trigger; return value ignored
END;
$$;


-- ---------------------------------------------------------------------------
-- Attach trigger to tasks
-- ---------------------------------------------------------------------------

DROP TRIGGER IF EXISTS trg_sync_daily_log ON public.tasks;

CREATE TRIGGER trg_sync_daily_log
  AFTER INSERT OR UPDATE OR DELETE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_daily_log_on_task_change();
