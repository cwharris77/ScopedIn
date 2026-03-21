-- Seed realistic demo tasks when a new anonymous user signs in.
-- The trigger fires on auth.users INSERT for any anon user.

CREATE OR REPLACE FUNCTION public.seed_demo_tasks(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
  today DATE := CURRENT_DATE;
BEGIN
  INSERT INTO public.tasks (user_id, name, description, estimated_minutes, priority, status, due_date, actual_seconds, completed_at)
  VALUES
    -- === Completed tasks (spread over past 3 weeks for analytics) ===
    (p_user_id,
     'Review project proposal',
     'Go through the Q2 proposal and leave comments for the team.',
     45, 5, 'completed',
     (today - INTERVAL '1 day')::timestamptz,
     2340,
     (today - INTERVAL '1 day' + INTERVAL '10 hours')::timestamptz),

    (p_user_id,
     'Set up staging environment',
     'Provision a staging server and deploy the latest build for QA.',
     90, 10, 'completed',
     (today - INTERVAL '2 days')::timestamptz,
     5820,
     (today - INTERVAL '2 days' + INTERVAL '9 hours')::timestamptz),

    (p_user_id,
     'Write unit tests for auth module',
     'Cover the login, logout, and token refresh flows.',
     60, 5, 'completed',
     (today - INTERVAL '4 days')::timestamptz,
     3900,
     (today - INTERVAL '4 days' + INTERVAL '14 hours')::timestamptz),

    (p_user_id,
     'Design system audit',
     'Identify inconsistent spacing, colours, and type scales across the product.',
     120, 5, 'completed',
     (today - INTERVAL '6 days')::timestamptz,
     6600,
     (today - INTERVAL '6 days' + INTERVAL '11 hours')::timestamptz),

    (p_user_id,
     'Prep Q1 retrospective slides',
     'Gather metrics, write talking points, and build the slide deck.',
     45, 5, 'completed',
     (today - INTERVAL '7 days')::timestamptz,
     2100,
     (today - INTERVAL '7 days' + INTERVAL '15 hours')::timestamptz),

    (p_user_id,
     'Fix pagination bug on dashboard',
     'Page 2 of the task list returns an empty array — investigate the offset logic.',
     30, 10, 'completed',
     (today - INTERVAL '9 days')::timestamptz,
     2700,
     (today - INTERVAL '9 days' + INTERVAL '10 hours')::timestamptz),

    (p_user_id,
     'Update README with local setup steps',
     'Document the env vars, seed command, and how to run the dev server.',
     20, 1, 'completed',
     (today - INTERVAL '11 days')::timestamptz,
     900,
     (today - INTERVAL '11 days' + INTERVAL '9 hours')::timestamptz),

    (p_user_id,
     'Accessibility review on forms',
     'Run axe on all form pages and fix any critical violations.',
     60, 5, 'completed',
     (today - INTERVAL '13 days')::timestamptz,
     4800,
     (today - INTERVAL '13 days' + INTERVAL '13 hours')::timestamptz),

    (p_user_id,
     'Migrate legacy API endpoints to v2',
     'Update all client calls to use the new base URL and response format.',
     90, 10, 'completed',
     (today - INTERVAL '15 days')::timestamptz,
     7200,
     (today - INTERVAL '15 days' + INTERVAL '11 hours')::timestamptz),

    (p_user_id,
     'Draft blog post: launch announcement',
     'Write first draft of the launch post for the engineering blog.',
     60, 1, 'completed',
     (today - INTERVAL '18 days')::timestamptz,
     3300,
     (today - INTERVAL '18 days' + INTERVAL '16 hours')::timestamptz),

    (p_user_id,
     'Triage open GitHub issues',
     'Label, prioritise, and close stale issues from the past two months.',
     30, 1, 'completed',
     (today - INTERVAL '20 days')::timestamptz,
     1500,
     (today - INTERVAL '20 days' + INTERVAL '10 hours')::timestamptz),

    -- === Active / upcoming tasks ===
    (p_user_id,
     'Write weekly update',
     'Summarise progress from this week and share with stakeholders.',
     30, 5, 'paused',
     today::timestamptz,
     480,
     NULL),

    (p_user_id,
     'Fix login bug reported by QA',
     'Users on iOS 18 can''t complete the OAuth flow — investigate and patch.',
     60, 10, 'pending',
     today::timestamptz,
     NULL,
     NULL),

    (p_user_id,
     'Update onboarding copy',
     'Marketing asked for fresher language on steps 2 and 3 of the welcome flow.',
     20, 5, 'pending',
     (today + INTERVAL '1 day')::timestamptz,
     NULL,
     NULL),

    (p_user_id,
     'Research competitor pricing',
     'Check what similar tools charge and update the pricing comparison doc.',
     30, 1, 'pending',
     NULL,
     NULL,
     NULL),

    (p_user_id,
     'Book team lunch for Thursday',
     NULL,
     15, 1, 'pending',
     (today + INTERVAL '3 days')::timestamptz,
     NULL,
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

    -- Give anon demo users Pro access so they can explore all features.
    -- Use INSERT ... ON CONFLICT because trigger fire order is alphabetical:
    -- on_anon_user_created < on_auth_user_created_profile, so the profile row
    -- may not exist yet when this runs.
    INSERT INTO public.user_profiles (id, tier)
    VALUES (NEW.id, 'pro')
    ON CONFLICT (id) DO UPDATE SET tier = 'pro';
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
