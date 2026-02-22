import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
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

/**
 * Returns completed tasks within the selected date range.
 * For week/month: filters in-memory. For year: fetches from Supabase with pagination.
 */
export function useCompletedTasksInRange<T extends TaskWithCompletedAt>(
  completedTasks: T[],
  range: DateRangeOption,
  options: UseCompletedTasksInRangeOptions
): { tasks: T[]; loading: boolean } {
  const { supabase, userId } = options;
  const [fetchedTasks, setFetchedTasks] = useState<T[] | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchForYear = useCallback(async () => {
    if (!userId) return;

    setLoading(true);
    try {
      // fetch returns tasks with required id; cast to T[] for caller's type
      const tasks = (await fetchCompletedTasksInRange(supabase, userId, 'year')) as T[];
      setFetchedTasks(tasks);
    } catch (err) {
      console.error('Failed to fetch tasks for year range:', err);
      setFetchedTasks([]);
    } finally {
      setLoading(false);
    }
  }, [supabase, userId]);

  useEffect(() => {
    if (range === 'year') {
      fetchForYear();
    } else {
      setFetchedTasks(null);
    }
  }, [range, fetchForYear]);

  if (range === 'year') {
    return { tasks: (fetchedTasks ?? []) as T[], loading };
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
