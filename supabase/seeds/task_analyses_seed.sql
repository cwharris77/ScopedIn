-- task_analyses (1 per user with tasks, realistic Gemini-style output)
INSERT INTO public.task_analyses (id, user_id, completed_count, analysis, created_at) VALUES
  ('aaaa3001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 5, '{
    "summary": "You completed 5 tasks over the past two weeks, primarily focused on roadmap planning and user research. Your estimation accuracy averages around 105%, meaning you slightly overestimate task duration — a good sign of planning maturity.",
    "insights": [
      "Meeting-type tasks consistently take less time than estimated, suggesting you could tighten those estimates.",
      "Research tasks tend to run over — the user interviews took 90 minutes longer than planned.",
      "You have a productive pattern of front-loading high-priority work early in the week."
    ],
    "recommendations": [
      "Consider breaking research tasks into smaller chunks to improve accuracy.",
      "Your blocked task on synthesizing findings has been paused for 8 days — consider unblocking it or removing the dependency.",
      "Add buffer time to interview sessions to account for participant scheduling delays."
    ]
  }', NOW() - INTERVAL '2 days'),

  ('bbbb3001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 6, '{
    "summary": "You completed 6 tasks in the last two weeks, heavily focused on backend engineering. Your estimation accuracy is around 95%, with a tendency to slightly underestimate complex coding tasks but overestimate quick fixes.",
    "insights": [
      "Bug fixes took 40% longer than estimated on average — consider adding a debugging buffer.",
      "Your performance optimization work was well-scoped and delivered close to estimates.",
      "The Node 22 upgrade went faster than planned — you may be getting more conservative with infrastructure estimates."
    ],
    "recommendations": [
      "The Redis caching task has been paused — consider whether it is still a priority given the query optimization wins.",
      "Your auth middleware tests are pending and blocking the OAuth2 PKCE completion — tackle tests first.",
      "Try timeboxing bug investigations to 30 minutes before escalating for a second pair of eyes."
    ]
  }', NOW() - INTERVAL '1 day'),

  ('cccc3001-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 5, '{
    "summary": "You completed 5 tasks over the past two weeks across design system and onboarding work. Your estimation accuracy is around 88% — design tasks consistently take longer than expected, likely due to iteration cycles.",
    "insights": [
      "Component audit and color token work both ran significantly over estimate, suggesting design exploration takes more time than pure execution.",
      "Your completed tasks cluster around the start of the two-week period — recent days show more in-progress and paused work.",
      "Meetings (design critiques, user testing) are well-estimated."
    ],
    "recommendations": [
      "Add 30% buffer to design exploration tasks to account for iteration time.",
      "The user testing task for onboarding is paused — prioritize completing it while the prototype context is still fresh.",
      "Consider batching icon and component work together to stay in a visual design flow state."
    ]
  }', NOW() - INTERVAL '3 days')
ON CONFLICT (id) DO NOTHING;
