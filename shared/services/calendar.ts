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
