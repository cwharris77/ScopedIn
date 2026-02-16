-- Fix tasks.user_id: add ON DELETE CASCADE so deleting a user deletes their tasks.
-- This was the only user-owned table missing CASCADE.
-- All other tables (projects, tags, templates, daily_logs, task_analyses, user_profiles)
-- already have ON DELETE CASCADE from auth.users.
--
-- tasks.project_id intentionally remains ON DELETE SET NULL so that
-- deleting a project unassigns tasks rather than deleting them.
ALTER TABLE public.tasks
  DROP CONSTRAINT tasks_user_id_fkey,
  ADD CONSTRAINT tasks_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
