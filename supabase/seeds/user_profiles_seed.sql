-- user_profiles
-- auth_users_seed runs first; handle_new_user_profile inserts a row per user.
INSERT INTO public.user_profiles (id, created_at, updated_at) VALUES
  ('11111111-1111-4111-8111-111111111111', NOW(), NOW()),
  ('22222222-2222-4222-8222-222222222222', NOW(), NOW()),
  ('33333333-3333-4333-8333-333333333333', NOW(), NOW()),
  ('44444444-4444-4444-8444-444444444444', NOW(), NOW())
ON CONFLICT (id) DO UPDATE SET
  updated_at = EXCLUDED.updated_at;

INSERT INTO public.user_profiles (id, created_at, updated_at) VALUES
  ('55555555-5555-4555-8555-555555555555', NOW() - INTERVAL '40 days', NOW())
ON CONFLICT (id) DO UPDATE SET
  created_at = EXCLUDED.created_at,
  updated_at = EXCLUDED.updated_at;
