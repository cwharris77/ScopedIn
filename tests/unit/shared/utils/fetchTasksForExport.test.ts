import { describe, it, expect, vi } from 'vitest';
import { fetchTasksForExport } from '@shared/utils/fetchTasksForExport';

function makeSupabase(pages: unknown[][]) {
  let callCount = 0;
  const rangeImpl = vi.fn(() => {
    const data = pages[callCount] ?? [];
    callCount++;
    return Promise.resolve({ data, error: null });
  });
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          gte: () => ({
            lte: () => ({
              order: () => ({
                range: rangeImpl,
              }),
            }),
          }),
        }),
      }),
    }),
    _rangeImpl: rangeImpl,
  };
}

const BASE_RAW = {
  id: 't1', name: 'Task A', status: 'completed', priority: 1,
  estimated_minutes: 30, actual_seconds: 1800, due_date: null,
  started_at: null, completed_at: '2026-03-01T10:00:00Z',
  completion_notes: null, description: null, recurrence_interval: null,
  created_at: '2026-02-01T00:00:00Z', updated_at: '2026-03-01T10:00:00Z',
  user_id: 'u1', project_id: 'proj-1', subtask_count: 0, subtask_completed_count: 0,
};

describe('fetchTasksForExport', () => {
  it('returns empty array when query returns no rows', async () => {
    const supabase = makeSupabase([[]]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result).toEqual([]);
  });

  it('flattens project name and tags from join response', async () => {
    const raw = {
      ...BASE_RAW,
      projects: { name: 'Work' },
      task_tags: [{ tags: { name: 'urgent' } }, { tags: { name: 'client' } }],
    };
    const supabase = makeSupabase([[raw], []]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result).toHaveLength(1);
    expect(result[0].project).toBe('Work');
    expect(result[0].tags).toEqual(['urgent', 'client']);
    expect('project_id' in result[0]).toBe(false);
  });

  it('handles null project and empty tags', async () => {
    const raw = { ...BASE_RAW, projects: null, task_tags: [] };
    const supabase = makeSupabase([[raw], []]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result[0].project).toBeNull();
    expect(result[0].tags).toEqual([]);
  });

  it('filters out null tag entries from task_tags', async () => {
    const raw = {
      ...BASE_RAW,
      projects: null,
      task_tags: [{ tags: { name: 'real' } }, { tags: null }],
    };
    const supabase = makeSupabase([[raw], []]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result[0].tags).toEqual(['real']);
  });

  it('paginates: fetches second page when first page is full (1000 rows)', async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => ({
      ...BASE_RAW, id: `t${i}`, projects: null, task_tags: [],
    }));
    const page2 = Array.from({ length: 5 }, (_, i) => ({
      ...BASE_RAW, id: `t${1000 + i}`, projects: null, task_tags: [],
    }));
    const supabase = makeSupabase([page1, page2]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result).toHaveLength(1005);
    expect(supabase._rangeImpl).toHaveBeenCalledTimes(2);
  });

  it('stops after partial page without extra fetch', async () => {
    const page1 = Array.from({ length: 3 }, (_, i) => ({
      ...BASE_RAW, id: `t${i}`, projects: null, task_tags: [],
    }));
    const supabase = makeSupabase([page1]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result).toHaveLength(3);
    expect(supabase._rangeImpl).toHaveBeenCalledTimes(1);
  });

  it('throws on Supabase error', async () => {
    const supabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            gte: () => ({
              lte: () => ({
                order: () => ({
                  range: () => Promise.resolve({ data: null, error: new Error('DB error') }),
                }),
              }),
            }),
          }),
        }),
      }),
    };
    await expect(
      fetchTasksForExport(supabase as any, { userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18' })
    ).rejects.toThrow('DB error');
  });
});
