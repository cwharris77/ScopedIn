# Admin Metrics Dashboard Design

## Research Summary

**Task management / SaaS metrics that matter:**

- **Quantifiable** – objective data
- **Time-bound** – trends over periods
- **Decision-driven** – actionable insights
- **Aligned to product value** – for ScopedIn: estimation accuracy

## Metrics to Track (from existing data)

| Category | Metric | Source | Why |
|----------|--------|--------|-----|
| **Growth** | Total users | user_profiles | Baseline |
| **Growth** | New users (7d, 30d) | user_profiles.created_at | Acquisition |
| **Growth** | Tier distribution | user_profiles.tier | Free vs pro |
| **Activity** | Total tasks | tasks | Scale |
| **Activity** | Completed tasks | tasks.status=completed | Output |
| **Activity** | Tasks completed (7d, 30d) | tasks.completed_at | Recent output |
| **Engagement** | Active users (7d) | users with completed task in 7d | Retention signal |
| **Engagement** | Active users (30d) | users with completed task in 30d | Retention signal |
| **Core value** | Avg estimation accuracy | daily_logs.accuracy | Product differentiator |
| **Adoption** | Projects count | projects | Feature adoption |
| **Adoption** | Tags count | tags | Feature adoption |

## Dashboard Layout

1. **Overview** – Users, Tasks (existing)
2. **Growth** – New users (7d, 30d), tier breakdown
3. **Activity** – Completed tasks (7d, 30d), total completed
4. **Engagement** – Active users (7d, 30d)
5. **Accuracy** – Average accuracy (from daily_logs)
6. **Adoption** – Projects, tags counts
7. **Traffic** – PostHog note (existing)

## API Changes

Extend `GET /api/admin/stats` to return:

```json
{
  "userCount": 42,
  "taskCount": 1200,
  "completedTaskCount": 800,
  "newUsers7d": 3,
  "newUsers30d": 12,
  "tierFree": 35,
  "tierPro": 7,
  "completedTasks7d": 45,
  "completedTasks30d": 180,
  "activeUsers7d": 15,
  "activeUsers30d": 28,
  "avgAccuracy": 78.5,
  "projectCount": 25,
  "tagCount": 80
}
```

## Implementation

- Single stats endpoint (batch queries, one round-trip)
- Dashboard renders cards in sections
- Reuse existing card styling
