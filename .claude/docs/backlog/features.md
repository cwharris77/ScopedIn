# Feature Backlog

## Mobile

- [ ] **[web] Focus timer: pause task on tab close** — `web/components/FocusModePanel.tsx`
      If the browser tab is closed while a focus session is active, the task stays "running" in Supabase. Fix: `beforeunload` listener that fires a `fetch` with `keepalive: true` directly to the Supabase REST endpoint (bypassing the JS client, which won't complete an async call on unload). `visibilitychange` is not suitable — users commonly switch tabs to do the actual work, which would constantly pause the timer. v2.

- [ ] **[mobile] Focus timer: persist state to AsyncStorage** — `mobile/app/(screens)/focus-session.tsx`, `shared/hooks/useFocusTimer.ts`
      If the app is killed mid-session, `useFocusTimer` state is lost and the task can be left "running" in Supabase forever. Fix: persist `FocusTimerState` (including `phaseEndsAt`) to AsyncStorage on every state change; restore and fast-forward on mount (apply any transitions whose deadline has already passed). OS notifications still fire correctly in the killed-app case; this only affects DB task state and in-app catch-up. v2.

- [ ] **[mobile] Home screen widget (iOS)** — WidgetKit (SwiftUI) + App Groups for shared state. Interactive buttons require iOS 17+. **Blocked: needs Apple Developer account.** Design: same doc.

- [ ] **[mobile] Add swipe gestures for edit or delete on mobile** - research first

- [ ] **[mobile] Core flow: short tasks tedious to start/stop** — `mobile/`
      Queue tasks so next one auto-starts when previous completes. Est: 2h.

- [x] **[mobile] Core problem: users forget to start task in ScopedIn** — shipped PR #129
      Morning kickoff notification (DAILY trigger, opt-in, 8:30 AM default). Complements idle nudge.
      Follow-up UX: replace Alert time picker with a proper wheel/spinner picker — low priority.

- [ ] **[mobile/web] Document ingestion → task creation** — `supabase/functions/`
      Accept a list of documents, analyze them with AI, generate tasks. Est: 2.5h+.

---
