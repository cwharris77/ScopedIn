-- Fix P0: RLS policies using bare auth.uid() instead of (SELECT auth.uid()).
-- Bare calls re-evaluate auth.uid() once per row instead of once per query.
-- Affected tables: tasks (INSERT only), user_profiles, user_goals,
--   goal_checkpoints, user_milestones.

BEGIN;

-- ---------------------------------------------------------------------------
-- tasks: INSERT policy was missing TO authenticated
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Enable insert for users based on user_id" ON public.tasks;

CREATE POLICY "Enable insert for users based on user_id"
  ON public.tasks FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);


-- ---------------------------------------------------------------------------
-- user_profiles: SELECT policy used bare auth.uid()
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users can view their own profile" ON public.user_profiles;

CREATE POLICY "Users can view their own profile"
  ON public.user_profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);


-- ---------------------------------------------------------------------------
-- user_goals: FOR ALL policy used bare auth.uid()
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users can manage their own goals" ON public.user_goals;

CREATE POLICY "Users can manage their own goals"
  ON public.user_goals FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);


-- ---------------------------------------------------------------------------
-- goal_checkpoints: SELECT + INSERT policies used bare auth.uid()
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users can view their own checkpoints" ON public.goal_checkpoints;
DROP POLICY IF EXISTS "Users can insert their own checkpoints" ON public.goal_checkpoints;

CREATE POLICY "Users can view their own checkpoints"
  ON public.goal_checkpoints FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert their own checkpoints"
  ON public.goal_checkpoints FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);


-- ---------------------------------------------------------------------------
-- user_milestones: SELECT + INSERT policies used bare auth.uid()
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users can view their own milestones" ON public.user_milestones;
DROP POLICY IF EXISTS "Users can insert their own milestones" ON public.user_milestones;

CREATE POLICY "Users can view their own milestones"
  ON public.user_milestones FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert their own milestones"
  ON public.user_milestones FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

COMMIT;
