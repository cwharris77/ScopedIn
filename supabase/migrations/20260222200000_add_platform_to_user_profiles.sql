-- Add platform to user_profiles for admin filtering (web vs mobile)
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS platform TEXT CHECK (platform IN ('web', 'mobile'));

-- Allow users to update their own profile (for platform tracking on sign-in)
CREATE POLICY "Users can update their own profile"
  ON public.user_profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
