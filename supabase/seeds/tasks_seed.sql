-- tasks (~9 per user, 27 total)
-- Statuses: pending, running, paused, completed
-- Categories: work, coding, design, meeting, personal
-- Priorities: 1 (low), 5 (medium), 10 (high)
INSERT INTO public.tasks (id, name, description, priority, category, status, estimated_minutes, actual_seconds, user_id, project_id, started_at, completed_at, created_at) VALUES

  -- ========== Alice ==========
  -- App Launch project
  ('aaaa1001-0000-4000-8000-000000000001', 'Design onboarding screens',  'Map all steps and create high-fidelity mocks for new user flow', 10, 'design',   'running',   120, 3600,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NOW() - INTERVAL '1 day',   NULL,                        NOW() - INTERVAL '2 days'),
  ('aaaa1001-0000-4000-8000-000000000002', 'Write App Store copy',       'Craft title, subtitle, and description for App Store listing',   5,  'work',     'completed', 45,  2880,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NOW() - INTERVAL '5 days',  NOW() - INTERVAL '4 days',  NOW() - INTERVAL '6 days'),
  ('aaaa1001-0000-4000-8000-000000000003', 'Submit for App Review',      'Final QA pass and submit binary to Apple and Google review',    10, 'work',     'pending',   30,  0,     '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NULL,                       NULL,                        NOW() - INTERVAL '1 day'),

  -- Freelance: Horizon Co project
  ('aaaa1001-0000-4000-8000-000000000004', 'Redesign landing page',      'Full visual refresh of hero, features, and pricing sections',   10, 'design',   'paused',    180, 5400,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000002', NOW() - INTERVAL '3 days',  NULL,                        NOW() - INTERVAL '4 days'),
  ('aaaa1001-0000-4000-8000-000000000005', 'Send project invoice',       'Invoice for March deliverables — due on the 1st',               1,  'work',     'pending',   15,  0,     '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000002', NULL,                       NULL,                        NOW() - INTERVAL '1 day'),
  ('aaaa1001-0000-4000-8000-000000000006', 'Client strategy call',       'Quarterly review and roadmap planning with Horizon Co team',    5,  'meeting',  'completed', 60,  4200,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000002', NOW() - INTERVAL '7 days',  NOW() - INTERVAL '7 days',  NOW() - INTERVAL '8 days'),

  -- Personal project
  ('aaaa1001-0000-4000-8000-000000000007', 'Weekly review & planning',   'Reflect on last week, set priorities for the week ahead',        5,  'work',     'completed', 30,  1980,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000003', NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
  ('aaaa1001-0000-4000-8000-000000000008', 'Read: Deep Work ch. 5',      'Continue reading and take notes on the Deep Work chapter',       1,  'personal', 'pending',   30,  0,     '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000003', NULL,                       NULL,                        NOW() - INTERVAL '1 day'),
  ('aaaa1001-0000-4000-8000-000000000009', 'Set April intentions',       'Write goals, habits, and focus areas for the month ahead',       5,  'personal', 'pending',   45,  0,     '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000003', NULL,                       NULL,                        NOW() - INTERVAL '1 day'),

  -- ========== Bob (Engineer) ==========
  -- Auth System project
  ('bbbb1001-0000-4000-8000-000000000001', 'Fix auth token refresh',     'Token refresh fails silently when session expires',     10, 'coding',  'completed', 120, 8400,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000001', NOW() - INTERVAL '22 days', NOW() - INTERVAL '21 days', NOW() - INTERVAL '23 days'),
  ('bbbb1001-0000-4000-8000-000000000002', 'Add OAuth2 PKCE flow',       'Implement PKCE for mobile auth security',              10, 'coding',  'running',   240, 7200,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000001', NOW() - INTERVAL '3 days',  NULL,                        NOW() - INTERVAL '5 days'),
  ('bbbb1001-0000-4000-8000-000000000003', 'Write auth middleware tests', 'Unit and integration tests for auth middleware',       5,  'coding',  'pending',   90,  0,     '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000001', NULL,                       NULL,                        NOW() - INTERVAL '2 days'),

  -- Performance Sprint project
  ('bbbb1001-0000-4000-8000-000000000004', 'Profile API endpoints',      'Identify slowest endpoints with flame graphs',         5,  'coding',  'completed', 60,  4500,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000002', NOW() - INTERVAL '10 days', NOW() - INTERVAL '9 days',  NOW() - INTERVAL '11 days'),
  ('bbbb1001-0000-4000-8000-000000000005', 'Optimize task list query',    'Add index and reduce N+1 on task list endpoint',       10, 'coding',  'completed', 90,  5400,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000002', NOW() - INTERVAL '8 days',  NOW() - INTERVAL '7 days',  NOW() - INTERVAL '9 days'),
  ('bbbb1001-0000-4000-8000-000000000006', 'Add Redis caching layer',    'Cache frequently accessed data in Redis',              5,  'coding',  'paused',    180, 3600,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000002', NOW() - INTERVAL '5 days',  NULL,                        NOW() - INTERVAL '6 days'),

  -- Tech Debt project
  ('bbbb1001-0000-4000-8000-000000000007', 'Upgrade to Node 22',         'Update runtime and fix breaking changes',              1,  'coding',  'completed', 60,  3000,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000003', NOW() - INTERVAL '16 days', NOW() - INTERVAL '15 days', NOW() - INTERVAL '17 days'),
  ('bbbb1001-0000-4000-8000-000000000008', 'Remove deprecated API calls','Clean up v1 API usage across codebase',                1,  'coding',  'pending',   120, 0,     '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000003', NULL,                       NULL,                        NOW() - INTERVAL '3 days'),
  ('bbbb1001-0000-4000-8000-000000000009', 'Daily standup',              'Quick sync with the team',                             1,  'meeting', 'completed', 15,  900,   '22222222-2222-4222-8222-222222222222', NULL,                                   NOW() - INTERVAL '1 day',  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),

  -- ========== Charlie (Designer) ==========
  -- Design System project
  ('cccc1001-0000-4000-8000-000000000001', 'Audit existing components',   'Catalog all UI components and inconsistencies',       5,  'design',  'completed', 120, 7800,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000001', NOW() - INTERVAL '26 days', NOW() - INTERVAL '25 days', NOW() - INTERVAL '27 days'),
  ('cccc1001-0000-4000-8000-000000000002', 'Create color token system',   'Define semantic color tokens for light/dark themes',  10, 'design',  'completed', 90,  6600,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000001', NOW() - INTERVAL '20 days', NOW() - INTERVAL '19 days', NOW() - INTERVAL '21 days'),
  ('cccc1001-0000-4000-8000-000000000003', 'Build button component spec', 'Define all button variants, sizes, and states',       5,  'design',  'running',   60,  2400,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000001', NOW() - INTERVAL '2 days',  NULL,                        NOW() - INTERVAL '3 days'),

  -- Onboarding Redesign project
  ('cccc1001-0000-4000-8000-000000000004', 'Map current onboarding flow', 'Document all screens and decision points',            5,  'design',  'completed', 45,  3000,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000002', NOW() - INTERVAL '15 days', NOW() - INTERVAL '14 days', NOW() - INTERVAL '16 days'),
  ('cccc1001-0000-4000-8000-000000000005', 'Design welcome screens',      'High-fidelity mocks for new onboarding welcome',     10, 'design',  'completed', 90,  5400,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000002', NOW() - INTERVAL '12 days', NOW() - INTERVAL '11 days', NOW() - INTERVAL '13 days'),
  ('cccc1001-0000-4000-8000-000000000006', 'User test new onboarding',    'Run 5 usability tests on new onboarding prototype',  10, 'meeting', 'paused',    120, 3600,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000002', NOW() - INTERVAL '4 days',  NULL,                        NOW() - INTERVAL '5 days'),

  -- Mobile App project
  ('cccc1001-0000-4000-8000-000000000007', 'Design bottom nav icons',     'Create custom icons for tab bar navigation',          5,  'design',  'completed', 60,  4200,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000003', NOW() - INTERVAL '9 days',  NOW() - INTERVAL '8 days',  NOW() - INTERVAL '10 days'),
  ('cccc1001-0000-4000-8000-000000000008', 'Prototype swipe gestures',    'Interactive prototype for task swipe actions',         5,  'design',  'pending',   90,  0,     '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000003', NULL,                       NULL,                        NOW() - INTERVAL '2 days'),
  ('cccc1001-0000-4000-8000-000000000009', 'Review PR with dev team',     'Walk through implementation of new components',       1,  'meeting', 'pending',   30,  0,     '33333333-3333-4333-8333-333333333333', NULL,                                   NULL,                       NULL,                        NOW() - INTERVAL '1 day')

ON CONFLICT (id) DO NOTHING;
