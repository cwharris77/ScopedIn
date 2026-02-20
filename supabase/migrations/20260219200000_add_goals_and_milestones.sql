-- AI Analysis Goals & Milestones
-- Enables: user-defined goals, checkpoint tracking (met/missed), memorable milestones

-- =============================================================================
-- user_goals: what the user is aiming for
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.user_goals (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('accuracy', 'consistency', 'cadence', 'custom')),

  -- Goal definition
  target_value numeric,
  target_unit text,
  window_days integer DEFAULT 7,

  -- Optional: scope (per project, per tag)
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  tag_id uuid REFERENCES public.tags(id) ON DELETE SET NULL,

  -- Meta
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.user_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own goals"
  ON public.user_goals FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_user_goals_user_active ON public.user_goals (user_id, is_active) WHERE is_active;

-- =============================================================================
-- goal_checkpoints: did the user meet their goal in this window?
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.goal_checkpoints (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id uuid REFERENCES public.user_goals(id) ON DELETE CASCADE,

  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,

  achieved boolean NOT NULL,
  actual_value numeric,
  task_count integer DEFAULT 0,

  created_at timestamptz DEFAULT now() NOT NULL,

  UNIQUE (goal_id, window_start)
);

ALTER TABLE public.goal_checkpoints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own checkpoints"
  ON public.goal_checkpoints FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Only service role or edge function can insert (computed)
CREATE POLICY "Users can insert their own checkpoints"
  ON public.goal_checkpoints FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_goal_checkpoints_user_window ON public.goal_checkpoints (user_id, window_end DESC);
CREATE INDEX idx_goal_checkpoints_goal ON public.goal_checkpoints (goal_id, window_start DESC);

-- =============================================================================
-- user_milestones: "First time you hit X!" — memorable wins
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.user_milestones (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  milestone_type text NOT NULL,
  achieved_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb,

  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.user_milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own milestones"
  ON public.user_milestones FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own milestones"
  ON public.user_milestones FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_user_milestones_user ON public.user_milestones (user_id, achieved_at DESC);

-- =============================================================================
-- Extend task_analyses for goals/milestones context (optional)
-- =============================================================================
ALTER TABLE public.task_analyses
  ADD COLUMN IF NOT EXISTS goals_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS milestones_hit jsonb;

COMMENT ON TABLE public.user_goals IS 'User-defined or AI-suggested scoping goals (e.g. 85% accuracy weekly)';
COMMENT ON TABLE public.goal_checkpoints IS 'Computed: did user meet goal in each time window?';
COMMENT ON TABLE public.user_milestones IS 'Memorable first-time achievements (e.g. first 90% week)';
