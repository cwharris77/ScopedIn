-- Fix P0: tasks.status and tasks.category have no CHECK constraints.
-- Any string could be inserted. Enforce the values the app actually uses.
-- Priority is an integer enum (1=low, 5=medium, 10=high) — constrain that too.

BEGIN;

ALTER TABLE public.tasks
  ADD CONSTRAINT tasks_status_check
    CHECK (status IN ('pending', 'running', 'paused', 'completed')),
  ADD CONSTRAINT tasks_category_check
    CHECK (category IN ('work', 'coding', 'design', 'meeting', 'personal')),
  ADD CONSTRAINT tasks_priority_check
    CHECK (priority IN (1, 5, 10));

COMMIT;
