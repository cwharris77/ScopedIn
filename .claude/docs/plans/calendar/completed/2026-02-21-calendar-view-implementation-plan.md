# Calendar View Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace Today list view with a calendar view. Add shared calendar service and platform-specific calendar components (web + mobile). Structure for future external calendar integration.

**Architecture:** Shared `calendar` service in `shared/services/` with event mapping and date utils. Web uses `react-big-calendar`; mobile uses `react-native-calendars`. Both consume the same service. View switcher: **Calendar | List** via icon toggle in header (top-right of title row), not full-width segment.

**Tech Stack:** date-fns (shared), react-big-calendar (web), react-native-calendars (mobile)

---

## Task 1: Add date-fns to shared package

**Files:**
- Modify: `package.json` (root or shared)
- If shared has no package.json: add `date-fns` to root `package.json` workspaces or create `shared/package.json`

**Step 1: Install date-fns in shared package**

From repo root:

```bash
npm install date-fns -w shared
```

(The shared workspace is `shared`; its package name is `@scope-it/shared`.)

**Step 2: Verify**

Run: `npm ls date-fns` — should show date-fns in dependency tree.

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add date-fns for calendar utilities"
```

---

## Task 2: Create shared calendar service types

**Files:**
- Create: `shared/types/calendar.ts`

**Step 1: Create the file**

```ts
/**
 * Event origin — drives default colors. Tasks created in ScopedIn vs imported
 * from Google/Outlook get different default colors. Future: tasks.import_source column.
 */
export type EventOrigin = 'scopedin' | 'google' | 'outlook' | 'apple';

/**
 * Normalized calendar event — used by web and mobile calendar views.
 * origin drives default color (getEventSourceColor). Tasks: origin from
 * task.import_source ?? 'scopedin'. External events: origin = provider.
 */
export type CalendarEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  source: 'task' | 'external';
  /** Drives default color. ScopedIn-created = 'scopedin'; imported = provider; external = provider. */
  origin: EventOrigin;
  taskId?: string;
  resource?: {
    priority?: number;
    projectId?: string | null;
    status?: string | null;
  };
};
```

**Step 2: Verify**

Run: `npm run mobile:typecheck` and ensure no errors from shared.

**Step 3: Commit**

```bash
git add shared/types/calendar.ts
git commit -m "feat: add CalendarEvent type for calendar view"
```

---

## Task 3: Create shared calendar service

**Files:**
- Create: `shared/services/calendar.ts`

**Step 1: Create the file**

```ts
import {
  endOfMonth,
  endOfWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
  isSameDay,
  isWithinInterval,
} from 'date-fns';
import type { CalendarEvent, EventOrigin } from '@shared/types/calendar';

export type TaskForCalendar = {
  id: string;
  name: string;
  due_date?: string | null;
  started_at?: string | null;
  estimated_minutes?: number | null;
  priority?: number | null;
  project_id?: string | null;
  status?: string | null;
  /** Future: set when task imported from Google/Outlook. Drives default color. */
  import_source?: EventOrigin;
};

const DEFAULT_EVENT_MINUTES = 60;

/**
 * Map a task to a calendar event. Uses due_date for placement.
 * If no due_date, uses started_at; otherwise skips (caller filters).
 */
export function taskToCalendarEvent(task: TaskForCalendar): CalendarEvent | null {
  const dateStr = task.due_date || task.started_at;
  if (!dateStr) return null;

  const start = startOfDay(new Date(dateStr));
  const mins = task.estimated_minutes ?? DEFAULT_EVENT_MINUTES;
  const end = new Date(start);
  end.setMinutes(end.getMinutes() + mins);

  return {
    id: task.id,
    title: task.name,
    start,
    end,
    source: 'task',
    origin: task.import_source ?? 'scopedin',
    taskId: task.id,
    resource: {
      priority: task.priority ?? undefined,
      projectId: task.project_id ?? undefined,
      status: task.status ?? undefined,
    },
  };
}

/**
 * Get calendar events for tasks within a date range.
 */
export function getEventsForRange(
  tasks: TaskForCalendar[],
  rangeStart: Date,
  rangeEnd: Date
): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const task of tasks) {
    const evt = taskToCalendarEvent(task);
    if (!evt) continue;
    if (isWithinInterval(evt.start, { start: rangeStart, end: rangeEnd })) {
      events.push(evt);
    }
  }
  return events;
}

/**
 * Get start and end of week containing date (Sun–Sat, configurable later).
 */
export function getWeekRange(date: Date): { start: Date; end: Date } {
  return {
    start: startOfWeek(date),
    end: endOfWeek(date),
  };
}

/**
 * Get start and end of month containing date.
 */
export function getMonthRange(date: Date): { start: Date; end: Date } {
  return {
    start: startOfMonth(date),
    end: endOfMonth(date),
  };
}

/** Re-export for convenience */
export { isSameDay, startOfDay };

/** Default colors by origin — tasks created in ScopedIn vs imported from Google/Outlook. */
const ORIGIN_COLORS: Record<EventOrigin, string> = {
  scopedin: '#087f8c',   // ScopedIn primary
  google: '#4285f4',
  outlook: '#0078d4',
  apple: '#555555',
};

/**
 * Get default color for event by origin. Use for calendar styling and notification badges.
 * Tasks created in ScopedIn vs imported from Google get different defaults.
 */
export function getEventSourceColor(event: { origin: EventOrigin }): string {
  return ORIGIN_COLORS[event.origin] ?? ORIGIN_COLORS.scopedin;
}
```

**Step 2: Adjust imports**

Ensure `@shared/types/calendar` resolves. If shared uses path aliases, verify in `tsconfig`. Standard monorepo: `@shared/*` → `shared/*`.

**Step 3: Run typecheck**

```bash
npm run mobile:typecheck
npm run web:typecheck
```

Expected: PASS

**Step 4: Commit**

```bash
git add shared/services/calendar.ts
git commit -m "feat: add shared calendar service (taskToCalendarEvent, getEventsForRange, ranges)"
```

---

## Task 4: Add react-big-calendar and date-fns to web

**Files:**
- Modify: `web/package.json`

**Step 1: Install**

```bash
npm install react-big-calendar date-fns -w web
npm install -D @types/react-big-calendar -w web
```

(Check if @types is needed — react-big-calendar may ship types.)

**Step 2: Verify**

```bash
npm run web:build
```

Expected: build succeeds.

**Step 3: Commit**

```bash
git add web/package.json package-lock.json
git commit -m "chore(web): add react-big-calendar and date-fns"
```

---

## Task 5: Create web CalendarView component

**Files:**
- Create: `web/components/CalendarView.tsx`
- Reference: `web/components/TasksPageContent.tsx` for FilterBar, TaskCard, useTasks, etc.

**Step 1: Create CalendarView**

```tsx
'use client';

import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import enUS from 'date-fns/locale/en-US';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { getEventsForRange, getEventSourceColor } from '@shared/services/calendar';
import type { Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';

const locales = { 'en-US': enUS };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

type CalendarViewProps = {
  tasks: Task[];
  onEventClick?: (event: CalendarEvent) => void;
};

export function CalendarView({ tasks, onEventClick }: CalendarViewProps) {
  const events = getEventsForRange(
    tasks,
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    new Date(new Date().getFullYear(), new Date().getMonth() + 2, 0)
  );

  return (
    <div className="h-[600px]">
      <Calendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        titleAccessor="title"
        onSelectEvent={(evt) => onEventClick?.(evt as CalendarEvent)}
        eventPropGetter={(event) => ({
          style: { backgroundColor: getEventSourceColor(event as CalendarEvent) },
        })}
        views={['month', 'week']}
        defaultView="month"
      />
    </div>
  );
}
```

**Step 2: Add calendar CSS override**

Create `web/app/calendar.css` or import in a layout if needed. Default CSS from `react-big-calendar/lib/css/react-big-calendar.css` may need theme overrides for dark mode (ScopedIn uses dark theme). For MVP, use default; refine in a follow-up.

**Step 3: Wire into TasksPageContent**

In `web/components/TasksPageContent.tsx`:

- Change view switcher from segment pills to **icon toggle** in header: [Calendar icon] [List icon] to the left of "Add Task". Use lucide-react `Calendar` and `List` icons. Add `aria-pressed` and tooltips ("Calendar", "List").
- When `viewMode === 'calendar'`, render `<CalendarView tasks={tasks} />` instead of task list.
- Remove the full-width segment row; keep FilterBar below header.
- `onEventClick` can open task detail or navigate (implement minimal: e.g. scroll to task in List view or open modal — scope down for MVP).

**Step 4: Run web build and typecheck**

```bash
npm run web:build
npm run web:typecheck
```

**Step 5: Commit**

```bash
git add web/components/CalendarView.tsx web/components/TasksPageContent.tsx
git commit -m "feat(web): add CalendarView and integrate into Tasks page"
```

---

## Task 6: Add react-native-calendars to mobile

**Files:**
- Modify: `mobile/package.json`

**Step 1: Install**

```bash
npm install react-native-calendars -w mobile
```

**Step 2: Verify**

```bash
npm run mobile:typecheck
```

**Step 3: Commit**

```bash
git add mobile/package.json package-lock.json
git commit -m "chore(mobile): add react-native-calendars"
```

---

## Task 7: Create mobile CalendarView component

**Files:**
- Create: `mobile/components/CalendarView.tsx`
- Reference: `mobile/app/(tabs)/index.tsx` for TaskCard, styles, useTasks

**Step 1: Create CalendarView**

Use `Calendar` + list for selected day, or `Agenda` for a compact day-by-day view. Agenda fits task lists well:

```tsx
import { Agenda } from 'react-native-calendars';
import { getEventsForRange } from '@shared/services/calendar';
import type { Task } from '@shared/types';
// Use existing TaskCard, Colors, etc.
```

Map `items` from Agenda’s `items` prop: keys are date strings (YYYY-MM-DD), values are arrays of events. Convert `CalendarEvent` to `Agenda`’s expected shape (consult react-native-calendars Agenda API). Use `getEventSourceColor(event)` for item/row styling or a colored dot/badge per source.

**Step 2: Integrate into HomeScreen**

In `mobile/app/(tabs)/index.tsx`:

- Change view switcher from segment pills to **icon toggle** in header/toolbar: [Calendar icon] [List icon]. Use Ionicons or similar. Match existing header styling.
- When `viewMode === 'calendar'`, render `CalendarView` instead of FlatList.
- Remove full-width segment row; keep FilterBar.
- Pass filtered tasks (by project, tags) to CalendarView.

**Step 3: Run mobile**

```bash
npm run mobile:start
```

Test on simulator/device.

**Step 4: Commit**

```bash
git add mobile/components/CalendarView.tsx mobile/app/\(tabs\)/index.tsx
git commit -m "feat(mobile): add CalendarView and integrate into Home"
```

---

## Task 8: Preserve or deprecate todayView

**Files:**
- Modify: `shared/utils/todayView.ts`
- Check usages: `grep -r isTaskInTodayView .`

**Option A (recommended):** Keep `isTaskInTodayView` for now. Calendar view replaces the Today *segment* but we might still use it for badges or “today count” elsewhere. No changes.

**Option B:** Move logic into calendar service, re-export from todayView for backward compat.

**Step 1: Grep and decide**

```bash
rg isTaskInTodayView
```

If only Tasks page used it and we removed Today segment, we can deprecate. For safety, keep it and add a comment: “Used for today count badge; calendar view uses getEventsForRange.”

**Step 2: Commit**

```bash
git add shared/utils/todayView.ts
git commit -m "docs: clarify todayView vs calendar service"
```

---

## Task 9: Run full test suite

**Commands:**

```bash
npm test
npm run web:build
npm run mobile:typecheck
```

**Expected:** All pass.

**Step: Commit if any doc/config changes**

```bash
git status
git add -A
git commit -m "chore: verify calendar implementation"  # only if there are uncommitted changes
```

---

## Verification

- [ ] View switcher (Calendar | List icon toggle) appears in header on web and mobile
- [ ] Calendar shows tasks with due_date (and optionally started_at fallback)
- [ ] Web: month and week views work; events clickable
- [ ] Mobile: agenda or calendar + list shows tasks by date
- [ ] FilterBar filters apply to calendar (filter tasks before passing to CalendarView)
- [ ] List view unchanged (existing task list behavior)
- [ ] `npm test`, `npm run web:build`, `npm run mobile:typecheck` pass

---

## Future (Out of Scope for This Plan)

- External calendar integration (Google, Outlook)
- Tasks without due_date: unscheduled bucket or fallback rules
- Drag-and-drop to reschedule
- Theme overrides for react-big-calendar (dark mode)
