-- Fix P0: tasks.status and tasks.category have no CHECK constraints.
-- Any string could be inserted. Enforce the values the app actually uses.
-- Priority is an integer enum (1=low, 5=medium, 10=high) — constrain that too.
--
-- Added as NOT VALID so the migration never fails on existing bad rows.
-- After deploying, verify no violations exist:
--   SELECT id, status FROM tasks WHERE status NOT IN ('pending','running','paused','completed');
--   SELECT id, category FROM tasks WHERE category NOT IN ('work','coding','design','meeting','personal');
--   SELECT id, priority FROM tasks WHERE priority NOT IN (1, 5, 10);
-- Then run these in a follow-up migration to fully enable enforcement:
--   ALTER TABLE public.tasks VALIDATE CONSTRAINT tasks_status_check;
--   ALTER TABLE public.tasks VALIDATE CONSTRAINT tasks_category_check;
--   ALTER TABLE public.tasks VALIDATE CONSTRAINT tasks_priority_check;

BEGIN;

ALTER TABLE public.tasks
  ADD CONSTRAINT tasks_status_check
    CHECK (status IN ('pending', 'running', 'paused', 'completed')) NOT VALID,
  ADD CONSTRAINT tasks_category_check
    CHECK (category IN ('work', 'coding', 'design', 'meeting', 'personal')) NOT VALID,
  ADD CONSTRAINT tasks_priority_check
    CHECK (priority IN (1, 5, 10)) NOT VALID;

COMMIT;
