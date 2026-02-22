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
import { TaskPriorityValueName, type TaskPriorityValue } from '@shared/constants';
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

/** Month names for display (January, February, ...). */
export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/** Full day names for display (Sunday, Monday, ...). */
export const DAY_NAMES_FULL = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
] as const;

/** Short day names for grid headers (Sun, Mon, ...). */
export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Re-export for convenience */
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

/** Hex colors for priority styling — matches theme (low/medium/high). */
const PRIORITY_COLORS_HEX: Record<'low' | 'medium' | 'high', string> = {
  low: '#10b981',
  medium: '#f59e0b',
  high: '#EF4444',
};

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
 */
export function getTasksForDate<T extends TaskForCalendar>(
  tasks: T[],
  events: CalendarEvent[],
  date: Date
): { task: T; event: CalendarEvent }[] {
  const key = toDateKey(date);
  const evts = events.filter((e) => toDateKey(e.start) === key);
  return evts
    .map((evt) => {
      const task = tasks.find((t) => t.id === evt.taskId);
      return task ? { task, event: evt } : null;
    })
    .filter((x): x is { task: T; event: CalendarEvent } => x != null);
}

// --- Mobile virtualization (FlatList month scrolling) ---

const _baseYear = new Date().getFullYear();
export const START_YEAR = _baseYear - 10;
export const END_YEAR = _baseYear + 10;
export const TOTAL_MONTHS = (END_YEAR - START_YEAR + 1) * 12;
export const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

/** Matches monthSubheading: fontSize 16 (~20 line) + marginBottom 8 */
const SUBHEADING_HEIGHT = 28;
/** Matches weekRow: paddingVertical 10*2 + dayNum 32 + border ~1 */
const WEEK_ROW_HEIGHT = 53;
/** Matches monthSection marginBottom */
const MONTH_SECTION_MARGIN = 24;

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

export const MONTH_DATA = Array.from({ length: TOTAL_MONTHS }, (_, i) => ({
  monthIndex: i,
}));

/** Default colors by origin — tasks created in ScopedIn vs imported from Google/Outlook. */
const ORIGIN_COLORS: Record<EventOrigin, string> = {
  scopedin: '#087f8c', // ScopedIn primary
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
