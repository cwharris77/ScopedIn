import type { SupabaseClient } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import type { DateRangeOption } from '../utils/dateRange';
import { getDateRangeForPeriod } from '../utils/dateRange';
import { fetchCompletedTasksInRange } from '../utils/fetchCompletedTasksInRange';

interface TaskWithCompletedAt {
  id?: string;
  completed_at?: string | null;
  [key: string]: unknown;
}

export interface UseCompletedTasksInRangeOptions {
  supabase: SupabaseClient;
  userId: string | undefined;
}

const COMPLETED_TASKS_RANGE_QUERY_KEY = ['completedTasksInRange'] as const;

/**
 * Returns completed tasks within the selected date range.
 * For week/month: filters in-memory. For year: fetches from Supabase with TanStack Query caching.
 */
export function useCompletedTasksInRange<T extends TaskWithCompletedAt>(
  completedTasks: T[],
  range: DateRangeOption,
  options: UseCompletedTasksInRangeOptions
): { tasks: T[]; loading: boolean } {
  const { supabase, userId } = options;

  const { data: fetchedTasks, isPending: isFetching } = useQuery({
    queryKey: [...COMPLETED_TASKS_RANGE_QUERY_KEY, userId, range],
    queryFn: () =>
      fetchCompletedTasksInRange(supabase, userId!, 'year') as Promise<T[]>,
    enabled: range === 'year' && !!userId,
    staleTime: 1000 * 60 * 2,
  });

  if (range === 'year') {
    return {
      tasks: (fetchedTasks ?? []) as T[],
      loading: !!userId && isFetching,
    };
  }

  const { start, end } = getDateRangeForPeriod(range);
  const startMs = start.getTime();
  const endMs = end.getTime();

  const filtered = completedTasks.filter((t) => {
    const at = t.completed_at;
    if (!at) return false;
    const ms = new Date(at).getTime();
    return ms >= startMs && ms <= endMs;
  });

  return { tasks: filtered, loading: false };
}
