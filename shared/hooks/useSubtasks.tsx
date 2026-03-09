import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { Tables } from '@shared/types/task';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

export type Subtask = Tables<'subtasks'>;

const SUBTASKS_QUERY_KEY = ['subtasks'] as const;

function subtasksQueryKey(taskId: string | null) {
  return [...SUBTASKS_QUERY_KEY, taskId] as const;
}

async function fetchSubtasks(
  taskId: string,
  _userId: string
): Promise<Subtask[]> {
  const { data } = await supabase
    .from('subtasks')
    .select('*')
    .eq('task_id', taskId)
    .order('position', { ascending: true });
  return data ?? [];
}

export function useSubtasks(taskId: string | null) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const key = subtasksQueryKey(taskId);

  const {
    data: subtasks = [],
    isPending,
  } = useQuery({
    queryKey: key,
    queryFn: () => fetchSubtasks(taskId!, userId!),
    enabled: !!taskId && !!userId,
    staleTime: 1000 * 60,
  });

  const invalidateSubtasks = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: key });
  }, [queryClient, key]);

  const addSubtaskMutation = useMutation({
    mutationFn: async ({ title, position }: { title: string; position: number }) => {
      const { data, error } = await supabase
        .from('subtasks')
        .insert({
          task_id: taskId!,
          user_id: userId!,
          title,
          position,
        })
        .select()
        .single();
      if (error) throw error;
      return data as Subtask;
    },
    onSuccess: () => invalidateSubtasks(),
  });

  const addSubtask = useCallback(
    async (title: string) => {
      if (!taskId || !userId) return { data: null, error: 'No task or user' };
      const position = subtasks.length;
      try {
        const data = await addSubtaskMutation.mutateAsync({ title, position });
        return { data, error: null };
      } catch (err) {
        return { data: null, error: err };
      }
    },
    [taskId, userId, subtasks.length, addSubtaskMutation]
  );

  const toggleSubtaskMutation = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      const { error } = await supabase
        .from('subtasks')
        .update({ completed })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => invalidateSubtasks(),
  });

  const toggleSubtask = useCallback(
    async (id: string, completed: boolean) => {
      try {
        await toggleSubtaskMutation.mutateAsync({ id, completed });
        return { error: null };
      } catch (err) {
        return { error: err };
      }
    },
    [toggleSubtaskMutation]
  );

  const deleteSubtaskMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('subtasks').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => invalidateSubtasks(),
  });

  const deleteSubtask = useCallback(
    async (id: string) => {
      try {
        await deleteSubtaskMutation.mutateAsync(id);
        return { error: null };
      } catch (err) {
        return { error: err };
      }
    },
    [deleteSubtaskMutation]
  );

  return {
    subtasks,
    loading: !!taskId && !!userId && isPending,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
  };
}
