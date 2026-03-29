import { describe, it, expect } from 'vitest';
import {
  formatTasksAsCsv,
  formatTasksAsJson,
  getFieldsFromGroups,
} from '@shared/utils/exportTasks';
import type { EnrichedTask } from '@shared/utils/fetchTasksForExport';

function makeTask(overrides: Partial<EnrichedTask> = {}): EnrichedTask {
  return {
    id: 'task-1', name: 'Test task', description: null, status: 'completed',
    priority: 2, estimated_minutes: 30, actual_seconds: 1800, due_date: null,
    started_at: '2026-03-01T09:00:00Z', completed_at: '2026-03-01T09:30:00Z',
    completion_notes: null, project: 'Work', tags: ['urgent', 'client'],
    recurrence_interval: null, created_at: '2026-02-01T00:00:00Z',
    updated_at: '2026-03-01T09:30:00Z', user_id: 'u1',
    subtask_count: 0, subtask_completed_count: 0,
    ...overrides,
  };
}

describe('formatTasksAsCsv', () => {
  it('returns header row only for empty array', () => {
    const result = formatTasksAsCsv([]);
    const lines = result.split('\r\n');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('id');
    expect(lines[0]).toContain('name');
    expect(lines[0]).toContain('tags');
    expect(lines[0]).toContain('project');
  });

  it('writes one data row per task', () => {
    const result = formatTasksAsCsv([makeTask(), makeTask({ id: 'task-2', name: 'Second' })]);
    const lines = result.split('\r\n');
    expect(lines).toHaveLength(3); // header + 2 rows
  });

  it('joins tags with comma inside a quoted cell', () => {
    const result = formatTasksAsCsv([makeTask({ tags: ['work', 'urgent'] })]);
    expect(result).toContain('"work,urgent"');
  });

  it('handles empty tags array without quoting', () => {
    const result = formatTasksAsCsv([makeTask({ tags: [] })]);
    const lines = result.split('\r\n');
    expect(lines).toHaveLength(2); // header + 1 row, no crash
    const cols = lines[1].split(',');
    expect(cols[12]).toBe(''); // tags column is empty
  });

  it('wraps values containing commas in double quotes', () => {
    const result = formatTasksAsCsv([makeTask({ name: 'Task, with comma' })]);
    expect(result).toContain('"Task, with comma"');
  });

  it('escapes existing double quotes by doubling them', () => {
    const result = formatTasksAsCsv([makeTask({ name: 'Task "quoted"' })]);
    expect(result).toContain('"Task ""quoted"""');
  });

  it('wraps values containing carriage returns in double quotes', () => {
    const result = formatTasksAsCsv([makeTask({ description: 'line1\r\nline2' })]);
    expect(result).toContain('"line1\r\nline2"');
  });

  it('renders null fields as empty string without crashing', () => {
    const result = formatTasksAsCsv([makeTask({ description: null, project: null, due_date: null })]);
    const lines = result.split('\r\n');
    expect(lines).toHaveLength(2);
  });

  it('columns are in the expected order (id first, created_at last)', () => {
    const header = formatTasksAsCsv([]).split('\r\n')[0];
    const cols = header.split(',');
    expect(cols[0]).toBe('id');
    expect(cols[cols.length - 1]).toBe('created_at');
  });
});

describe('getFieldsFromGroups', () => {
  it('returns fields in CSV_HEADERS order regardless of group order', () => {
    const fields = getFieldsFromGroups(['time', 'basics']);
    // name/status/priority/description come before estimated_minutes/actual_seconds in CSV_HEADERS
    expect(fields.indexOf('name')).toBeLessThan(fields.indexOf('estimated_minutes'));
  });

  it('deduplicates fields that appear in multiple groups', () => {
    // no actual overlap between groups, but ensure no duplicates
    const fields = getFieldsFromGroups(['basics', 'basics']);
    expect(fields).toEqual([...new Set(fields)]);
  });

  it('returns only fields from the requested groups', () => {
    const fields = getFieldsFromGroups(['time']);
    expect(fields).toContain('estimated_minutes');
    expect(fields).toContain('actual_seconds');
    expect(fields).not.toContain('name');
    expect(fields).not.toContain('due_date');
  });

  it('returns empty array for empty input', () => {
    expect(getFieldsFromGroups([])).toEqual([]);
  });
});

describe('formatTasksAsCsv (with activeFields)', () => {
  it('exports only the requested fields as columns', () => {
    const fields = getFieldsFromGroups(['time']);
    const result = formatTasksAsCsv([makeTask()], fields);
    const header = result.split('\r\n')[0]!.split(',');
    expect(header).toContain('estimated_minutes');
    expect(header).toContain('actual_seconds');
    expect(header).not.toContain('name');
    expect(header).not.toContain('due_date');
  });

  it('returns only header row when tasks is empty', () => {
    const fields = getFieldsFromGroups(['basics']);
    const result = formatTasksAsCsv([], fields);
    const lines = result.split('\r\n');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('name');
  });

  it('values align with the selected field columns', () => {
    const task = makeTask({ name: 'Aligned task', estimated_minutes: 45 });
    const fields = getFieldsFromGroups(['time']);
    const result = formatTasksAsCsv([task], fields);
    const [header, row] = result.split('\r\n');
    const cols = header!.split(',');
    const vals = row!.split(',');
    const minutesIdx = cols.indexOf('estimated_minutes');
    expect(vals[minutesIdx]).toBe('45');
  });
});

describe('formatTasksAsJson (with activeFields)', () => {
  it('exports only the requested fields', () => {
    const fields = getFieldsFromGroups(['time']);
    const parsed = JSON.parse(formatTasksAsJson([makeTask()], fields));
    expect(Object.keys(parsed.tasks[0])).toEqual(
      expect.arrayContaining(['estimated_minutes', 'actual_seconds']),
    );
    expect(parsed.tasks[0].name).toBeUndefined();
  });

  it('still strips user_id when activeFields is provided', () => {
    const fields = getFieldsFromGroups(['metadata']);
    const parsed = JSON.parse(formatTasksAsJson([makeTask()], fields));
    expect(parsed.tasks[0].user_id).toBeUndefined();
  });

  it('returns empty tasks array for empty input with activeFields', () => {
    const fields = getFieldsFromGroups(['basics']);
    const parsed = JSON.parse(formatTasksAsJson([], fields));
    expect(parsed).toEqual({ tasks: [] });
  });
});

describe('formatTasksAsJson', () => {
  it('returns empty tasks array for empty input', () => {
    const parsed = JSON.parse(formatTasksAsJson([]));
    expect(parsed).toEqual({ tasks: [] });
  });

  it('wraps tasks under a "tasks" key', () => {
    const parsed = JSON.parse(formatTasksAsJson([makeTask()]));
    expect(Array.isArray(parsed.tasks)).toBe(true);
    expect(parsed.tasks[0].id).toBe('task-1');
    expect(parsed.tasks[0].tags).toEqual(['urgent', 'client']);
    expect(parsed.tasks[0].project).toBe('Work');
  });

  it('does not include user_id in exported tasks', () => {
    const parsed = JSON.parse(formatTasksAsJson([makeTask()]));
    expect(parsed.tasks[0].user_id).toBeUndefined();
  });

  it('preserves numeric fields without coercion', () => {
    const parsed = JSON.parse(formatTasksAsJson([makeTask()]));
    expect(parsed.tasks[0].estimated_minutes).toBe(30);
    expect(parsed.tasks[0].actual_seconds).toBe(1800);
  });
});
