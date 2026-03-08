import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase-client';
import { useCompletedTasksInRange as useShared } from '@shared/hooks/useCompletedTasksInRange';
import type { DateRangeOption } from '@shared/utils/dateRange';

type TaskLike = {
  completed_at?: string | null;
  estimated_minutes?: number | null;
  actual_seconds?: number | null;
};

/**
 * Returns completed tasks within the selected date range.
 * For week/month: filters in-memory. For year: fetches from Supabase with pagination.
 */
export function useCompletedTasksInRange(
  completedTasks: TaskLike[],
  range: DateRangeOption
): { tasks: TaskLike[]; loading: boolean } {
  const { session } = useAuth();
  return useShared(completedTasks, range, {
    supabase,
    userId: session?.user?.id,
  });
}
