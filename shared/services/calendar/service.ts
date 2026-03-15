import {
  endOfMonth,
  endOfWeek,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
  isSameDay,
  isWithinInterval,
} from 'date-fns';
import {
  MONTH_DATA,
  MONTH_NAMES,
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  DOW_LABELS,
  END_YEAR,
  ORIGIN_COLORS,
  PRIORITY_COLORS_HEX,
  START_YEAR,
  TOTAL_MONTHS,
  MONTH_GRID_LAYOUT,
  TaskPriorityValueName,
  type TaskPriorityValue,
} from '@shared/constants';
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
  let start: Date;
  if (task.due_date) {
    // due_date may be stored as "YYYY-MM-DD" or "YYYY-MM-DDT12:00:00.000Z".
    // Slice to date-only and use local noon to avoid UTC midnight shifting the day.
    start = startOfDay(new Date(task.due_date.slice(0, 10) + 'T12:00:00'));
  } else if (task.started_at) {
    // started_at is a real UTC timestamp — parse directly for correct local date.
    start = startOfDay(new Date(task.started_at));
  } else {
    return null;
  }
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

/**
 * Get date range for a month calendar grid (includes surrounding week padding).
 * Used by web and mobile for rendering the month view.
 */
export function getMonthGridRange(year: number, month: number): { start: Date; end: Date } {
  const monthStart = startOfMonth(new Date(year, month, 1));
  const monthEnd = endOfMonth(new Date(year, month, 1));
  return {
    start: startOfWeek(monthStart),
    end: endOfWeek(monthEnd),
  };
}

/** Re-export calendar constants for consumers importing from service. */
export {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  DOW_LABELS,
  MONTH_DATA,
  MONTH_NAMES,
  START_YEAR,
  END_YEAR,
  TOTAL_MONTHS,
} from '@shared/constants';

export { isSameDay, startOfDay };

/**
 * Format date as YYYY-MM-DD key for grouping events by day.
 */
export function toDateKey(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

/**
 * Map task priority value (1/5/10) to display name. Used by calendar views for styling.
 */
export function getPriorityName(
  priority: number | null | undefined
): 'low' | 'medium' | 'high' {
  if (priority == null) return 'medium';
  const name = TaskPriorityValueName[priority as TaskPriorityValue];
  return (name ?? 'medium') as 'low' | 'medium' | 'high';
}

/**
 * Get display label for event origin. Returns null for scopedin (omit "ScopedIn" badge).
 */
export function getSourceLabel(origin: EventOrigin): string | null {
  if (origin === 'scopedin') return null;
  if (origin === 'google') return 'Google Cal';
  if (origin === 'outlook') return 'Outlook';
  if (origin === 'apple') return 'Apple';
  return null;
}

/**
 * Get hex color for priority. Use for calendar pills, badges, inline styles.
 */
export function getPriorityColor(priority: number | null | undefined): string {
  return PRIORITY_COLORS_HEX[getPriorityName(priority)];
}

/**
 * Group calendar events by date key (YYYY-MM-DD). Used by web and mobile calendar views.
 */
export function groupEventsByDate(
  events: CalendarEvent[]
): Map<string, CalendarEvent[]> {
  const m = new Map<string, CalendarEvent[]>();
  for (const evt of events) {
    const key = toDateKey(evt.start);
    const arr = m.get(key) ?? [];
    arr.push(evt);
    m.set(key, arr);
  }
  return m;
}

/**
 * Get tasks with their events for a specific date. Filters tasks that have events on that day.
 * Accepts an optional pre-built taskMap for O(1) lookups instead of O(n) per event.
 */
export function getTasksForDate<T extends TaskForCalendar>(
  tasks: T[],
  events: CalendarEvent[],
  date: Date,
  taskMap?: Map<string, T>
): { task: T; event: CalendarEvent }[] {
  const key = toDateKey(date);
  const evts = events.filter((e) => toDateKey(e.start) === key);
  const lookup = taskMap ?? new Map(tasks.map((t) => [t.id, t]));
  const result: { task: T; event: CalendarEvent }[] = [];
  for (const evt of evts) {
    const task = lookup.get(evt.taskId ?? '');
    if (task) result.push({ task, event: evt });
  }
  return result;
}

// --- Mobile virtualization (FlatList month scrolling) ---

const { SUBHEADING_HEIGHT, WEEK_ROW_HEIGHT, MONTH_SECTION_MARGIN } = MONTH_GRID_LAYOUT;

export function monthIndexToDate(monthIndex: number): Date {
  const year = START_YEAR + Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  return new Date(year, month, 1);
}

export function dateToMonthIndex(d: Date): number {
  return (d.getFullYear() - START_YEAR) * 12 + d.getMonth();
}

export function getWeeksInMonth(year: number, month: number): number {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = first.getDay();
  const days = last.getDate();
  const cells = startDow + days;
  return Math.ceil(cells / 7);
}

const monthHeightCache: number[] = [];

export function getMonthHeight(monthIndex: number): number {
  if (monthHeightCache[monthIndex] != null) {
    return monthHeightCache[monthIndex];
  }
  const d = monthIndexToDate(monthIndex);
  const weeks = getWeeksInMonth(d.getFullYear(), d.getMonth());
  const h = SUBHEADING_HEIGHT + weeks * WEEK_ROW_HEIGHT + MONTH_SECTION_MARGIN;
  monthHeightCache[monthIndex] = h;
  return h;
}

const offsetCache: number[] = [0];

export function getCumulativeOffset(index: number): number {
  if (index <= 0) return 0;
  while (offsetCache.length <= index) {
    const i = offsetCache.length - 1;
    offsetCache.push(offsetCache[i] + getMonthHeight(i));
  }
  return offsetCache[index];
}

export function getMonthItemLayout(
  _data: ArrayLike<{ monthIndex: number }> | null | undefined,
  index: number
): { length: number; offset: number; index: number } {
  const offset = getCumulativeOffset(index);
  const length = getMonthHeight(index);
  return { length, offset, index };
}

/**
 * Get default color for event by origin. Use for calendar styling and notification badges.
 * Tasks created in ScopedIn vs imported from Google get different defaults.
 */
export function getEventSourceColor(event: { origin: EventOrigin }): string {
  return ORIGIN_COLORS[event.origin] ?? ORIGIN_COLORS.scopedin;
}

export type CalendarEventColorMode = 'priority' | 'project' | 'origin';

export type GetEventColorOptions = {
  mode: CalendarEventColorMode;
  projectMap?: Map<string, { color: string | null }>;
};

/**
 * Get event color based on user-selected mode. Use for customizable calendar event colors.
 * - priority: use task priority (low/medium/high)
 * - project: use project color when available, else priority
 * - origin: use event origin (scopedin/google/outlook/apple)
 */
export function getEventColor(
  event: { origin: EventOrigin },
  task: { project_id?: string | null; priority?: number | null },
  options: GetEventColorOptions
): string {
  const { mode, projectMap } = options;
  if (mode === 'origin') return getEventSourceColor(event);
  if (mode === 'project' && task.project_id && projectMap) {
    const project = projectMap.get(task.project_id);
    if (project?.color) return project.color;
  }
  return getPriorityColor(task.priority);
}
