-- Drop deprecated category column from tasks.
-- Category was replaced by tags for task classification.
ALTER TABLE public.tasks DROP COLUMN IF EXISTS category;
