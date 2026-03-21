-- Seed realistic demo tasks when a new anonymous user signs in.
-- The trigger fires on auth.users INSERT for any anon user.

CREATE OR REPLACE FUNCTION public.seed_demo_tasks(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
  today DATE := CURRENT_DATE;
BEGIN
  INSERT INTO public.tasks (user_id, name, description, estimated_minutes, priority, status, due_date, actual_seconds)
  VALUES
    -- Completed task to show the timer + history
    (p_user_id,
     'Review project proposal',
     'Go through the Q2 proposal and leave comments for the team.',
     45, 5, 'completed',
     (today - INTERVAL '1 day')::timestamptz,
     2340),

    -- Paused task (shows timer state)
    (p_user_id,
     'Write weekly update',
     'Summarise progress from this week and share with stakeholders.',
     30, 5, 'paused',
     today::timestamptz,
     480),

    -- Pending high-priority task due today
    (p_user_id,
     'Fix login bug reported by QA',
     'Users on iOS 18 can''t complete the OAuth flow — investigate and patch.',
     60, 10, 'pending',
     today::timestamptz,
     NULL),

    -- Pending medium-priority task due tomorrow
    (p_user_id,
     'Update onboarding copy',
     'Marketing asked for fresher language on steps 2 and 3 of the welcome flow.',
     20, 5, 'pending',
     (today + INTERVAL '1 day')::timestamptz,
     NULL),

    -- Low-priority task with no due date
    (p_user_id,
     'Research competitor pricing',
     'Check what similar tools charge and update the pricing comparison doc.',
     30, 1, 'pending',
     NULL,
     NULL),

    -- Quick task to show variety
    (p_user_id,
     'Book team lunch for Thursday',
     NULL,
     15, 1, 'pending',
     (today + INTERVAL '3 days')::timestamptz,
     NULL);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Revoke direct client access — this function is only safe to call from the
-- trigger (which runs as postgres). Exposing it as an RPC would let any user
-- seed tasks for an arbitrary UUID.
REVOKE ALL ON FUNCTION public.seed_demo_tasks(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.seed_demo_tasks(UUID) FROM anon;
REVOKE ALL ON FUNCTION public.seed_demo_tasks(UUID) FROM authenticated;

-- Trigger function — only seeds for anonymous users
CREATE OR REPLACE FUNCTION public.handle_new_anon_user()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_anonymous IS TRUE THEN
    -- Guard against duplicate seeding (e.g. double-fire in test/seed scripts)
    IF NOT EXISTS (SELECT 1 FROM public.tasks WHERE user_id = NEW.id) THEN
      PERFORM public.seed_demo_tasks(NEW.id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Revoke direct calls for defence-in-depth (trigger functions return TRIGGER so
-- PostgREST won't expose them, but REVOKE makes intent explicit).
REVOKE ALL ON FUNCTION public.handle_new_anon_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_anon_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_anon_user() FROM authenticated;

-- Drop first in case this migration is re-run via db reset
DROP TRIGGER IF EXISTS on_anon_user_created ON auth.users;

CREATE TRIGGER on_anon_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_anon_user();
