import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';

export type TaskSession = {
  id: string;
  task_id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
};

export function useTaskSessions(supabase: SupabaseClient, taskId: string | null | undefined) {
  const [sessions, setSessions] = useState<TaskSession[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSessions = useCallback(async () => {
    if (!taskId) {
      setSessions([]);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('task_sessions')
      .select('*')
      .eq('task_id', taskId)
      .order('started_at', { ascending: true });

    if (!error && data) {
      setSessions(data as TaskSession[]);
    }
    setLoading(false);
  }, [supabase, taskId]);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  return { sessions, loading, refetch: fetchSessions };
}
