import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { Tables } from '@shared/types/task';
import { useCallback, useEffect, useState } from 'react';

export type Subtask = Tables<'subtasks'>;

export function useSubtasks(taskId: string | null) {
  const { session } = useAuth();
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSubtasks = useCallback(async () => {
    if (!taskId) {
      setSubtasks([]);
      setLoading(false);
      return;
    }
    if (!session?.user.id) {
      setSubtasks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('subtasks')
      .select('*')
      .eq('task_id', taskId)
      .order('position', { ascending: true });
    setSubtasks(data ?? []);
    setLoading(false);
  }, [taskId, session?.user.id]);

  useEffect(() => {
    fetchSubtasks();
  }, [fetchSubtasks]);

  const addSubtask = useCallback(
    async (title: string) => {
      if (!taskId || !session?.user.id) return;
      const position = subtasks.length;
      const tempId = `temp-${Date.now()}`;
      const tempItem: Subtask = {
        id: tempId,
        task_id: taskId,
        user_id: session.user.id,
        title,
        completed: false,
        position,
        created_at: new Date().toISOString(),
      };
      setSubtasks((prev) => [...prev, tempItem]);
      const { data, error } = await supabase
        .from('subtasks')
        .insert({ task_id: taskId, user_id: session.user.id, title, position })
        .select()
        .single();
      if (!error && data) {
        setSubtasks((prev) => prev.map((s) => (s.id === tempId ? data : s)));
      } else {
        setSubtasks((prev) => prev.filter((s) => s.id !== tempId));
      }
      return { data, error };
    },
    [taskId, session?.user.id, subtasks.length],
  );

  const toggleSubtask = useCallback(
    async (id: string, completed: boolean) => {
      setSubtasks((prev) => prev.map((s) => (s.id === id ? { ...s, completed } : s)));
      const { error } = await supabase.from('subtasks').update({ completed }).eq('id', id);
      if (error) await fetchSubtasks();
      return { error };
    },
    [fetchSubtasks],
  );

  const deleteSubtask = useCallback(
    async (id: string) => {
      setSubtasks((prev) => prev.filter((s) => s.id !== id));
      const { error } = await supabase.from('subtasks').delete().eq('id', id);
      if (error) await fetchSubtasks();
      return { error };
    },
    [fetchSubtasks],
  );

  return { subtasks, loading, addSubtask, toggleSubtask, deleteSubtask };
}
