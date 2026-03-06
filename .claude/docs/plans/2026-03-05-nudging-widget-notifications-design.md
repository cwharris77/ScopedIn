# Nudging, Widget, and Long-Running Task Notifications — Design

**Date:** 2026-03-05
**Status:** Designed, not yet planned for implementation

---

## Overview

Three related features that solve the core problem of users forgetting to start and stop tasks. All three require a native app rebuild (no OTA). Notifications infrastructure is shared across features 1 and 2. The widget is a separate native concern.

---

## Shared Infrastructure

### expo-notifications
Required for Features 1 (long-running alerts) and 2 (nudging). Needs:
- `npx expo install expo-notifications expo-task-manager expo-background-fetch`
- Notification permissions added to `app.json`
- App rebuild + new Play Store release
- Background task handler registered at app root

### Rebuild strategy
Since the widget also requires a rebuild, all three features should ship in the same app rebuild to minimize release cycles.

---

## Feature 1: Long-Running Task Notifications

### Problem
Users start a task and forget to pause or switch. The task runs for hours, inflating elapsed time and degrading accuracy data.

### Behavior
- When a task is started, schedule a local notification for when elapsed time exceeds **1.25x the task's estimated minutes**.
- If the task has no estimate, use a configurable fallback threshold (default: 2 hours).
- The notification includes two action buttons: **Pause** and **Keep Going**.
  - **Pause:** calls the existing `pause_task` RPC, dismisses notification.
  - **Keep Going:** dismisses notification, reschedules for another 30 minutes.
- When a task is paused or completed normally (from the app), cancel the pending notification.

### Stack
- `expo-notifications` — local notification scheduling + notification action buttons
- `expo-task-manager` — handle notification responses in background

### Files to touch
- `mobile/hooks/useTaskNotifications.ts` (new) — schedules/cancels notifications on task start/pause/complete
- `shared/hooks/useTasks.tsx` — call `scheduleOverrunNotification` / `cancelOverrunNotification` from `startTask`, `pauseTask`, `completeTask`
- `mobile/app/_layout.tsx` — register background task handler and notification response listener
- `mobile/app.json` — add `expo-notifications` plugin + Android notification icon

---

## Feature 2: Nudging

### Problem
Users forget to start tasks at all — they have work to do but never open the app to start tracking.

### Two triggers

**A. Due-date nudge**
- When a task is created or updated with a `due_date`, schedule a local notification for 9:00 AM on that day.
- Message: "'{task name}' is due today and hasn't been started."
- Cancel the notification if the task is started, completed, or its due date is changed/removed.

**B. Idle nudge**
- Two daily scheduled notifications: 10:00 AM and 2:00 PM.
- Uses `expo-background-fetch` to check whether any task has been running today before firing.
- If a task is already running or was completed today, skip (cancel) the notification.
- Message: "You haven't tracked any time today. Tap to get started."
- Quiet hours: only fire between 9am–6pm (configurable in Settings in a future pass).

### Stack
- `expo-notifications` — local notification scheduling
- `expo-background-fetch` — check task state before idle nudge fires
- `expo-task-manager` — background task registration

### Files to touch
- `mobile/hooks/useNudgeNotifications.ts` (new) — schedules/cancels due-date and idle nudges
- `shared/hooks/useTasks.tsx` — call nudge hooks on task create/update/start/complete
- `mobile/app/_layout.tsx` — register background fetch task

---

## Feature 3: Home Screen Widget

### Problem
Users need to glance at their running task without opening the app, and pause/complete it from the home screen.

### Android Widget

**Display (running state):**
- Task name (truncated to 2 lines)
- Elapsed time (ticking every minute via background service)
- Three buttons: **Pause**, **Complete**, **Open App**

**Display (idle state):**
- "No active task"
- One button: **Open App**

**Stack:**
- `react-native-android-widget` — widget registration and JS-driven layout
- Android background service — updates elapsed time every minute
- Shared state via widget props updated when task starts/pauses/completes in the app

**Files to touch:**
- `mobile/widgets/TaskWidget.tsx` (new) — widget UI component
- `mobile/widgets/taskWidgetTaskHandler.ts` (new) — handles button press events
- `mobile/app/_layout.tsx` — register widget + update widget state on task changes
- `mobile/app.json` — add `react-native-android-widget` plugin
- `android/` — generated via `expo prebuild`; widget config goes here

### iOS Widget

**Blocked on:** Apple Developer account ($99/yr). Design is complete but implementation waits until iOS deployment is decided.

**Display:** Same as Android — running task name, elapsed time, Pause/Complete/Open App buttons.

**Stack:**
- WidgetKit (SwiftUI) — iOS widgets cannot run JavaScript; widget UI is written in Swift
- App Groups (shared UserDefaults) — the RN app writes current task state (name, started_at, elapsed_seconds, status) to a shared container; the widget reads from it
- Interactive buttons require **iOS 17+** (WidgetKit Button/Toggle support)

**Expo integration approach:**
- Expo config plugin to add the widget extension target to the Xcode project
- Shared UserDefaults written from RN side via a thin native module or `@bacons/apple-targets`

**Files to touch (when unblocked):**
- `mobile/targets/task-widget/` (new) — SwiftUI widget source
- `mobile/app.json` — add widget target plugin
- Thin native module or config plugin to write shared UserDefaults from JS

---

## Suggested Implementation Order

| # | Feature | Blocked on | Effort | OTA? |
|---|---------|------------|--------|------|
| 1 | Long-running task notifications | expo-notifications install + rebuild | Medium | No |
| 2 | Nudging (due-date + idle) | Same rebuild as #1 | Medium | No |
| 3 | Android widget | react-native-android-widget + rebuild | Large | No |
| 4 | iOS widget | Apple Developer account | Large | No |

Features 1 and 2 share the same rebuild and should be implemented together.
Feature 3 can be added to the same rebuild or a subsequent one.
Feature 4 is explicitly blocked until iOS deployment is decided.
