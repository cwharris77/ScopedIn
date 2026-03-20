-- tasks (~9 per user, 27 total)
-- Statuses: pending, running, paused, completed
-- Priorities: 1 (low), 5 (medium), 10 (high)
INSERT INTO public.tasks (id, name, description, priority, status, estimated_minutes, actual_seconds, user_id, project_id, started_at, completed_at, due_date, created_at) VALUES

  -- ========== Alice (demo account — screenshot-ready) ==========
  -- ScopedIn Launch project
  ('aaaa1001-0000-4000-8000-000000000001', 'Ship v1.0 to TestFlight',   'Submit build for internal testing and beta reviewers',            10,      'running',   60,  1800,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NOW() - INTERVAL '2 hours', NULL,                        (CURRENT_DATE + 1)::timestamptz, NOW() - INTERVAL '2 days'),
  ('aaaa1001-0000-4000-8000-000000000002', 'Record demo video',         '2-min walkthrough: tasks, projects, and AI insights',              10,      'pending',   45,  0,     '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NULL,                       NULL,                        (CURRENT_DATE + 2)::timestamptz, NOW() - INTERVAL '1 day'),
  ('aaaa1001-0000-4000-8000-000000000003', 'Write launch blog post',    'Announce ScopedIn: focus on one task, ship faster',              5,       'pending',   60,  0,     '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NULL,                       NULL,                        NULL,                        NOW() - INTERVAL '3 days'),
  ('aaaa1001-0000-4000-8000-000000000004', 'Finalize onboarding flow',  'Polish welcome screens and first-time user experience',            10,    'completed', 90,  5220,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NOW() - INTERVAL '4 days',  NOW() - INTERVAL '3 days',  NULL,                        NOW() - INTERVAL '5 days'),
  ('aaaa1001-0000-4000-8000-000000000005', 'App Store listing copy',    'Title, subtitle, screenshots, and description',                 5,       'completed', 45,  2700,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NOW() - INTERVAL '6 days',  NOW() - INTERVAL '5 days',  NULL,                        NOW() - INTERVAL '7 days'),

  -- Freelance: Horizon Co project
  ('aaaa1001-0000-4000-8000-000000000006', 'Send March invoice',        'Invoice for Horizon Co deliverables — due 1st',                   5,       'pending',   15,  0,     '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000002', NULL,                       NULL,                        (CURRENT_DATE + 5)::timestamptz, NOW() - INTERVAL '2 days'),
  ('aaaa1001-0000-4000-8000-000000000007', 'Client check-in call',      'Quarterly review and Q2 roadmap with Horizon Co',                 5,    'completed', 60,  3600,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000002', NOW() - INTERVAL '8 days',  NOW() - INTERVAL '8 days',  NULL,                        NOW() - INTERVAL '9 days'),

  -- Personal project
  ('aaaa1001-0000-4000-8000-000000000008', 'Weekly review',            'Reflect on wins, set focus for next week',                       5,   'completed', 30,  1920,  '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000003', NOW() - INTERVAL '1 day',  NOW() - INTERVAL '1 day',  NULL,                        NOW() - INTERVAL '2 days'),
  ('aaaa1001-0000-4000-8000-000000000009', 'Share with beta testers',   'Invite 5 friends to try ScopedIn and collect feedback',           10,      'pending',   30,  0,     '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', NULL,                       NULL,                        (CURRENT_DATE + 3)::timestamptz, NOW() - INTERVAL '1 day'),

  -- ========== Bob (Engineer) ==========
  -- Auth System project
  ('bbbb1001-0000-4000-8000-000000000001', 'Fix auth token refresh',     'Token refresh fails silently when session expires',     10,   'completed', 120, 8400,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000001', NOW() - INTERVAL '22 days', NOW() - INTERVAL '21 days', NULL, NOW() - INTERVAL '23 days'),
  ('bbbb1001-0000-4000-8000-000000000002', 'Add OAuth2 PKCE flow',       'Implement PKCE for mobile auth security',              10,   'running',   240, 7200,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000001', NOW() - INTERVAL '3 days',  NULL,                        NULL, NOW() - INTERVAL '5 days'),
  ('bbbb1001-0000-4000-8000-000000000003', 'Write auth middleware tests', 'Unit and integration tests for auth middleware',       5,    'pending',   90,  0,     '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000001', NULL,                       NULL,                        NULL, NOW() - INTERVAL '2 days'),

  -- Performance Sprint project
  ('bbbb1001-0000-4000-8000-000000000004', 'Profile API endpoints',      'Identify slowest endpoints with flame graphs',         5,    'completed', 60,  4500,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000002', NOW() - INTERVAL '10 days', NOW() - INTERVAL '9 days',  NULL, NOW() - INTERVAL '11 days'),
  ('bbbb1001-0000-4000-8000-000000000005', 'Optimize task list query',    'Add index and reduce N+1 on task list endpoint',       10,   'completed', 90,  5400,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000002', NOW() - INTERVAL '8 days',  NOW() - INTERVAL '7 days',  NULL, NOW() - INTERVAL '9 days'),
  ('bbbb1001-0000-4000-8000-000000000006', 'Add Redis caching layer',    'Cache frequently accessed data in Redis',              5,    'paused',    180, 3600,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000002', NOW() - INTERVAL '5 days',  NULL,                        NULL, NOW() - INTERVAL '6 days'),

  -- Tech Debt project
  ('bbbb1001-0000-4000-8000-000000000007', 'Upgrade to Node 22',         'Update runtime and fix breaking changes',              1,    'completed', 60,  3000,  '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000003', NOW() - INTERVAL '16 days', NOW() - INTERVAL '15 days', NULL, NOW() - INTERVAL '17 days'),
  ('bbbb1001-0000-4000-8000-000000000008', 'Remove deprecated API calls','Clean up v1 API usage across codebase',                1,    'pending',   120, 0,     '22222222-2222-4222-8222-222222222222', 'bbbb0001-0000-4000-8000-000000000003', NULL,                       NULL,                        NULL, NOW() - INTERVAL '3 days'),
  ('bbbb1001-0000-4000-8000-000000000009', 'Daily standup',              'Quick sync with the team',                             1,   'completed', 15,  900,   '22222222-2222-4222-8222-222222222222', NULL,                                   NOW() - INTERVAL '1 day',  NOW() - INTERVAL '1 day',   NULL, NOW() - INTERVAL '1 day'),

  -- ========== Charlie (Designer) ==========
  -- Design System project
  ('cccc1001-0000-4000-8000-000000000001', 'Audit existing components',   'Catalog all UI components and inconsistencies',       5,    'completed', 120, 7800,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000001', NOW() - INTERVAL '26 days', NOW() - INTERVAL '25 days', NULL, NOW() - INTERVAL '27 days'),
  ('cccc1001-0000-4000-8000-000000000002', 'Create color token system',   'Define semantic color tokens for light/dark themes',  10,   'completed', 90,  6600,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000001', NOW() - INTERVAL '20 days', NOW() - INTERVAL '19 days', NULL, NOW() - INTERVAL '21 days'),
  ('cccc1001-0000-4000-8000-000000000003', 'Build button component spec', 'Define all button variants, sizes, and states',       5,    'running',   60,  2400,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000001', NOW() - INTERVAL '2 days',  NULL,                        NULL, NOW() - INTERVAL '3 days'),

  -- Onboarding Redesign project
  ('cccc1001-0000-4000-8000-000000000004', 'Map current onboarding flow', 'Document all screens and decision points',            5,    'completed', 45,  3000,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000002', NOW() - INTERVAL '15 days', NOW() - INTERVAL '14 days', NULL, NOW() - INTERVAL '16 days'),
  ('cccc1001-0000-4000-8000-000000000005', 'Design welcome screens',      'High-fidelity mocks for new onboarding welcome',     10,   'completed', 90,  5400,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000002', NOW() - INTERVAL '12 days', NOW() - INTERVAL '11 days', NULL, NOW() - INTERVAL '13 days'),
  ('cccc1001-0000-4000-8000-000000000006', 'User test new onboarding',    'Run 5 usability tests on new onboarding prototype',  10,  'paused',    120, 3600,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000002', NOW() - INTERVAL '4 days',  NULL,                        NULL, NOW() - INTERVAL '5 days'),

  -- Mobile App project
  ('cccc1001-0000-4000-8000-000000000007', 'Design bottom nav icons',     'Create custom icons for tab bar navigation',          5,    'completed', 60,  4200,  '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000003', NOW() - INTERVAL '9 days',  NOW() - INTERVAL '8 days',  NULL, NOW() - INTERVAL '10 days'),
  ('cccc1001-0000-4000-8000-000000000008', 'Prototype swipe gestures',    'Interactive prototype for task swipe actions',         5,    'pending',   90,  0,     '33333333-3333-4333-8333-333333333333', 'cccc0001-0000-4000-8000-000000000003', NULL,                       NULL,                        NULL, NOW() - INTERVAL '2 days'),
  ('cccc1001-0000-4000-8000-000000000009', 'Review PR with dev team',     'Walk through implementation of new components',       1,   'pending',   30,  0,     '33333333-3333-4333-8333-333333333333', NULL,                                   NULL,                       NULL,                        NULL, NOW() - INTERVAL '1 day')

ON CONFLICT (id) DO NOTHING;

-- ========== Cooper (cwharris365@gmail.com — indie dev, free tier, screenshot-ready) ==========
-- Story: building ScopedIn on evenings/weekends alongside a day job.
-- Pattern: coding tasks run 40-60% over estimate; writing/ops tasks are spot-on.
-- Accuracy trend: started ~63%, now trending toward ~78%.
INSERT INTO public.tasks (id, name, description, priority, status, estimated_minutes, actual_seconds, user_id, project_id, started_at, completed_at, due_date, created_at) VALUES

  -- Week 1 (~38-37 days ago)
  ('cc001001-0000-4000-8000-000000000001', 'Set up Expo project + navigation',        'Expo Router, tab nav, basic screen stubs',                    5,  'completed', 60,  5700,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '38 days', NOW() - INTERVAL '38 days', NULL,                          NOW() - INTERVAL '40 days'),
  ('cc001001-0000-4000-8000-000000000002', 'Build task list UI',                      'FlatList, task cards, swipe-to-complete gesture',             5,  'completed', 90,  8880,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '37 days', NOW() - INTERVAL '37 days', NULL,                          NOW() - INTERVAL '39 days'),
  ('cc001001-0000-4000-8000-000000000003', 'Set up EAS + first test build',           'Configure eas.json, trigger initial Android build',           1,  'completed', 15,  840,   '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '37 days', NOW() - INTERVAL '37 days', NULL,                          NOW() - INTERVAL '39 days'),

  -- Week 2 (~31-30 days ago)
  ('cc001001-0000-4000-8000-000000000004', 'Implement Supabase auth',                 'Email/password sign-up, session handling, protected routes',  10, 'completed', 120, 11820, '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '31 days', NOW() - INTERVAL '31 days', NULL,                          NOW() - INTERVAL '35 days'),
  ('cc001001-0000-4000-8000-000000000005', 'Write technical spec: task data model',   'Define task schema, status enum, estimated vs actual fields', 5,  'completed', 60,  3300,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000002', NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days', NULL,                          NOW() - INTERVAL '32 days'),
  ('cc001001-0000-4000-8000-000000000006', 'Debug Supabase auth callback',            'OAuth redirect not firing on Android — turned out to be deep link config', 10, 'completed', 30, 4200, '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days', NULL, NOW() - INTERVAL '31 days'),

  -- Week 3 (~24-22 days ago)
  ('cc001001-0000-4000-8000-000000000007', 'Build project + tag management',          'CRUD for projects/tags, color picker, associate with tasks',  5,  'completed', 90,  8580,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '24 days', NOW() - INTERVAL '24 days', NULL,                          NOW() - INTERVAL '28 days'),
  ('cc001001-0000-4000-8000-000000000008', 'Code review: authentication PR',          'Review teammate auth refactor, leave comments',               5,  'completed', 45,  2400,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000002', NOW() - INTERVAL '23 days', NOW() - INTERVAL '23 days', NULL,                          NOW() - INTERVAL '25 days'),
  ('cc001001-0000-4000-8000-000000000009', 'Write App Store description',             'Title, subtitle, screenshots caption copy, keywords',         5,  'completed', 45,  2520,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '23 days', NOW() - INTERVAL '23 days', NULL,                          NOW() - INTERVAL '25 days'),
  ('cc001001-0000-4000-8000-000000000010', 'Add time tracking (start/stop timer)',    'Elapsed timer UI, persist start time, compute actual seconds', 10, 'completed', 60,  5820,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '22 days', NOW() - INTERVAL '22 days', NULL,                          NOW() - INTERVAL '24 days'),

  -- Week 4 (~16-15 days ago)
  ('cc001001-0000-4000-8000-000000000011', 'Implement analytics charts',              'Accuracy trend + performance bar chart using Recharts',       10, 'completed', 90,  7920,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '16 days', NOW() - INTERVAL '16 days', NULL,                          NOW() - INTERVAL '19 days'),
  ('cc001001-0000-4000-8000-000000000012', 'Fix timer crash on Android',              'Timer state not persisting across backgrounding — race condition in useEffect cleanup', 10, 'completed', 45, 5280, '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '16 days', NOW() - INTERVAL '16 days', NULL, NOW() - INTERVAL '18 days'),
  ('cc001001-0000-4000-8000-000000000013', 'Write launch announcement draft',         'Reddit r/sideprojects + HN Show HN draft',                    5,  'completed', 30,  1680,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000003', NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days', NULL,                          NOW() - INTERVAL '16 days'),
  ('cc001001-0000-4000-8000-000000000014', 'Weekly review',                           'Wins, blockers, focus for next week',                         1,  'completed', 30,  1620,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000003', NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days', NULL,                          NOW() - INTERVAL '16 days'),

  -- Week 5 (~9-7 days ago)
  ('cc001001-0000-4000-8000-000000000015', 'Add AI insights feature',                 'Edge function + deterministic pattern analysis + UI',         10, 'completed', 120, 10020, '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '9 days',  NOW() - INTERVAL '9 days',  NULL,                          NOW() - INTERVAL '13 days'),
  ('cc001001-0000-4000-8000-000000000016', 'Submit to Play Store closed testing',     'Upload AAB, fill store listing, invite 5 testers',            10, 'completed', 30,  1680,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '9 days',  NOW() - INTERVAL '9 days',  NULL,                          NOW() - INTERVAL '11 days'),
  ('cc001001-0000-4000-8000-000000000017', 'Fix notification delivery bug',           'Scheduled notifications not firing on Android 14 — missing POST_NOTIFICATIONS permission', 10, 'completed', 45, 5100, '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '8 days', NOW() - INTERVAL '8 days', NULL, NOW() - INTERVAL '9 days'),
  ('cc001001-0000-4000-8000-000000000018', 'Write CHANGELOG for v0.9',                'Document all changes since v0.8 for release notes',          5,  'completed', 45,  2400,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '7 days',  NOW() - INTERVAL '7 days',  NULL,                          NOW() - INTERVAL '9 days'),

  -- This week (4-1 days ago)
  ('cc001001-0000-4000-8000-000000000019', 'Build morning kickoff notifications',     'Daily 9am reminder with todays task count and top priority',  5,  'completed', 90,  6960,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '4 days',  NOW() - INTERVAL '4 days',  NULL,                          NOW() - INTERVAL '7 days'),
  ('cc001001-0000-4000-8000-000000000020', 'Respond to beta tester feedback',         'Triage 12 feedback items from closed testing, reply to all',  5,  'completed', 30,  1500,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '3 days',  NOW() - INTERVAL '3 days',  NULL,                          NOW() - INTERVAL '5 days'),
  ('cc001001-0000-4000-8000-000000000021', 'Fix background sync bug',                 'Tasks not syncing when app goes background mid-edit',         10, 'completed', 45,  4680,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days',  NULL,                          NOW() - INTERVAL '4 days'),
  ('cc001001-0000-4000-8000-000000000022', 'Write weekly update post',                'Progress update for r/sideprojects — what shipped this week',  5,  'completed', 60,  3240,  '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000003', NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day',   NULL,                          NOW() - INTERVAL '3 days'),

  -- Pending / in flight
  ('cc001001-0000-4000-8000-000000000023', 'Add recurring task support',              'Weekly/daily recurrence with next-due-date logic',            10, 'pending',   120, 0,     '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NULL,                       NULL,                       (CURRENT_DATE + 3)::timestamptz, NOW() - INTERVAL '2 days'),
  ('cc001001-0000-4000-8000-000000000024', 'Fix iOS crash on launch',                 'Crash report from tester — happens on cold launch, iOS 17',   10, 'pending',   45,  0,     '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NULL,                       NULL,                       NULL,                          NOW() - INTERVAL '1 day'),
  ('cc001001-0000-4000-8000-000000000025', 'Design Pro upgrade flow',                 'Paywall screen, feature comparison, CTA copy',                5,  'pending',   30,  0,     '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000001', NULL,                       NULL,                       (CURRENT_DATE + 5)::timestamptz, NOW() - INTERVAL '1 day'),
  ('cc001001-0000-4000-8000-000000000026', 'Plan v1.0 launch post',                   'Outline for the big launch post with real analytics screenshots', 5, 'pending', 45, 0, '55555555-5555-4555-8555-555555555555', 'cc000001-0000-4000-8000-000000000003', NULL, NULL, (CURRENT_DATE + 7)::timestamptz, NOW())

ON CONFLICT (id) DO NOTHING;
