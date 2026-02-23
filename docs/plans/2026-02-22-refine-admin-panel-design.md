# Refine.dev Admin Panel Design

**Date:** 2026-02-22
**Branch:** feat/admin-panel
**Status:** Approved

## Overview

Replace the existing `shadcn-admin-kit` (react-admin) admin panel with a Refine.dev-powered admin panel using Next.js App Router pages and shadcn/ui components. The admin lives in-app at `/admin`, gated by the existing email-based admin check.

## Goals

- Production-quality admin UI that looks and feels like the shadcn-admin-kit demo
- Dashboard showing both app health metrics (Supabase) and site traffic (PostHog)
- User management with list, detail view, and tier editing
- View-only lists for all other resources (tasks, projects, tags, templates, daily_logs)

## Architecture

### Packages

**Remove:**
- `shadcn-admin-kit`
- `ra-supabase-core`
- `react-router`

**Add:**
- `@refinedev/core` — headless state/data/routing management
- `@refinedev/nextjs-router` — Next.js App Router bindings
- `@refinedev/supabase` — Supabase data provider + auth provider
- `@refinedev/react-table` — table hooks with sorting/filtering/pagination
- `@tanstack/react-table` — underlying table engine

### Routing

Each admin page is a proper Next.js App Router page (no SPA takeover). A `<Refine>` provider wraps the admin section via `web/app/(app)/admin/layout.tsx`.

### Auth / Access Control

- Admin gate stays as-is: `useIsAdmin()` hook checks the user's email against `ADMIN_EMAILS` env var
- The existing `/api/admin/stats` route's server-side check remains
- Refine's `accessControlProvider` wired to the same admin email check

## Pages

| Route | Component | Capabilities |
|---|---|---|
| `/admin` | Dashboard | Stat cards + Recharts charts (app + traffic) |
| `/admin/users` | UserList | Searchable table, filter by tier + date range |
| `/admin/users/[id]` | UserShow | Email, tier badge, join date, task/project counts |
| `/admin/users/[id]/edit` | UserEdit | Tier field only (free → pro) |
| `/admin/tasks` | TaskList | View only, filter by status + user |
| `/admin/projects` | ProjectList | View only |
| `/admin/tags` | TagList | View only |
| `/admin/templates` | TemplateList | View only |
| `/admin/daily_logs` | DailyLogList | View only |

## Dashboard

### Section 1 — App Health (Supabase)

**Stat cards (top row):**
- Total Users
- Total Tasks
- Active Users (7d) — users who completed ≥1 task
- Task Completion Rate — completedTaskCount / taskCount

**Charts:**
- User Growth (30d) — line chart, one point per day
- Task Completions (30d) — bar chart, one bar per day

Data source: new `/api/admin/chart-data` endpoint returning time-series arrays from Supabase.

### Section 2 — Traffic & Acquisition (PostHog)

**Charts:**
- Pageviews over time (30d) — line chart
- Unique Visitors over time (30d) — line chart

**Tables/Funnels:**
- Top Pages — table of most visited routes with view counts
- Signup Funnel — horizontal bar: Visited → Signed Up → Completed First Task

Data source: new `/api/admin/posthog` endpoint that proxies the PostHog Query API server-side.

## New API Endpoints

### `GET /api/admin/chart-data`

Returns day-by-day arrays for the last 30 days:

```ts
{
  userSignups: Array<{ date: string; count: number }>;
  taskCompletions: Array<{ date: string; count: number }>;
}
```

Requires the same admin email check as `/api/admin/stats`. Uses `adminClient` with the service role key to query Supabase directly.

### `GET /api/admin/posthog`

Proxies PostHog Query API calls server-side. Accepts a `metric` query param:
- `pageviews` — daily pageview counts (30d)
- `visitors` — daily unique visitor counts (30d)
- `top-pages` — top 10 pages by view count
- `funnel` — signup conversion funnel

Requires `POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID` env vars.

## Environment Variables

```
# Existing
ADMIN_EMAILS=you@example.com
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_SUPABASE_URL=...

# New
POSTHOG_PERSONAL_API_KEY=phx_...
POSTHOG_PROJECT_ID=12345
```

## Layout / Sidebar

Custom sidebar built with shadcn/ui components, matching the app's dark theme (`#181922` background, `#087f8c` primary):

```
┌─────────────────┐
│ ⬡  ScopedIn     │  (logo + brand)
├─────────────────┤
│ ◉ Dashboard     │
│   Users         │
│   Tasks         │
│   Projects      │
│   Tags          │
│   Templates     │
│   Daily Logs    │
├─────────────────┤
│   [User menu]   │  (logged-in admin email)
└─────────────────┘
```

Collapsible on mobile. Active route highlighted with primary color.

## Files to Delete

- `web/components/admin/AdminApp.tsx`
- `web/components/admin/AdminDashboard.tsx`
- `web/components/admin/AdminLoginPage.tsx`
- `web/components/admin/ScopedInAdminLayout.tsx`
- `web/components/admin/UserProfilesList.tsx`
- `web/components/admin/adminAuthProvider.ts`
- `web/components/admin/adminDataProvider.ts`
- `web/components/admin/AccountSection.tsx`
- `web/components/admin/GoalsSection.tsx`
- `web/components/admin/LegalSection.tsx`
- `web/components/admin/DangerZoneSection.tsx`
- `web/components/admin/SystemSection.tsx`

## Files to Create / Modify

### New files
- `web/app/(app)/admin/layout.tsx` — Refine provider + admin layout shell
- `web/app/(app)/admin/page.tsx` — Dashboard (replaces current page.tsx)
- `web/app/(app)/admin/users/page.tsx`
- `web/app/(app)/admin/users/[id]/page.tsx`
- `web/app/(app)/admin/users/[id]/edit/page.tsx`
- `web/app/(app)/admin/tasks/page.tsx`
- `web/app/(app)/admin/projects/page.tsx`
- `web/app/(app)/admin/tags/page.tsx`
- `web/app/(app)/admin/templates/page.tsx`
- `web/app/(app)/admin/daily_logs/page.tsx`
- `web/components/admin/AdminSidebar.tsx`
- `web/components/admin/AdminHeader.tsx`
- `web/components/admin/StatCard.tsx`
- `web/components/admin/UserGrowthChart.tsx`
- `web/components/admin/TaskCompletionChart.tsx`
- `web/components/admin/TrafficChart.tsx`
- `web/components/admin/TopPagesTable.tsx`
- `web/components/admin/SignupFunnel.tsx`
- `web/app/api/admin/chart-data/route.ts`
- `web/app/api/admin/posthog/route.ts`

### Modified files
- `web/app/(app)/admin/page.tsx` — replaced entirely
- `web/package.json` — dependency swap
