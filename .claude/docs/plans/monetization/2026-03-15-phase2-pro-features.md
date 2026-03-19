# Phase 2: Pro Feature Value — Analytics, Export, Themes, Sharing

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the features that make pro feel worth paying for. Focus on analytics depth and data export — the two features with clear conversion impact. Custom themes and shareable stat cards are deprioritized per PM review (see `2026-03-19-monetization-strategy.md`).

**Architecture:** All features gate on `user_profiles.tier` via `shared/utils/tierGating.ts` (created in Phase 1). Advanced analytics reuse existing `buildInsights()` data with new UI. Export is a simple endpoint. Themes use CSS variables (web) and NativeWind config (mobile). Stat cards generate shareable images client-side.

**Tech Stack:** Recharts (web charts), NativeWind (mobile), `react-native-view-shot` (shareable images), Supabase Edge Function (export endpoint).

**Status as of 2026-03-19 (docs synced to repo):**
- Task 1 (Advanced Analytics Mobile): **DONE** — `mobile/app/(tabs)/_analytics/AdvancedAnalytics.tsx`, gated via `canAdvancedAnalytics`
- Task 2 (Advanced Analytics Web): **DONE** — `web/app/(app)/analytics/components/AdvancedAnalyticsDashboard.tsx` (+ chart components), gated via `canAdvancedAnalytics`
- Task 3 (CSV/JSON Export): **DONE** — PR #123
- Task 4 (Custom Themes): **DEFERRED** — low conversion impact per PM; still listed as “coming soon” on shared Pro copy
- Task 5 (Shareable Stat Cards): **DEFERRED** — same as themes
- Task 6 (Advanced Recurring Patterns): **TODO** — `getTierLimits().advancedRecurrence` exists in `shared/utils/tierGating.ts` but is **not yet used** by recurrence UI / persistence (next monetization-adjacent slice per updated strategy doc)

**Depends on:** Phase 1 — shipped; see `completed/2026-03-15-phase1-payment-integration.md`. Task 3 export detail: `completed/2026-03-18-csv-json-export-plan.md`.

---

## Task 1: Advanced Analytics Dashboard (Mobile)

**Skills:** @scopedin-brand-guidelines, @vercel-react-native-skills

**Files:**
- Create: `mobile/app/(tabs)/_analytics/AdvancedAnalytics.tsx`
- Modify: `mobile/app/(tabs)/analytics.tsx`

**What to build:**

The existing analytics screen shows overall accuracy and weekly digest. Pro users get:

1. **Per-project accuracy trends** — breakdown of estimation accuracy by project over time
2. **Per-tag analysis** — which tags correlate with over/underestimation
3. **Weekly/monthly comparison charts** — trend lines showing improvement over weeks
4. **Time distribution** — where time actually goes (project breakdown, time-of-day patterns)

**Implementation approach:**

- All data already exists via `buildInsights()` and completed task history
- Query `fetchCompletedTasksInRange` for historical data
- Group and aggregate client-side (no new backend endpoints needed)
- Gate with `getTierLimits(tier)` — show a blurred preview + upgrade prompt for free users

**Step 1:** Create the advanced analytics components with charts (use `AccuracyTrendChart` as reference for chart patterns).

**Step 2:** Gate behind pro tier — free users see a preview card with "Upgrade to unlock detailed analytics".

**Step 3: Commit**

```bash
git commit -m "feat(mobile): add advanced analytics dashboard for pro users"
```

---

## Task 2: Advanced Analytics Dashboard (Web)

**Skills:** @vercel-react-best-practices, @scopedin-brand-guidelines

**Files (as implemented):**
- Modify: `web/app/(app)/analytics/page.tsx` (and/or parent analytics layout as needed)
- Create: `web/app/(app)/analytics/components/AdvancedAnalyticsDashboard.tsx` (plus colocated chart components under the same folder)

**What to build:**

Same analytics as mobile but using Recharts (already in the web project). Add tabs or sections for:
- Per-project accuracy trends (line chart)
- Tag analysis (bar chart)
- Time distribution (pie chart)
- Weekly comparison (area chart)

Gate with the same tier check. Free users see summary stats only (already exists); pro users get the full dashboard.

**Step 1:** Build the advanced chart components using Recharts.

**Step 2:** Add pro gating with blurred preview + upgrade CTA.

**Step 3: Commit**

```bash
git commit -m "feat(web): add advanced analytics dashboard for pro users"
```

---

## Task 3: CSV/JSON Export

**Files:**
- Create: `supabase/functions/export-tasks/index.ts`
- Create: `mobile/app/(screens)/export.tsx` (or add to settings)
- Modify: `web/app/(app)/settings/page.tsx`

**What to build:**

A pro-only feature to export all tasks as CSV or JSON.

**Step 1: Edge Function**

Create `supabase/functions/export-tasks/index.ts` that:
- Authenticates the user
- Checks `user_profiles.tier = 'pro'`
- Queries all tasks for the user
- Returns CSV or JSON based on `?format=csv|json` query param
- Includes: name, status, priority, estimated_minutes, actual_minutes, created_at, completed_at, project, tags

**Step 2: Mobile UI**

Add an "Export Tasks" button in settings (pro-only). Opens a sheet to pick format, then downloads/shares the file.

**Step 3: Web UI**

Add "Export" button to web settings page. Direct download.

**Step 4: Commit**

```bash
git commit -m "feat: add CSV/JSON task export for pro users"
```

---

## Task 4: Custom Themes / Accent Colors — DEFERRED

> **PM Decision (2026-03-19):** Low conversion impact. Cosmetic features don't move free→pro. Revisit after analytics show user demand or after higher-priority features ship.

**Skills:** @scopedin-brand-guidelines

**Files:**
- Create: `shared/constants/themes.ts`
- Modify: `mobile/constants/colors.ts`
- Create: `mobile/contexts/ThemeContext.tsx`
- Modify: `web/app/layout.tsx` (CSS variable overrides)

**What to build:**

Pro users can pick an accent color that replaces `#087f8c` throughout the app. Free users get the default theme only.

**Step 1: Define theme palette**

Create `shared/constants/themes.ts` with 6-8 accent color options:

```ts
export const ACCENT_COLORS = [
  { name: 'Teal', value: '#087f8c' },       // default
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Rose', value: '#f43f5e' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Violet', value: '#8b5cf6' },
  { name: 'Sky', value: '#0ea5e9' },
  { name: 'Orange', value: '#f97316' },
] as const;
```

**Step 2: Mobile theme context**

Create a `ThemeContext` that stores the selected accent in AsyncStorage and provides it to components. NativeWind CSS variables or a color override approach.

**Step 3: Web theme**

Override CSS variables on `<html>` element based on selected accent. Store preference in localStorage + Supabase `user_profiles.accent_color`.

**Step 4: Theme picker UI**

Add a color picker in settings (both mobile and web). Show lock icon on non-default colors for free users.

**Step 5: Commit**

```bash
git commit -m "feat: add custom accent color themes for pro users"
```

---

## Task 5: Shareable Stat Cards — DEFERRED

> **PM Decision (2026-03-19):** Won't drive conversions at this stage. Users share results with friends, not paying customers. Revisit if virality becomes a growth lever.

**Files:**
- Create: `mobile/components/ShareableStatCard.tsx`
- Create: `mobile/utils/generateStatImage.ts`
- Modify: `mobile/app/(tabs)/analytics.tsx`
- Modify: `web/components/AnalyticsContent.tsx`

**What to build:**

"Spotify Wrapped" style stat cards that pro users can share as images. Shows:
- Weekly/monthly accuracy score
- Tasks completed count
- Streak data
- Time tracked
- Branded with ScopedIn logo + user's accent color

**Step 1: Design the stat card**

A visually appealing card component (dark background, accent color highlights, ScopedIn branding). Design for Instagram stories format (1080x1920) and square (1080x1080).

**Step 2: Generate shareable image**

Use `react-native-view-shot` to capture the component as an image, then `expo-sharing` to share.

**Step 3: Gate sharing**

Free users see the stat card UI but the "Share" button shows an upgrade prompt. Pro users can share directly.

**Step 4: Web equivalent**

On web, use `html2canvas` or similar to generate a downloadable image.

**Step 5: Commit**

```bash
git commit -m "feat: add shareable stat cards for pro users"
```

---

## Task 6: Advanced Recurring Patterns (Pro-only)

**Files:**
- Modify: `shared/utils/recurrence.ts`
- Modify: `shared/validation/taskForm.ts`
- Modify: `mobile/components/RecurrencePicker.tsx`
- Modify: `web/components/TaskFormFields.tsx`
- Create: `supabase/migrations/YYYYMMDD_advanced_recurrence.sql`

**What to build:**

Free users keep basic recurrence (daily, weekly, monthly). Pro users unlock:
- Every N days (e.g., every 3 days)
- Specific weekdays (e.g., Mon/Wed/Fri)
- Nth weekday of month (e.g., 2nd Tuesday)

**Step 1: Migration**

Extend `recurrence_interval` to support JSON-encoded patterns:

```sql
ALTER TABLE public.tasks
  ADD COLUMN recurrence_pattern jsonb;

COMMENT ON COLUMN public.tasks.recurrence_pattern IS 'Pro-only advanced patterns: { type: "every_n_days", n: 3 } or { type: "weekdays", days: [1,3,5] }';
```

**Step 2: Update recurrence utils**

Extend `calculateNextDueDate` in `shared/utils/recurrence.ts` to handle the new patterns.

**Step 3: Update pickers**

Show advanced options in the recurrence picker with a pro badge. Free users see them greyed out with upgrade prompt.

**Step 4: Commit**

```bash
git commit -m "feat: add advanced recurring task patterns for pro users"
```
