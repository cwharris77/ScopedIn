import type { SupabaseClient } from '@supabase/supabase-js';
import type { Task } from '@shared/types/task';

export type EnrichedTask = Omit<Task, 'project_id'> & {
  project: string | null;
  tags: string[];
};

interface RawTaskJoin {
  projects: { name: string } | null;
  task_tags: { tags: { name: string } | null }[];
  [key: string]: unknown;
}

const PAGE_SIZE = 1000;

/**
 * Fetch all tasks for export, paginated in 1000-row chunks.
 * Filters on `created_at` (when the task was created, not completed).
 * @param startDate - ISO date string `YYYY-MM-DD` (start of range, inclusive)
 * @param endDate   - ISO date string `YYYY-MM-DD` (end of range, inclusive — full day)
 */
export async function fetchTasksForExport(
  supabase: SupabaseClient,
  options: { userId: string; startDate: string; endDate: string },
): Promise<EnrichedTask[]> {
  const { userId, startDate, endDate } = options;
  const all: EnrichedTask[] = [];
  let offset = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { data, error } = await supabase
      .from('tasks')
      .select('*, projects(name), task_tags(tags(name))')
      .eq('user_id', userId)
      .gte('created_at', startDate)
      .lte('created_at', endDate + 'T23:59:59.999Z')
      .order('created_at', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;
    if (!data?.length) break;

    const enriched = (data as unknown as RawTaskJoin[]).map((raw) => {
      const { projects, task_tags, project_id: _pid, ...rest } = raw as any;
      return {
        ...rest,
        project: projects?.name ?? null,
        tags: (task_tags ?? [])
          .map((tt: { tags: { name: string } | null }) => tt.tags?.name)
          .filter((n: string | undefined): n is string => typeof n === 'string'),
      } as EnrichedTask;
    });

    all.push(...enriched);
    if (data.length < PAGE_SIZE) break;

    offset += PAGE_SIZE;
  }

  return all;
}
