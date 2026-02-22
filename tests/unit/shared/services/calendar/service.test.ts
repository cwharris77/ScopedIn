import { describe, expect, it } from 'vitest';
import {
  dateToMonthIndex,
  getEventColor,
  getEventSourceColor,
  getEventsForRange,
  getMonthGridRange,
  getMonthHeight,
  getMonthRange,
  getPriorityColor,
  getPriorityName,
  getSourceLabel,
  getTasksForDate,
  getWeekRange,
  getWeeksInMonth,
  groupEventsByDate,
  monthIndexToDate,
  taskToCalendarEvent,
  toDateKey,
} from '@shared/services/calendar/service';
import type { TaskForCalendar } from '@shared/services/calendar/service';
import type { CalendarEvent } from '@shared/types/calendar';
import { TaskPriority } from '@shared/constants';

const task = (
  overrides: Partial<TaskForCalendar> & { id: string; name: string }
): TaskForCalendar => ({
  id: overrides.id,
  name: overrides.name,
  due_date: overrides.due_date ?? null,
  started_at: overrides.started_at ?? null,
  estimated_minutes: overrides.estimated_minutes ?? null,
  priority: overrides.priority ?? null,
  project_id: overrides.project_id ?? null,
  status: overrides.status ?? null,
  import_source: overrides.import_source,
});

describe('taskToCalendarEvent', () => {
  it('returns null when task has no due_date or started_at', () => {
    expect(taskToCalendarEvent(task({ id: '1', name: 'Task' }))).toBeNull();
    expect(
      taskToCalendarEvent(task({ id: '1', name: 'Task', due_date: null, started_at: null }))
    ).toBeNull();
  });

  it('uses due_date for placement when present', () => {
    const evt = taskToCalendarEvent(
      task({
        id: '1',
        name: 'Meeting',
        due_date: '2026-02-21T12:00:00',
        estimated_minutes: 30,
      })
    );
    expect(evt).not.toBeNull();
    expect(evt!.id).toBe('1');
    expect(evt!.title).toBe('Meeting');
    expect(evt!.source).toBe('task');
    expect(evt!.origin).toBe('scopedin');
    expect(evt!.taskId).toBe('1');
    expect(toDateKey(evt!.start)).toBe('2026-02-21');
    expect(evt!.end.getTime() - evt!.start.getTime()).toBe(30 * 60 * 1000);
  });

  it('falls back to started_at when due_date is absent', () => {
    const evt = taskToCalendarEvent(
      task({ id: '2', name: 'Work', started_at: '2026-03-15T12:00:00' })
    );
    expect(evt).not.toBeNull();
    expect(toDateKey(evt!.start)).toBe('2026-03-15');
  });

  it('uses default 60 minutes when estimated_minutes is null', () => {
    const evt = taskToCalendarEvent(
      task({ id: '3', name: 'Task', due_date: '2026-02-21' })
    );
    expect(evt).not.toBeNull();
    expect(evt!.end.getTime() - evt!.start.getTime()).toBe(60 * 60 * 1000);
  });

  it('passes priority, project_id, status in resource', () => {
    const evt = taskToCalendarEvent(
      task({
        id: '4',
        name: 'Task',
        due_date: '2026-02-21',
        priority: TaskPriority.high,
        project_id: 'proj-1',
        status: 'pending',
      })
    );
    expect(evt).not.toBeNull();
    expect(evt!.resource?.priority).toBe(10);
    expect(evt!.resource?.projectId).toBe('proj-1');
    expect(evt!.resource?.status).toBe('pending');
  });

  it('uses import_source for origin when present', () => {
    const evt = taskToCalendarEvent(
      task({ id: '5', name: 'Imported', due_date: '2026-02-21', import_source: 'google' })
    );
    expect(evt).not.toBeNull();
    expect(evt!.origin).toBe('google');
  });
});

describe('getEventsForRange', () => {
  const rangeStart = new Date(2026, 1, 1);
  const rangeEnd = new Date(2026, 1, 28);

  it('returns empty array for empty tasks', () => {
    expect(getEventsForRange([], rangeStart, rangeEnd)).toEqual([]);
  });

  it('includes only events within range', () => {
    const tasks: TaskForCalendar[] = [
      task({ id: '1', name: 'In', due_date: '2026-02-15' }),
      task({ id: '2', name: 'Out before', due_date: '2026-01-15' }),
      task({ id: '3', name: 'Out after', due_date: '2026-03-15' }),
    ];
    const events = getEventsForRange(tasks, rangeStart, rangeEnd);
    expect(events).toHaveLength(1);
    expect(events[0].title).toBe('In');
  });

  it('excludes tasks without due_date or started_at', () => {
    const tasks: TaskForCalendar[] = [
      task({ id: '1', name: 'No date', due_date: null, started_at: null }),
    ];
    expect(getEventsForRange(tasks, rangeStart, rangeEnd)).toEqual([]);
  });
});

describe('toDateKey', () => {
  it('formats date as YYYY-MM-DD', () => {
    expect(toDateKey(new Date(2026, 1, 21))).toBe('2026-02-21');
    expect(toDateKey(new Date(2025, 11, 1))).toBe('2025-12-01');
  });
});

describe('getPriorityName', () => {
  it('maps priority values to names', () => {
    expect(getPriorityName(TaskPriority.low)).toBe('low');
    expect(getPriorityName(TaskPriority.medium)).toBe('medium');
    expect(getPriorityName(TaskPriority.high)).toBe('high');
  });

  it('returns medium for null or undefined', () => {
    expect(getPriorityName(null)).toBe('medium');
    expect(getPriorityName(undefined)).toBe('medium');
  });

  it('returns medium for unmapped value', () => {
    expect(getPriorityName(99)).toBe('medium');
  });
});

describe('getSourceLabel', () => {
  it('returns null for scopedin', () => {
    expect(getSourceLabel('scopedin')).toBeNull();
  });

  it('returns provider labels for external origins', () => {
    expect(getSourceLabel('google')).toBe('Google Cal');
    expect(getSourceLabel('outlook')).toBe('Outlook');
    expect(getSourceLabel('apple')).toBe('Apple');
  });
});

describe('getPriorityColor', () => {
  it('returns hex color for each priority', () => {
    expect(getPriorityColor(TaskPriority.low)).toBe('#10b981');
    expect(getPriorityColor(TaskPriority.medium)).toBe('#f59e0b');
    expect(getPriorityColor(TaskPriority.high)).toBe('#EF4444');
  });

  it('returns medium color for null', () => {
    expect(getPriorityColor(null)).toBe('#f59e0b');
  });
});

describe('groupEventsByDate', () => {
  it('returns empty map for empty events', () => {
    const m = groupEventsByDate([]);
    expect(m.size).toBe(0);
  });

  it('groups events by date key', () => {
    const evt1: CalendarEvent = {
      id: '1',
      title: 'A',
      start: new Date(2026, 1, 21),
      end: new Date(2026, 1, 21, 1, 0),
      source: 'task',
      origin: 'scopedin',
      taskId: '1',
    };
    const evt2: CalendarEvent = {
      id: '2',
      title: 'B',
      start: new Date(2026, 1, 21),
      end: new Date(2026, 1, 21, 2, 0),
      source: 'task',
      origin: 'scopedin',
      taskId: '2',
    };
    const evt3: CalendarEvent = {
      id: '3',
      title: 'C',
      start: new Date(2026, 1, 22),
      end: new Date(2026, 1, 22, 1, 0),
      source: 'task',
      origin: 'scopedin',
      taskId: '3',
    };
    const m = groupEventsByDate([evt1, evt2, evt3]);
    expect(m.get('2026-02-21')).toHaveLength(2);
    expect(m.get('2026-02-22')).toHaveLength(1);
  });
});

describe('getTasksForDate', () => {
  const tasks: TaskForCalendar[] = [
    task({ id: '1', name: 'A', due_date: '2026-02-21' }),
    task({ id: '2', name: 'B', due_date: '2026-02-21' }),
    task({ id: '3', name: 'C', due_date: '2026-02-22' }),
  ];
  const events: CalendarEvent[] = [
    {
      id: '1',
      title: 'A',
      start: new Date(2026, 1, 21),
      end: new Date(2026, 1, 21, 1, 0),
      source: 'task',
      origin: 'scopedin',
      taskId: '1',
    },
    {
      id: '2',
      title: 'B',
      start: new Date(2026, 1, 21),
      end: new Date(2026, 1, 21, 1, 0),
      source: 'task',
      origin: 'scopedin',
      taskId: '2',
    },
    {
      id: '3',
      title: 'C',
      start: new Date(2026, 1, 22),
      end: new Date(2026, 1, 22, 1, 0),
      source: 'task',
      origin: 'scopedin',
      taskId: '3',
    },
  ];

  it('returns tasks with events for the given date', () => {
    const result = getTasksForDate(tasks, events, new Date(2026, 1, 21));
    expect(result).toHaveLength(2);
    expect(result.map((r) => r.task.name).sort()).toEqual(['A', 'B']);
  });

  it('returns single task for date with one event', () => {
    const result = getTasksForDate(tasks, events, new Date(2026, 1, 22));
    expect(result).toHaveLength(1);
    expect(result[0].task.name).toBe('C');
  });

  it('returns empty array for date with no events', () => {
    const result = getTasksForDate(tasks, events, new Date(2026, 1, 23));
    expect(result).toEqual([]);
  });
});

describe('getWeekRange', () => {
  it('returns start and end of week containing date (Sun–Sat)', () => {
    const d = new Date(2026, 1, 18); // Wednesday Feb 18
    const { start, end } = getWeekRange(d);
    expect(start.getDay()).toBe(0);
    expect(end.getDay()).toBe(6);
    expect(start.getDate()).toBe(15);
    expect(end.getDate()).toBe(21);
  });
});

describe('getMonthRange', () => {
  it('returns start and end of month containing date', () => {
    const d = new Date(2026, 1, 15);
    const { start, end } = getMonthRange(d);
    expect(start.getDate()).toBe(1);
    expect(start.getMonth()).toBe(1);
    expect(end.getDate()).toBe(28);
    expect(end.getMonth()).toBe(1);
  });
});

describe('getMonthGridRange', () => {
  it('returns range including week padding before and after month', () => {
    const { start, end } = getMonthGridRange(2026, 1);
    expect(start.getDate()).toBeLessThanOrEqual(7);
    expect(start.getDay()).toBe(0);
    expect(end.getDate()).toBeGreaterThanOrEqual(28);
    expect(end.getDay()).toBe(6);
  });

  it('includes first and last day of month', () => {
    const { start, end } = getMonthGridRange(2026, 0);
    const jan1 = new Date(2026, 0, 1);
    const jan31 = new Date(2026, 0, 31);
    expect(start.getTime()).toBeLessThanOrEqual(jan1.getTime());
    expect(end.getTime()).toBeGreaterThanOrEqual(jan31.getTime());
  });
});

describe('monthIndexToDate and dateToMonthIndex', () => {
  it('round-trips correctly', () => {
    const idx = 120;
    const d = monthIndexToDate(idx);
    expect(dateToMonthIndex(d)).toBe(idx);
  });

  it('produces valid dates for indices 0 and TOTAL_MONTHS-1', () => {
    const d0 = monthIndexToDate(0);
    const dLast = monthIndexToDate(12 * 21 - 1);
    expect(d0.getTime()).toBeLessThan(dLast.getTime());
  });
});

describe('getWeeksInMonth', () => {
  it('returns 4 for February 2026 (28 days, starts Sunday)', () => {
    expect(getWeeksInMonth(2026, 1)).toBe(4);
  });

  it('returns 5 for February 2025 (28 days, starts Saturday)', () => {
    expect(getWeeksInMonth(2025, 1)).toBe(5);
  });

  it('returns 5 for July 2026 (31 days)', () => {
    expect(getWeeksInMonth(2026, 6)).toBe(5);
  });
});

describe('getMonthHeight', () => {
  it('returns positive height for valid month index', () => {
    const h = getMonthHeight(0);
    expect(h).toBeGreaterThan(0);
  });

  it('returns consistent height for same index', () => {
    expect(getMonthHeight(50)).toBe(getMonthHeight(50));
  });
});

describe('getEventSourceColor', () => {
  it('returns scopedin primary for scopedin origin', () => {
    expect(getEventSourceColor({ origin: 'scopedin' })).toBe('#087f8c');
  });

  it('returns provider colors for external origins', () => {
    expect(getEventSourceColor({ origin: 'google' })).toBe('#4285f4');
    expect(getEventSourceColor({ origin: 'outlook' })).toBe('#0078d4');
    expect(getEventSourceColor({ origin: 'apple' })).toBe('#555555');
  });
});

describe('getEventColor', () => {
  const projectMap = new Map<string, { color: string | null }>([
    ['proj-1', { color: '#ff5500' }],
    ['proj-2', { color: null }],
    ['proj-3', { color: '#00aa00' }],
  ]);

  it('returns priority color when mode is priority', () => {
    expect(
      getEventColor(
        { origin: 'scopedin' },
        { project_id: 'proj-1', priority: TaskPriority.high },
        { mode: 'priority', projectMap }
      )
    ).toBe('#EF4444');
  });

  it('returns origin color when mode is origin', () => {
    expect(
      getEventColor(
        { origin: 'google' },
        { project_id: 'proj-1', priority: TaskPriority.high },
        { mode: 'origin', projectMap }
      )
    ).toBe('#4285f4');
  });

  it('returns project color when mode is project and task has project with color', () => {
    expect(
      getEventColor(
        { origin: 'scopedin' },
        { project_id: 'proj-1', priority: TaskPriority.high },
        { mode: 'project', projectMap }
      )
    ).toBe('#ff5500');
  });

  it('falls back to priority when mode is project but project has no color', () => {
    expect(
      getEventColor(
        { origin: 'scopedin' },
        { project_id: 'proj-2', priority: TaskPriority.low },
        { mode: 'project', projectMap }
      )
    ).toBe('#10b981');
  });

  it('falls back to priority when mode is project but task has no project_id', () => {
    expect(
      getEventColor(
        { origin: 'scopedin' },
        { project_id: null, priority: TaskPriority.medium },
        { mode: 'project', projectMap }
      )
    ).toBe('#f59e0b');
  });

  it('falls back to priority when mode is project but project not in map', () => {
    expect(
      getEventColor(
        { origin: 'scopedin' },
        { project_id: 'unknown', priority: TaskPriority.high },
        { mode: 'project', projectMap }
      )
    ).toBe('#EF4444');
  });
});
