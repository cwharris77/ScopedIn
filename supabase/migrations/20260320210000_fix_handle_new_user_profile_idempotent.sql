-- handle_new_user_profile must be idempotent: on_anon_user_created fires
-- before it (alphabetically) and already inserts the profile row for anon
-- users. Without ON CONFLICT DO NOTHING the second INSERT throws a duplicate
-- key error and rolls back the entire auth.users INSERT.
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
