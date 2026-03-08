import { mergeTasks, type LocalTask, type RemoteTask } from '../../../../mobile/services/sync/merge';

const base = {
  id: '1',
  user_id: 'u1',
  name: 'Task',
  status: 'pending',
  priority: 5,
  category: 'work',
  estimated_minutes: 30,
  actual_seconds: 0,
  started_at: null,
  completed_at: null,
  due_date: null,
  description: null,
  project_id: null,
  completion_notes: null,
  recurrence_interval: null,
  subtask_count: 0,
  subtask_completed_count: 0,
  created_at: '2026-01-01T00:00:00Z',
};

describe('mergeTasks', () => {
  it('adds new remote task not present locally', () => {
    const remote: RemoteTask[] = [{ ...base, updated_at: '2026-01-02T00:00:00Z' }];
    const { toUpsertLocally } = mergeTasks([], remote);
    expect(toUpsertLocally).toHaveLength(1);
    expect(toUpsertLocally[0].id).toBe('1');
  });

  it('keeps local task when local updated_at is newer', () => {
    const local: LocalTask[] = [{ ...base, updated_at: '2026-01-03T00:00:00Z', synced: 0 }];
    const remote: RemoteTask[] = [{ ...base, updated_at: '2026-01-02T00:00:00Z' }];
    const { toUpsertLocally } = mergeTasks(local, remote);
    expect(toUpsertLocally).toHaveLength(0);
  });

  it('overwrites local task when remote updated_at is newer', () => {
    const local: LocalTask[] = [{ ...base, name: 'Old name', updated_at: '2026-01-01T00:00:00Z', synced: 1 }];
    const remote: RemoteTask[] = [{ ...base, name: 'New name', updated_at: '2026-01-02T00:00:00Z' }];
    const { toUpsertLocally } = mergeTasks(local, remote);
    expect(toUpsertLocally).toHaveLength(1);
    expect(toUpsertLocally[0].name).toBe('New name');
  });

  it('keeps local when updated_at is equal (local wins on tie)', () => {
    const ts = '2026-01-02T00:00:00Z';
    const local: LocalTask[] = [{ ...base, updated_at: ts, synced: 0 }];
    const remote: RemoteTask[] = [{ ...base, updated_at: ts }];
    const { toUpsertLocally } = mergeTasks(local, remote);
    expect(toUpsertLocally).toHaveLength(0);
  });
});
