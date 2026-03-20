-- projects (~3 per user)
INSERT INTO public.projects (id, name, color, user_id, created_at) VALUES
  -- Alice (demo account — screenshot-ready)
  ('aaaa0001-0000-4000-8000-000000000001', 'ScopedIn Launch',       '#087f8c', '11111111-1111-4111-8111-111111111111', NOW() - INTERVAL '30 days'),
  ('aaaa0001-0000-4000-8000-000000000002', 'Freelance: Horizon Co', '#6366f1', '11111111-1111-4111-8111-111111111111', NOW() - INTERVAL '25 days'),
  ('aaaa0001-0000-4000-8000-000000000003', 'Personal',              '#f59e0b', '11111111-1111-4111-8111-111111111111', NOW() - INTERVAL '20 days'),
  -- Bob (Engineer)
  ('bbbb0001-0000-4000-8000-000000000001', 'Auth System',        '#EF4444', '22222222-2222-4222-8222-222222222222', NOW() - INTERVAL '28 days'),
  ('bbbb0001-0000-4000-8000-000000000002', 'Performance Sprint', '#10b981', '22222222-2222-4222-8222-222222222222', NOW() - INTERVAL '14 days'),
  ('bbbb0001-0000-4000-8000-000000000003', 'Tech Debt',          '#8b5cf6', '22222222-2222-4222-8222-222222222222', NOW() - INTERVAL '21 days'),
  -- Charlie (Designer)
  ('cccc0001-0000-4000-8000-000000000001', 'Design System',        '#f97316', '33333333-3333-4333-8333-333333333333', NOW() - INTERVAL '30 days'),
  ('cccc0001-0000-4000-8000-000000000002', 'Onboarding Redesign',  '#ec4899', '33333333-3333-4333-8333-333333333333', NOW() - INTERVAL '18 days'),
  ('cccc0001-0000-4000-8000-000000000003', 'Mobile App',           '#14b8a6', '33333333-3333-4333-8333-333333333333', NOW() - INTERVAL '12 days')
ON CONFLICT (id) DO NOTHING;

-- Cooper's projects
INSERT INTO public.projects (id, name, color, user_id, created_at) VALUES
  ('cc000001-0000-4000-8000-000000000001', 'ScopedIn',  '#087f8c', '55555555-5555-4555-8555-555555555555', NOW() - INTERVAL '40 days'),
  ('cc000001-0000-4000-8000-000000000002', 'Day Job',   '#3b82f6', '55555555-5555-4555-8555-555555555555', NOW() - INTERVAL '40 days'),
  ('cc000001-0000-4000-8000-000000000003', 'Personal',  '#f59e0b', '55555555-5555-4555-8555-555555555555', NOW() - INTERVAL '40 days')
ON CONFLICT (id) DO NOTHING;
