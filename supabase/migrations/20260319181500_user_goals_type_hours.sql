-- Allow weekly "hours tracked" goals (sum of actual_seconds on completed tasks).
ALTER TABLE public.user_goals DROP CONSTRAINT IF EXISTS user_goals_type_check;
ALTER TABLE public.user_goals ADD CONSTRAINT user_goals_type_check
  CHECK (type IN ('accuracy', 'consistency', 'cadence', 'custom', 'hours'));
