# Calendar View Design

**Date:** 2026-02-21  
**Status:** Draft for approval  
**Related:** Today view refactor → internal calendar → future external calendar integration

---

## Goal

Replace the current "Today" list view with a **calendar view** that shows tasks by date. Start as an internal-only calendar (ScopedIn tasks), structured so we can later integrate external calendars (Google, Outlook, etc.) without re-architecting.

---

## Current State

- **Today view:** Segment [Today | All] that filters tasks by `isTaskInTodayView()` — tasks due today, overdue, or running.
- **Data:** Tasks have `due_date`, `started_at`, `completed_at`. No time-of-day on due dates (date-only in practice).
- **Platforms:** Web (Next.js) + Mobile (Expo/React Native) — separate stacks, no shared UI.

---

## Calendar Component Options

**There is no single component that runs identically on both web (DOM) and mobile (React Native).** Options:

| Option | Web | Mobile | Notes |
|-------|-----|--------|------|
| **react-big-calendar** | ✅ | ❌ | React/DOM only. Month/week/day/agenda. 700k+ downloads. |
| **react-native-calendars** | ❌ | ✅ | RN only. Calendar, CalendarList, Agenda. Expo compatible. |
| **react-native-big-calendar** | ⚠️ (via RN Web) | ✅ | Cross-platform RN; web only if app uses `expo start --web`. ScopedIn web is Next.js, not RN Web. |
| **Platform-specific** | react-big-calendar | react-native-calendars | Different APIs; shared service unifies data. |

**Recommendation:** Use **platform-specific components** with a **shared calendar service** that both consume:

- **Web:** `react-big-calendar` — strong UX, month/week/day views.
- **Mobile:** `react-native-calendars` — proven, Expo-ready, Agenda view fits task lists well.

The shared service provides event shape, date ranges, and task → event mapping. When external calendars arrive, the service handles merging — platforms stay thin.

---

## Architecture

### 1. Shared Calendar Service (`shared/services/calendar.ts`)

Pure logic, no UI:

- **`CalendarEvent`** — normalized event shape (`id`, `title`, `start`, `end`, `source: 'task'`, `taskId`, etc.).
- **`taskToCalendarEvent(task)`** — map a task to a calendar event. Uses `due_date` for placement; if no `due_date`, optionally use `started_at` or treat as "unscheduled".
- **`getEventsForRange(tasks, start, end)`** — return events in a date range. Used by both web and mobile.
- **`getWeekRange(date)`**, **`getMonthRange(date)`** — range helpers for date navigation.
- **`isSameDay(a, b)`**, **`toStartOfDay(date)`** — timezone-aware date utils (or use `date-fns` in shared if we add it).

Future extension point: `getEventsForRange` could accept `externalEvents` and merge them; for now, only tasks.

### 2. Event Source Differentiation

Events must be distinguishable by **origin** for **default colors** and **notification logic**. The idea: tasks created in ScopedIn vs. imported from Google Calendar (or Outlook, etc.) get different default colors.

**Origin taxonomy:**

| Origin | Description | Default color |
|--------|-------------|---------------|
| `scopedin` | Task created in ScopedIn | Primary (teal) |
| `google` | Task imported from Google Calendar | Google blue |
| `outlook` | Task imported from Outlook | Outlook blue |
| `apple` | Task imported from Apple Calendar | Muted gray |
| `external` | External event (not in our DB, read-only) | Provider-specific |

**Two cases:**
1. **Tasks in our DB** — May be created natively or imported. Future: add `import_source` (or `origin`) column to `tasks`. When absent, treat as `scopedin`. `taskToCalendarEvent` passes origin through to `CalendarEvent.origin`.
2. **External events** — Synced from provider APIs, not stored as tasks. Use `source: 'external'` and `externalProvider`; color from provider.

**Use cases:**
- **Colors:** `getEventSourceColor(event)` returns a hex from `event.origin` or `event.externalProvider`. Users can override per-task later (future).
- **Notifications:** Branch on origin (e.g., native tasks get our reminders; imported tasks might defer to provider).
- **Filtering:** "Show Google events", "Show ScopedIn only", etc.

**Implementation:** `CalendarEvent` includes `origin` for all events. For MVP, all tasks are `origin: 'scopedin'`. When import is added, add `tasks.import_source` column; `taskToCalendarEvent` maps it to `origin` so imported tasks keep their default color (e.g., Google-imported = blue).

### 3. Deprecate / Extend `todayView.ts`

- Keep `isTaskInTodayView` for backward compatibility or filtering.
- Move/consolidate logic into calendar service where it makes sense.
- Calendar service becomes the single source of truth for "what shows on a given day".

### 4. View Switcher: Calendar | List

**Naming:** [Calendar | List] — "List" is clearer than "All" when paired with Calendar.

**Placement (UI/UX research):**

| Placement | Used by | Pros | Cons |
|-----------|---------|------|------|
| **Top-right of content** | Google Drive, Google Analytics, Linear, Podio | Conventional; secondary focus area; doesn’t compete with primary actions | Can feel disconnected on wide layouts |
| **Header row (between title and primary action)** | Many SaaS apps | Close to context; easy to scan | Adds to header clutter |
| **Icon toggle (compact)** | Google Drive grid/list | Space-efficient; familiar pattern | Labels help clarify for first-time users |
| **Full-width segment pills** | Current ScopedIn Today\|All | Very visible; obvious choice | Takes vertical space; can feel heavy for a single toggle |

**Recommendation:**

- **Web:** Icon-based toggle in the **header row**, to the left of "Add Task". Two buttons: Calendar icon + List icon, with tooltips "Calendar" and "List". Keeps primary action (Add Task) prominent while making view switching discoverable. Matches Linear’s Display options and Google Drive’s grid/list pattern.
- **Mobile:** Same idea — small icon buttons in the **header/toolbar**, or a compact pill row if icons alone feel unclear on small screens.

**Not:** A full-width segment row like the current [Today | All]. The switcher should be compact and integrated into the header/toolbar.

### 5. View Switcher UI

**Web:** In `TasksPageContent`, header layout: `[Tasks] … [Calendar icon] [List icon] [Add Task]`. Icons from lucide-react: `Calendar` and `List`. Use `aria-pressed` and tooltips for accessibility.

**Mobile:** Same pattern in the Tasks header: `[Calendar icon] [List icon]` before or after the FilterBar, or in the app title row. Match existing header styling.

### 6. Platform UI

**Web (`web/components/CalendarView.tsx`):**

- `react-big-calendar` with `date-fns` localizer (or `dayjs` — project has neither yet; add one).
- Month + Week views. Day view optional.
- Events from `getEventsForRange(tasks, rangeStart, rangeEnd)`.
- Click event → open task detail or inline actions.

**Mobile (`mobile/components/CalendarView.tsx`):**

- `react-native-calendars` Agenda (or Calendar + list below).
- Agenda shows tasks by date; tap day to see list.
- Reuse TaskCard for list items under selected date.

### 7. Date Library

Add `date-fns` (or `dayjs`) to `shared` for calendar utils. Small, tree-shakeable, widely used. Both `react-big-calendar` and our service can use it.

---

## Data Flow

```
Tasks (from useTasks) → calendar service (taskToCalendarEvent, getEventsForRange)
                             ↓
                    CalendarEvent[]
                             ↓
              Web: react-big-calendar  |  Mobile: react-native-calendars
```

---

## External Calendar (Future)

The service is designed for extension:

1. **`CalendarEvent`** has `source`, `origin`, and `taskId`. `origin` drives default color for both tasks and external events.
2. **Tasks:** `origin` from `task.import_source ?? 'scopedin'`. Future: add `import_source` column when we support import.
3. **External events:** `origin` = provider (`google` | `outlook` | `apple`).
4. **`getEventsForRange`** signature: `(tasks, start, end, options?: { externalEvents? })`.
5. External integration fetches and normalizes to `CalendarEvent` with `source: 'external'` and `origin` set to the provider.

---

## Open Questions

1. **Tasks without due_date:** Show in calendar? Options: (a) don’t show, (b) show in "Unscheduled" section, (c) use `started_at`/`created_at` as fallback.
2. **Default view:** Month (web) vs Agenda (mobile) — is that the right default?

---

## Checks Before Implementation

- [x] View switcher naming: Calendar | List
- [x] View switcher placement: Icon toggle in header (top-right of title row), not full-width segment
- [x] Event source differentiation (colors, notifications) — CalendarEvent.source + externalProvider; getEventSourceColor util
- [ ] Handling of tasks without `due_date` decided
- [ ] Approve platform-specific components (react-big-calendar + react-native-calendars)
