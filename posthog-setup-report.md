<wizard-report>
# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into the ScopedIn Expo mobile app. Here's what was done:

- **`mobile/lib/posthog.ts`** — Rebuilt the PostHog client to load credentials from `Constants.expoConfig?.extra` (the Expo-recommended pattern, injected at build time from environment variables), added proper production-ready configuration: `captureAppLifecycleEvents`, batching settings (`flushAt`, `flushInterval`, `maxBatchSize`, `maxQueueSize`), feature flag options, network retry/timeout settings, and a `disabled` flag so no events fire when the key is absent.

- **`mobile/app.config.js`** — Updated to inject `posthogApiKey` and `posthogHost` from environment variables into `app.json`'s `extra` block, making them available to `expo-constants` at runtime.

- **`mobile/.env`** — Added `EXPO_PUBLIC_POSTHOG_KEY` and `EXPO_PUBLIC_POSTHOG_HOST` (`.gitignore` coverage confirmed).

- **`mobile/app/_layout.tsx`** — Added **manual screen tracking** using `usePathname` + `useGlobalSearchParams` with a `previousPathname` ref (matching the Expo Router best-practice pattern). Added **user identification** — on auth state change, calls `posthog.identify()` with the Supabase user ID and email, and `posthog.reset()` on sign-out. Switched `PostHogProvider` to always wrap the tree (PostHog is self-disabled when unconfigured, no conditional rendering needed) with `autocapture` configured for touch events and manual screen tracking.

- **`mobile/contexts/AuthContext.tsx`** — Added PostHog `identify()` on email sign-up (with `$set_once: first_signup_date`) and sign-in, `capture('user_signed_up')` and `capture('user_signed_in')` with auth method property, `capture('user_signed_out')` + `posthog.reset()`, and `$exception` error capture on auth failures.

- **`mobile/app/(screens)/add-task.tsx`** — Added `task_created` event after successful task creation with `priority`, `estimated_minutes`, `has_project`, `has_tags`, and `has_due_date` properties.

- **`mobile/app/(screens)/edit-task.tsx`** — Added `task_updated` event after successful task edit with the same property shape.

- **`mobile/app/(tabs)/index.tsx`** — Wrapped `startTask`, `pauseTask`, `markTaskInProgress`, and `deleteTask` in named handler functions that call the corresponding PostHog events (`task_started`, `task_paused`, `task_reopened`, `task_deleted`). Added `task_completed` in `handleCompletionSubmit` with `has_completion_notes`, `priority`, and `has_project` properties.

- **`mobile/app/(tabs)/settings.tsx`** — Added `goal_added` (with `goal_type` + `target_value`) and `goal_removed` (with `goal_type`) events around the goal management UI. Added `account_deleted` + `posthog.reset()` before the Supabase sign-out in the account deletion flow.

- **`mobile/app/(tabs)/projects.tsx`** — Added `project_created`, `project_deleted`, and `tag_created` events to their respective save/delete handlers.

- **`mobile/app/(tabs)/analytics.tsx`** — Added `ai_insights_viewed` event when the Gemini AI analysis successfully loads, capturing `has_summary`, `insights_count`, `recommendations_count`, and `completed_tasks_count`.

All changes passed TypeScript strict-mode type-check (`npm run mobile:typecheck`) and ESLint with zero warnings.

---

## Events instrumented

| Event | Description | File |
|---|---|---|
| `user_signed_up` | User completed the sign-up flow (email/password or magic link) | `mobile/contexts/AuthContext.tsx` |
| `user_signed_in` | User successfully signed in (email, magic link, or OAuth) | `mobile/contexts/AuthContext.tsx` |
| `user_signed_out` | User signed out of the app | `mobile/contexts/AuthContext.tsx` |
| `task_created` | User successfully created a new task | `mobile/app/(screens)/add-task.tsx` |
| `task_updated` | User saved edits to an existing task | `mobile/app/(screens)/edit-task.tsx` |
| `task_started` | User started the timer on a task | `mobile/app/(tabs)/index.tsx` |
| `task_paused` | User paused the timer on a running task | `mobile/app/(tabs)/index.tsx` |
| `task_completed` | User marked a task as complete | `mobile/app/(tabs)/index.tsx` |
| `task_deleted` | User deleted a task | `mobile/app/(tabs)/index.tsx` |
| `task_reopened` | User reopened a completed task | `mobile/app/(tabs)/index.tsx` |
| `project_created` | User created a new project | `mobile/app/(tabs)/projects.tsx` |
| `project_deleted` | User deleted a project | `mobile/app/(tabs)/projects.tsx` |
| `tag_created` | User created a new tag | `mobile/app/(tabs)/projects.tsx` |
| `goal_added` | User added a new scoping goal | `mobile/app/(tabs)/settings.tsx` |
| `goal_removed` | User removed an existing goal | `mobile/app/(tabs)/settings.tsx` |
| `account_deleted` | User permanently deleted their account | `mobile/app/(tabs)/settings.tsx` |
| `ai_insights_viewed` | AI insights loaded successfully on analytics screen | `mobile/app/(tabs)/analytics.tsx` |
| `$exception` | Auth errors captured for error tracking | `mobile/contexts/AuthContext.tsx` |
| Screen views | Manual screen tracking via `posthog.screen()` on every route change | `mobile/app/_layout.tsx` |
| App lifecycle | Automatic: Application Installed/Opened/Backgrounded/etc. | `mobile/lib/posthog.ts` |
| Touch autocapture | Automatic touch event capture via `PostHogProvider` | `mobile/app/_layout.tsx` |

---

## Next steps

We've built a dashboard and five insights for you to keep an eye on user behaviour, based on the events we just instrumented:

- 📊 **Dashboard** — [Analytics basics](https://us.posthog.com/project/320904/dashboard/1300007)
- 🔁 **Activation funnel** — [Sign-up → First Task Created](https://us.posthog.com/project/320904/insights/n9CLMFHh)
- 👤 **Daily Active Users** — [Sign-ins DAU](https://us.posthog.com/project/320904/insights/gSgQuffz)
- ✅ **Task lifecycle funnel** — [Created → Started → Completed](https://us.posthog.com/project/320904/insights/RkDFiZD3)
- 📈 **Task activity trend** — [Created / Completed / Deleted](https://us.posthog.com/project/320904/insights/XzypiKMk)
- ⚠️ **Churn signals** — [Sign-outs & Account Deletions](https://us.posthog.com/project/320904/insights/vMf0lvpg)

### Agent skill

We've left an agent skill folder in your project at `.claude/skills/posthog-integration-expo/`. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.

</wizard-report>
