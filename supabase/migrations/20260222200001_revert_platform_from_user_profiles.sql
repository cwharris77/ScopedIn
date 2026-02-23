-- Revert platform from user_profiles; use PostHog for traffic-based web/mobile metrics
DROP POLICY IF EXISTS "Users can update their own profile" ON public.user_profiles;
ALTER TABLE public.user_profiles DROP COLUMN IF EXISTS platform;
