-- Add completion_notes to tasks
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS completion_notes text;
