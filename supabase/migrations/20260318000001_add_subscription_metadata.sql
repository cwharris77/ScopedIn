-- Add subscription metadata columns to user_profiles
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS subscription_provider TEXT,
  ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS revenuecat_app_user_id TEXT;

COMMENT ON COLUMN public.user_profiles.subscription_provider IS 'stripe, play_store, app_store, or null (manual/free)';
COMMENT ON COLUMN public.user_profiles.subscription_expires_at IS 'When the current subscription period ends; null for lifetime or free';
COMMENT ON COLUMN public.user_profiles.revenuecat_app_user_id IS 'RevenueCat app_user_id — matches Supabase user id';

-- Explicitly lock subscription/tier columns so they can only be written by the
-- service role (via revenuecat-webhook edge function). Without this policy,
-- any future UPDATE policy for user-editable profile fields (e.g. display_name)
-- would silently expose these columns to client writes.
--
-- Authenticated users may UPDATE their own row only if they do NOT change
-- tier, subscription_provider, subscription_expires_at, or revenuecat_app_user_id.
CREATE POLICY "Users cannot modify subscription fields"
  ON public.user_profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND tier = (SELECT p.tier FROM public.user_profiles p WHERE p.id = (SELECT auth.uid()))
    AND subscription_provider IS NOT DISTINCT FROM (
      SELECT p.subscription_provider FROM public.user_profiles p WHERE p.id = (SELECT auth.uid())
    )
    AND subscription_expires_at IS NOT DISTINCT FROM (
      SELECT p.subscription_expires_at FROM public.user_profiles p WHERE p.id = (SELECT auth.uid())
    )
    AND revenuecat_app_user_id IS NOT DISTINCT FROM (
      SELECT p.revenuecat_app_user_id FROM public.user_profiles p WHERE p.id = (SELECT auth.uid())
    )
  );
