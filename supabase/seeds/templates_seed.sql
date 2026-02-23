-- templates (~2 per user, 6 total)
INSERT INTO public.templates (id, user_id, name, description, estimated_minutes, category, priority, use_count, created_at) VALUES
  -- Alice
  ('aaaa2001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Daily Standup',          'Quick sync with team on progress and blockers',      15,  'meeting', 1,  12, NOW() - INTERVAL '30 days'),
  ('aaaa2001-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Sprint Planning',        'Plan upcoming sprint with the full team',            60,  'meeting', 5,  4,  NOW() - INTERVAL '30 days'),
  -- Bob
  ('bbbb2001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Code Review',            'Review pull request and leave feedback',             30,  'coding',  5,  8,  NOW() - INTERVAL '28 days'),
  ('bbbb2001-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'Bug Triage',             'Investigate and prioritize incoming bug reports',    45,  'coding',  10, 6,  NOW() - INTERVAL '28 days'),
  -- Charlie
  ('cccc2001-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'Design Critique',        'Review designs with team and gather feedback',       30,  'design',  5,  5,  NOW() - INTERVAL '30 days'),
  ('cccc2001-0000-4000-8000-000000000002', '33333333-3333-4333-8333-333333333333', 'User Testing Session',   'Run moderated usability test with a participant',    60,  'design',  10, 3,  NOW() - INTERVAL '30 days')
ON CONFLICT (id) DO NOTHING;
