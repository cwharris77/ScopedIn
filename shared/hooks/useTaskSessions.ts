import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';

export type TaskSession = {
  id: string;
  task_id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
};

/**
 * Provides React state for task session records and a callable refetch for a specified task ID.
 *
 * When `taskId` is falsy the hook clears any loaded sessions and error state.
 *
 * @param taskId - The task's `id` to load sessions for; pass `null`/`undefined` to clear sessions.
 * @returns An object with:
 *  - `sessions`: the loaded TaskSession records ordered by `started_at` ascending
 *  - `loading`: `true` while a fetch is in progress, `false` otherwise
 *  - `error`: the last fetch `Error` or `null` if none occurred
 *  - `refetch`: a function to re-run the sessions fetch
 */
export function useTaskSessions(supabase: SupabaseClient, taskId: string | null | undefined) {
  const [sessions, setSessions] = useState<TaskSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchSessions = useCallback(async () => {
    if (!taskId) {
      setSessions([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from('task_sessions')
      .select('*')
      .eq('task_id', taskId)
      .order('started_at', { ascending: true });

    if (queryError) {
      setError(queryError);
      setSessions([]);
    } else if (data) {
      setSessions(data as TaskSession[]);
    }
    setLoading(false);
  }, [supabase, taskId]);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  return { sessions, loading, error, refetch: fetchSessions };
}
