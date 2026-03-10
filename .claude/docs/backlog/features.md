# Feature Backlog

- [ ] **Long-running task notifications** — notify + action buttons (Pause / Keep Going) when task exceeds 1.25x estimate; fallback 2hr threshold for tasks with no estimate. Design: `.claude/docs/plans/tasks/2026-03-05-nudging-widget-notifications-design.md`. Requires `expo-notifications` + app rebuild.
- [ ] **Nudging** — due-date nudge (9am day-of) + idle nudge (10am/2pm if nothing tracked today). Design: same doc. Same rebuild as above.
- [ ] **Home screen widget (Android)** — active task name + elapsed time + Pause/Complete/Open App buttons. `react-native-android-widget`. Design: same doc. Can share rebuild with notifications.
- [ ] **Home screen widget (iOS)** — WidgetKit (SwiftUI) + App Groups for shared state. Interactive buttons require iOS 17+. **Blocked: needs Apple Developer account.** Design: same doc.
- [ ] Add swipe gestures for edit or delete on mobile (research first)
