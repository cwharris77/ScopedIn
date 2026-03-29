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

export type CsvHeader = (typeof CSV_HEADERS)[number];

export type ExportFieldGroupKey = 'basics' | 'time' | 'dates' | 'context' | 'metadata';

export const EXPORT_FIELD_GROUPS: Record<
  ExportFieldGroupKey,
  { label: string; description: string; fields: CsvHeader[] }
> = {
  basics: {
    label: 'Task details',
    description: 'Name, status, priority, description',
    fields: ['name', 'status', 'priority', 'description'],
  },
  time: {
    label: 'Time tracking',
    description: 'Estimated time, actual time tracked',
    fields: ['estimated_minutes', 'actual_seconds'],
  },
  dates: {
    label: 'Dates & schedule',
    description: 'Due date, start, completion, repeats',
    fields: ['due_date', 'started_at', 'completed_at', 'recurrence_interval'],
  },
  context: {
    label: 'Organization',
    description: 'Project, tags, completion notes',
    fields: ['project', 'tags', 'completion_notes'],
  },
  metadata: {
    label: 'Technical',
    description: 'Task ID, created date',
    fields: ['id', 'created_at'],
  },
};

export const EXPORT_FIELD_GROUP_ORDER: ExportFieldGroupKey[] = [
  'basics',
  'time',
  'dates',
  'context',
  'metadata',
];

export const DEFAULT_FIELD_GROUPS: ExportFieldGroupKey[] = ['basics', 'time', 'dates', 'context'];

/** Returns CSV_HEADERS-ordered list of fields from the given groups. */
export function getFieldsFromGroups(groups: ExportFieldGroupKey[]): CsvHeader[] {
  const selected = new Set(groups.flatMap((g) => EXPORT_FIELD_GROUPS[g].fields));
  return CSV_HEADERS.filter((h) => selected.has(h));
}

function escapeCsvValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[\r\n,"]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatTasksAsCsv(tasks: EnrichedTask[], activeFields?: CsvHeader[]): string {
  const fields = activeFields ?? [...CSV_HEADERS];
  const header = fields.join(',');
  if (tasks.length === 0) return header;

  const rows = tasks.map((task) =>
    fields
      .map((field) => {
        const val = (task as Record<string, unknown>)[field];
        const raw = Array.isArray(val) ? val.join(',') : val;
        return escapeCsvValue(raw as string | number | null | undefined);
      })
      .join(','),
  );

  return [header, ...rows].join('\r\n');
}

export function formatTasksAsJson(tasks: EnrichedTask[], activeFields?: CsvHeader[]): string {
  const sanitized = tasks.map((task) => {
    const { user_id: _uid, ...rest } = task;
    if (!activeFields) return rest;
    const filtered: Record<string, unknown> = {};
    for (const f of activeFields) {
      if (f in rest) filtered[f] = (rest as Record<string, unknown>)[f];
    }
    return filtered;
  });
  return JSON.stringify({ tasks: sanitized }, null, 2);
}
