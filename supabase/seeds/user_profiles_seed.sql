-- user_profiles (tier: alice=pro, bob/charlie=free, admin=pro)
INSERT INTO public.user_profiles (id, tier, created_at, updated_at) VALUES
  ('11111111-1111-4111-8111-111111111111', 'pro',  NOW(), NOW()),
  ('22222222-2222-4222-8222-222222222222', 'free', NOW(), NOW()),
  ('33333333-3333-4333-8333-333333333333', 'free', NOW(), NOW()),
  ('44444444-4444-4444-8444-444444444444', 'pro',  NOW(), NOW())
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_profiles (id, tier, created_at, updated_at) VALUES
  ('55555555-5555-4555-8555-555555555555', 'free', NOW() - INTERVAL '40 days', NOW())
ON CONFLICT (id) DO NOTHING;
