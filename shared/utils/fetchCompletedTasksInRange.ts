/**
 * Fetches completed tasks within a date range, with pagination support.
 * Use when client-side filtering may miss data (e.g. year view with 1000+ tasks).
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { DateRangeOption } from './dateRange';
import { getDateRangeForPeriod } from './dateRange';

const PAGE_SIZE = 1000;

interface TaskWithCompletedAt {
  id: string;
  completed_at: string | null;
  [key: string]: unknown;
}

export async function fetchCompletedTasksInRange<T extends TaskWithCompletedAt>(
  supabase: SupabaseClient,
  userId: string,
  period: DateRangeOption,
  select = '*'
): Promise<T[]> {
  const { start, end } = getDateRangeForPeriod(period);
  const startIso = start.toISOString();
  const endIso = end.toISOString();

  const all: T[] = [];
  let offset = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { data, error } = await supabase
      .from('tasks')
      .select(select)
      .eq('user_id', userId)
      .eq('status', 'completed')
      .gte('completed_at', startIso)
      .lte('completed_at', endIso)
      .order('completed_at', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;
    if (!data?.length) break;

    all.push(...(data as unknown as T[]));
    if (data.length < PAGE_SIZE) break;

    offset += PAGE_SIZE;
  }

  return all;
}
