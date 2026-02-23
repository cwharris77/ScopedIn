<wizard-report>
# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into the ScopedIn Next.js web app (App Router). Here's a summary of everything that was set up:

## What changed

- **`instrumentation-client.ts`** (new) — Initializes PostHog client-side using the modern Next.js 15.3+ `instrumentation-client` approach. Configured with the `/ingest` reverse proxy, automatic exception capture (`capture_exceptions: true`), and debug mode in development. Replaces the old provider-based initialization.

- **`next.config.ts`** — Added PostHog reverse proxy rewrites (`/ingest/*` → `https://us.i.posthog.com/*`) so analytics events are less likely to be blocked by ad blockers. Also added `skipTrailingSlashRedirect: true` as required by PostHog.

- **`lib/posthog-server.ts`** (new) — Singleton server-side PostHog client using `posthog-node`. Configured with `flushAt: 1` and `flushInterval: 0` for immediate flushing, suitable for short-lived Next.js server functions.

- **`app/layout.tsx`** — Removed the old `PostHogProvider` wrapper and `Suspense` boundary (no longer needed now that `instrumentation-client.ts` handles initialization).

- **`contexts/AuthContext.tsx`** — Added `posthog.identify()` on sign-in (using Supabase user ID as the distinct ID) and `posthog.reset()` on sign-out via `onAuthStateChange`. This ensures all events from a session are correctly correlated to a single user profile.

- **`app/login/login-form.tsx`** — Added `user_logged_in` capture on successful email and OAuth login; added `login_error` capture on failed email login attempts.

- **`app/signup/signup-form.tsx`** — Added `user_signed_up` capture on successful email signup and OAuth signup initiation.

- **`components/TasksPageContent.tsx`** — Added `task_created`, `task_started`, `task_completed`, `task_deleted`, and `view_mode_changed` capture events at their respective action handlers.

- **`components/SettingsContent.tsx`** — Added `goal_added` capture when a user sets a new goal, and `account_deleted` capture (before sign-out) when a user deletes their account.

- **`web/.env.local`** — `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` set (covered by `.gitignore`).

## Events instrumented

| Event | Description | File |
|---|---|---|
| `user_signed_up` | User successfully signs up via email or initiates OAuth signup. Top of conversion funnel. | `app/signup/signup-form.tsx` |
| `user_logged_in` | User successfully logs in via email or OAuth. Tracks returning user activity. | `app/login/login-form.tsx` |
| `login_error` | Email login attempt failed. Properties: `method`, `error_message`. | `app/login/login-form.tsx` |
| `task_created` | User creates a new task. Properties: `priority`, `has_project`, `has_tags`, `has_due_date`. | `components/TasksPageContent.tsx` |
| `task_started` | User starts a task timer. Properties: `task_id`, `priority`. | `components/TasksPageContent.tsx` |
| `task_completed` | User completes a task. Properties: `task_id`, `priority`, `has_notes`. | `components/TasksPageContent.tsx` |
| `task_deleted` | User deletes a task. Properties: `task_id`, `priority`, `status`. | `components/TasksPageContent.tsx` |
| `view_mode_changed` | User switches between list and calendar view. Properties: `view_mode`. | `components/TasksPageContent.tsx` |
| `goal_added` | User sets a new productivity goal. Properties: `goal_type`, `target_value`. | `components/SettingsContent.tsx` |
| `account_deleted` | User permanently deletes their account. Critical churn signal. | `components/SettingsContent.tsx` |

## Next steps

We've built a dashboard and five insights for you to keep an eye on user behavior, based on the events we just instrumented:

### Dashboard
- [Analytics basics](https://us.posthog.com/project/320904/dashboard/1300073)

### Insights
- [Signup → Task Created → Task Completed Funnel](https://us.posthog.com/project/320904/insights/nhZNV6er) — Core activation funnel over 14-day window
- [Task Activity: Created vs Completed (30d)](https://us.posthog.com/project/320904/insights/fPLk9Wt0) — Watch for a widening gap as a sign of user overwhelm
- [Daily Active Users (Login Events, 30d)](https://us.posthog.com/project/320904/insights/QmpmysNO) — Retention and engagement trend
- [New Signups (30d)](https://us.posthog.com/project/320904/insights/g9yTNPFV) — Growth / acquisition bar chart
- [Churn Signal: Account Deletions & Task Deletions (30d)](https://us.posthog.com/project/320904/insights/GfehK96p) — Early warning for frustration and hard churn

### Agent skill

We've left an agent skill folder in your project at `.claude/skills/posthog-integration-nextjs-app-router/`. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.

</wizard-report>
