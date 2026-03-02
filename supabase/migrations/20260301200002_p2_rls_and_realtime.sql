-- P2 RLS cleanup and realtime removal.

-- ---------------------------------------------------------------------------
-- user_goals: replace FOR ALL with explicit per-operation policies.
-- FOR ALL hides missing coverage and makes per-operation restrictions harder later.
-- The (SELECT auth.uid()) form was already applied in 20260301000001.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can manage their own goals" ON public.user_goals;

CREATE POLICY "Users can select their own goals"
  ON public.user_goals FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert their own goals"
  ON public.user_goals FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update their own goals"
  ON public.user_goals FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete their own goals"
  ON public.user_goals FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- ---------------------------------------------------------------------------
-- task_analyses: add DELETE policy so users can prune their own analyses.
-- Without it the table grows indefinitely with no user-side recourse.
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can delete their own analyses"
  ON public.task_analyses FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- ---------------------------------------------------------------------------
-- goal_checkpoints: add DELETE policy.
-- Checkpoints are computed values so UPDATE is intentionally omitted —
-- corrections should go through the edge function that creates them.
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can delete their own checkpoints"
  ON public.goal_checkpoints FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- ---------------------------------------------------------------------------
-- Realtime: remove tasks from the publication.
-- The app uses manual refetch; the publication adds WAL overhead and
-- Supabase charges for realtime row reads with no consumer on the other end.
-- ---------------------------------------------------------------------------
ALTER PUBLICATION supabase_realtime DROP TABLE public.tasks;
