-- auth.users
-- Users: alice@test.com, bob@test.com, charlie@test.com, admin@scopedin.com (password: password123)
-- User IDs: Alice 11111111-..., Bob 22222222-..., Charlie 33333333-..., Admin 44444444-4444-4444-8444-444444444444
--
-- GoTrue scans string columns into Go strings (not pointers), so NULLs cause scan errors.
-- We must explicitly set email_change, phone_change, and token columns to empty strings.
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
  phone_change, phone_change_token, reauthentication_token,
  raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous
)
VALUES
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'alice@test.com', extensions.crypt('password123', extensions.gen_salt('bf')),
   NOW(), NOW(), NOW(), '', '', '', '', '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', false, false),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bob@test.com', extensions.crypt('password123', extensions.gen_salt('bf')),
   NOW(), NOW(), NOW(), '', '', '', '', '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', false, false),
  ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'charlie@test.com', extensions.crypt('password123', extensions.gen_salt('bf')),
   NOW(), NOW(), NOW(), '', '', '', '', '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', false, false),
  ('44444444-4444-4444-8444-444444444444', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@scopedin.com', extensions.crypt('password123', extensions.gen_salt('bf')),
   NOW(), NOW(), NOW(), '', '', '', '', '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', false, false)
ON CONFLICT (id) DO UPDATE SET
  encrypted_password = EXCLUDED.encrypted_password,
  updated_at = NOW();

-- Cooper (cwharris365@gmail.com — free tier, realistic indie-dev data for screenshots)
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
  phone_change, phone_change_token, reauthentication_token,
  raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous
)
VALUES
  ('55555555-5555-4555-8555-555555555555', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cwharris365@gmail.com', extensions.crypt('password123', extensions.gen_salt('bf')),
   NOW(), NOW(), NOW(), '', '', '', '', '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', false, false)
ON CONFLICT (id) DO UPDATE SET
  encrypted_password = EXCLUDED.encrypted_password,
  updated_at = NOW();
