-- Add recurrence support to tasks.
-- recurrence_interval: NULL = one-off, 'daily'/'weekly'/'monthly' = repeating.
ALTER TABLE public.tasks
  ADD COLUMN recurrence_interval text
    CHECK (recurrence_interval IN ('daily', 'weekly', 'monthly'));
