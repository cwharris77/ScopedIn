'use client';

import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useCompletedTasksInRange as useShared } from '@shared/hooks/useCompletedTasksInRange';
import type { Task } from '@shared/types';
import type { DateRangeOption } from '@shared/utils/dateRange';

/**
 * Returns completed tasks within the selected date range.
 * For week/month: filters in-memory. For year: fetches from Supabase with pagination.
 */
export function useCompletedTasksInRange(
  completedTasks: Task[],
  range: DateRangeOption
): { tasks: Task[]; loading: boolean } {
  const { session } = useAuth();
  return useShared(completedTasks, range, {
    supabase,
    userId: session?.user?.id,
  });
}
