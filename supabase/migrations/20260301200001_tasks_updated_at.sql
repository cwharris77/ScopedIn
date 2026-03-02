-- Add updated_at to tasks.
-- Backfill existing rows with created_at so the column reflects the last known modification.
-- Follows the same pattern as user_profiles.handle_user_profile_updated_at.

ALTER TABLE public.tasks
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.tasks SET updated_at = created_at;

CREATE OR REPLACE FUNCTION public.handle_tasks_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_task_updated
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_tasks_updated_at();
