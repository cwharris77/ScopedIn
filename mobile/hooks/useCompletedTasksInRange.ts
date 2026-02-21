import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Task } from '@/lib/supabase';
import type { DateRangeOption } from '@shared/utils/dateRange';
import { getDateRangeForPeriod } from '@shared/utils/dateRange';
import { fetchCompletedTasksInRange } from '@shared/utils/fetchCompletedTasksInRange';
import { useCallback, useEffect, useState } from 'react';

type TaskLike = { completed_at?: string | null; estimated_minutes?: number | null; actual_seconds?: number | null };

/**
 * Returns completed tasks within the selected date range.
 * For week/month: filters in-memory. For year: fetches from Supabase with pagination.
 */
export function useCompletedTasksInRange(
  completedTasks: TaskLike[],
  range: DateRangeOption
): { tasks: TaskLike[]; loading: boolean } {
  const { session } = useAuth();
  const [fetchedTasks, setFetchedTasks] = useState<Task[] | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchForYear = useCallback(async () => {
    if (!session?.user?.id) return;

    setLoading(true);
    try {
      const tasks = await fetchCompletedTasksInRange<Task>(
        supabase,
        session.user.id,
        'year'
      );
      setFetchedTasks(tasks);
    } catch (err) {
      console.error('Failed to fetch tasks for year range:', err);
      setFetchedTasks([]);
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (range === 'year') {
      fetchForYear();
    } else {
      setFetchedTasks(null);
    }
  }, [range, fetchForYear]);

  if (range === 'year') {
    return { tasks: (fetchedTasks ?? []) as TaskLike[], loading };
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
