import type { SupabaseClient } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';

export type TaskSession = {
  id: string;
  task_id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
};

const TASK_SESSIONS_QUERY_KEY = ['taskSessions'] as const;

async function fetchSessions(
  supabase: SupabaseClient,
  taskId: string
): Promise<TaskSession[]> {
  const { data, error } = await supabase
    .from('task_sessions')
    .select('*')
    .eq('task_id', taskId)
    .order('started_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as TaskSession[];
}

/**
 * Provides task session records for a specified task ID with TanStack Query caching.
 *
 * When `taskId` is falsy the hook returns empty sessions and no loading state.
 *
 * @param supabase - Supabase client instance
 * @param taskId - The task's `id` to load sessions for; pass `null`/`undefined` to clear.
 * @returns An object with:
 *  - `sessions`: the loaded TaskSession records ordered by `started_at` ascending
 *  - `loading`: `true` while a fetch is in progress, `false` otherwise
 *  - `error`: the last fetch `Error` or `null` if none occurred
 *  - `refetch`: a function to re-run the sessions fetch
 */
export function useTaskSessions(
  supabase: SupabaseClient,
  taskId: string | null | undefined
) {
  const {
    data: sessions = [],
    isPending,
    error,
    refetch,
  } = useQuery({
    queryKey: [...TASK_SESSIONS_QUERY_KEY, taskId],
    queryFn: () => fetchSessions(supabase, taskId!),
    enabled: !!taskId,
    staleTime: 1000 * 60, // 1 minute
  });

  return {
    sessions,
    loading: !!taskId && isPending,
    error: error ?? null,
    refetch,
  };
}
