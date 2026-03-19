import type { EnrichedTask } from './fetchTasksForExport';

const CSV_HEADERS = [
  'id',
  'name',
  'description',
  'status',
  'priority',
  'estimated_minutes',
  'actual_seconds',
  'due_date',
  'started_at',
  'completed_at',
  'completion_notes',
  'project',
  'tags',
  'recurrence_interval',
  'created_at',
] as const;

function escapeCsvValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[\r\n,"]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatTasksAsCsv(tasks: EnrichedTask[]): string {
  const header = CSV_HEADERS.join(',');
  if (tasks.length === 0) return header;

  const rows = tasks.map((task) =>
    [
      task.id,
      task.name,
      task.description,
      task.status,
      task.priority,
      task.estimated_minutes,
      task.actual_seconds,
      task.due_date,
      task.started_at,
      task.completed_at,
      task.completion_notes,
      task.project,
      task.tags.join(','),
      task.recurrence_interval,
      task.created_at,
    ]
      .map(escapeCsvValue)
      .join(','),
  );

  return [header, ...rows].join('\r\n');
}

export function formatTasksAsJson(tasks: EnrichedTask[]): string {
  const sanitized = tasks.map(({ user_id: _uid, ...task }) => task);
  return JSON.stringify({ tasks: sanitized }, null, 2);
}
