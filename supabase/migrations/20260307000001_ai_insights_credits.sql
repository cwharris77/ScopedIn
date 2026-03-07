-- AI insights credit-based system
-- Replaces time-based cache (7d free, 3d pro) with credits: regen daily or after N tasks until credits run out.
-- Free: 7 credits/week. Pro: 30 credits/week. 5 tasks minimum to unlock first analysis.

BEGIN;

-- Credits table: one row per user, created by trigger or backfill
CREATE TABLE public.ai_insights_credits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  credits int NOT NULL DEFAULT 0,
  reset_at timestamptz NOT NULL
);

ALTER TABLE public.ai_insights_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own credits"
  ON public.ai_insights_credits FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update own credits"
  ON public.ai_insights_credits FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- No INSERT for users; rows created by trigger + migration backfill

-- Backfill existing users with free-tier credits (7/week)
INSERT INTO public.ai_insights_credits (user_id, credits, reset_at)
SELECT id, 7, NOW() + interval '7 days'
FROM public.user_profiles
ON CONFLICT (user_id) DO NOTHING;

-- Pro users get 30 credits
UPDATE public.ai_insights_credits c
SET credits = 30, reset_at = NOW() + interval '7 days'
FROM public.user_profiles p
WHERE c.user_id = p.id AND p.tier = 'pro';

-- Trigger: create credits row when new user profile is created
CREATE OR REPLACE FUNCTION public.handle_new_user_ai_credits()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.ai_insights_credits (user_id, credits, reset_at)
  VALUES (NEW.id, 7, NOW() + interval '7 days');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_user_profile_created_ai_credits
  AFTER INSERT ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user_ai_credits();

COMMIT;
