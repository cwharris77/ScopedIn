# Calendar/Email Integration Plan

**Date:** 2026-02-21  
**Status:** Exploratory — not yet scoped for implementation  
**Prerequisite:** Due dates feature (from [2026-02-21-expansion-feature-plan.md](./2026-02-21-expansion-feature-plan.md)) must be shipped first.

---

## Overview

Integrate ScopedIn with external calendars (e.g. Google Calendar) and optionally email to:

- **Import:** Events created outside ScopedIn → become tasks (or inform tasks)
- **Export:** ScopedIn tasks → appear on the user's calendar
- **Bidirectional sync:** Changes in either system propagate to the other

This is a separate plan from the expansion feature because of the **field mapping** and **sync complexity** involved. Tasks created in external systems have different schemas; mapping them to ScopedIn's structure (and vice versa) is non-trivial.

---

## ScopedIn Task Schema (for reference)

| Field | Type | Required |
|-------|------|----------|
| name | string | yes |
| description | string | optional |
| estimated_minutes | number | yes |
| due_date | timestamptz | optional (from expansion) |
| priority | number | yes (1/5/10) |
| category | string | yes |
| project_id | string | optional |
| status | string | optional |
| started_at | timestamptz | optional |
| completed_at | timestamptz | optional |
| actual_seconds | number | optional |
| completion_notes | string | optional |

Plus: tags (many-to-many), project relation.

---

## Import: External Events → ScopedIn Tasks

### Problem

External events (Google Calendar, Outlook, etc.) have different fields:

- **Calendar event:** title, start, end, description, location, recurrence, attendee list, color, reminders
- **ScopedIn task:** name, estimated_minutes, due_date, category, project_id, priority, …

### Mapping Challenges

| External field | ScopedIn field | Issue |
|---------------|----------------|-------|
| title | name | Straightforward |
| start | due_date | Event may have start+end; task has single due_date. Do we use start, end, or mid-point? |
| end - start | estimated_minutes | Need to compute duration; handle all-day events (no duration?) |
| description | description | Straightforward |
| location | ? | ScopedIn has no location. Ignore or add? |
| recurrence | ? | ScopedIn has no recurrence yet. Create one task per instance? Link to template? |
| attendee list | ? | Tasks are personal. Ignore or show as metadata? |
| color / calendar name | project_id? | Could map calendar → project, but requires user config |
| reminders | ? | ScopedIn has no reminders. Future feature? |

### Import Strategy Options

1. **One-way import, user confirms** — Fetch events, show preview, user maps calendars to projects (or “no project”), then we create tasks. User can edit before save.
2. **Auto-import with defaults** — Create tasks automatically; all imported tasks get a default category/project. Risk: noisy, duplicates if re-imported.
3. **Read-only overlay** — Show external events in the in-app Week view without creating tasks. No sync; just display. Simpler but limited.

---

## Export: ScopedIn Tasks → Calendar

### Problem

ScopedIn tasks must become calendar events. Calendar events need:

- title, start, end (or all-day)
- optionally description, location

### Mapping Challenges

| ScopedIn field | Calendar field | Issue |
|----------------|----------------|-------|
| name | title | Straightforward |
| due_date | start | If no due_date, task has no place on calendar |
| estimated_minutes | end | start + estimated_minutes = end. But if user edits duration in ScopedIn, we need to update event |
| description | description | Straightforward |
| project / tags | ? | Could add to description or as extended properties |
| status | ? | Completed task → mark event as cancelled? Or keep and add “(done)” to title? |
| started_at / completed_at | ? | Actual work time may differ from estimate. Do we show estimate-block or actual-block? |

### Export Strategy Options

1. **Export on create/update** — When user creates/edits a task with due_date, we push to calendar. Delete event when task deleted.
2. **Batch export** — User triggers “Sync to calendar”; we create/update events for tasks with due_date in a window.
3. **Two-way with conflict resolution** — Calendar edits flow back to ScopedIn. Requires last-modified tracking, merge rules.

---

## Bidirectional Sync

### Problem

- User edits event in Google Calendar → ScopedIn task should update
- User edits task in ScopedIn → Calendar event should update
- User deletes in one place → what happens in the other? (Soft delete vs hard delete?)
- Same event/task edited in both → conflict. Who wins?

### Requirements

- Store **external id** on tasks (e.g. `google_calendar_event_id`) to link them
- Poll or webhook for external changes
- Conflict resolution: last-write-wins, or prompt user, or “ScopedIn is source of truth”
- Handle rate limits (Google Calendar API quotas)

---

## Email Integration (Future)

### Problem

- “Task from email” — Parse email subject/body → create task. Mapping: subject → name, body → description. No due date unless we parse “due Friday” etc.
- “Send task to calendar” — Less common; may be redundant with calendar export.

### Scope

Email integration is **even more complex** than calendar (parsing, threading, spam). Defer until calendar integration is stable. This plan mentions it only as a future phase.

---

## Phased Approach (Proposed)

### Phase 1: One-way export (ScopedIn → Calendar)

- User connects Google Calendar in Settings
- Tasks with `due_date` are exported as events
- Create event on task create/update; delete when task deleted
- No import; no sync back
- **Complexity:** Medium. Field mapping is mostly under our control.

### Phase 2: One-way import (Calendar → ScopedIn)

- User picks calendars to import from
- We fetch events in a date range; user sees preview
- User configures: which calendar maps to which project (or none)
- User confirms; we create tasks
- **Complexity:** High. Need mapping UI, handle recurrence, handle re-import (avoid duplicates).

### Phase 3: Bidirectional sync

- Link imported/exported items via external id
- Poll or webhook for changes; apply to ScopedIn
- Conflict resolution strategy
- **Complexity:** Very high. Schema drift, conflict UI, edge cases.

### Phase 4: Email (optional, far future)

- Parse emails → tasks
- **Complexity:** Very high. NLP, security, UX.

---

## Technical Considerations

- **OAuth:** Google, Microsoft, etc. — store tokens per user; refresh flow
- **API rate limits:** Batch requests; backoff
- **Edge functions:** Sync logic could run in Supabase Edge (cron + on-demand)
- **New tables:** `integrations` (user_id, provider, access_token, refresh_token, config), `task_external_links` (task_id, provider, external_id)
- **Web + mobile parity:** Integration setup in Settings on both; sync state visible in Tasks

---

## Out of Scope for Expansion Plan

This integration is **not** part of the [2026-02-21-expansion-feature-plan.md](./2026-02-21-expansion-feature-plan.md). The expansion plan covers:

- Due dates
- Today/All view
- Manage consolidation
- In-app Week view (ScopedIn data only)
- Templates
- Recurring tasks

Calendar/email integration requires its own design doc and implementation plan once we decide to pursue it.

---

## Next Steps

1. Validate Phase 1 (export-only) as MVP — lowest risk, delivers value
2. Write detailed design doc for Phase 1 (OAuth, API, schema, UI)
3. Spike: Google Calendar API + Supabase Edge Function for one-way export
