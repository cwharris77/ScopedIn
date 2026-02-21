# Weekly Digest — Design

**Date:** 2026-02-20
**Status:** Approved
**Scope:** In-app weekly summary on Insights tab (mobile + web)

## Overview

A "Your Week" card/section on the Insights tab that summarizes the current week (Monday–Sunday): tasks completed, accuracy, goal progress. In-app only for MVP; email can be added later.

## Data

- **Source:** Existing `tasks` table — filter `status = 'completed'` and `completed_at` within current ISO week (Monday start).
- **Compute:** Reuse `calculatePerTaskAccuracy`, `computeWeeklyAccuracy`-style logic from analyze-tasks. No new tables.

## Content

| Block | Data |
|-------|------|
| Tasks completed | Count of completed tasks this week |
| This week's accuracy | Per-task accuracy % for this week only |
| Total time | Sum of `actual_seconds` for week |
| Accuracy by project | If multiple projects: breakdown (e.g. "Code: 72%, Meetings: 88%") |
| Accuracy by tag | If multiple tags: breakdown |
| Goal progress | Did they hit their goals? (e.g. "85% accuracy" — show actual vs target) |

**Empty state:** "No tasks completed this week. Finish a few to see your digest."

## Placement

- **Web:** New section at top of Insights page, above StatsCards or as a prominent card.
- **Mobile:** Same — new section at top of Analytics/Insights tab.

## Components

| Platform | Component | Description |
|----------|-----------|-------------|
| Shared | `useWeeklyDigest(tasks)` or inline | Compute week stats from completed tasks |
| Web | `WeeklyDigestCard` | Card showing summary |
| Mobile | `WeeklyDigestCard` | Same content, mobile-styled |

Shared utility: `getCurrentWeekBounds()` → `{ start: Date, end: Date }` (Monday 00:00 → Sunday 23:59 local). Filter tasks by `completed_at` in that range.

## Week Definition

- ISO week: Monday = day 0, Sunday = day 6.
- "This week" = the week containing today.
- Bounds: Monday 00:00:00 local to Sunday 23:59:59 local (or use ISO strings for simplicity).

## Out of Scope (MVP)

- Email delivery
- "Last week" toggle
- Push notifications
