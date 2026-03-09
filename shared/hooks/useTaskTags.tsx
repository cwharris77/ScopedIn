import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Tag } from '@shared/types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

const EMPTY_TAGS: Tag[] = [];

const TASK_TAGS_QUERY_KEY = ['taskTags'] as const;

function taskTagsQueryKey(userId: string | undefined) {
  return [...TASK_TAGS_QUERY_KEY, userId] as const;
}

async function fetchTaskTags(userId: string): Promise<Map<string, Tag[]>> {
  const { data: taskRows } = await supabase
    .from('tasks')
    .select('id')
    .eq('user_id', userId);

  const taskIds = taskRows?.map((t) => t.id) || [];

  if (taskIds.length === 0) return new Map();

  const { data, error } = await supabase
    .from('task_tags')
    .select('task_id, tags(*)')
    .in('task_id', taskIds);

  if (error) throw error;

  const map = new Map<string, Tag[]>();
  for (const row of data ?? []) {
    const taskId = row.task_id;
    const tag = row.tags as unknown as Tag;
    if (!tag) continue;
    if (!map.has(taskId)) map.set(taskId, []);
    map.get(taskId)!.push(tag);
  }
  return map;
}

export function useTaskTags() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const key = taskTagsQueryKey(userId);

  const {
    data: tagsByTaskId = new Map<string, Tag[]>(),
    isPending: loading,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: () => fetchTaskTags(userId!),
    enabled: !!userId,
    staleTime: 1000 * 60 * 2,
  });

  const invalidateTaskTags = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: TASK_TAGS_QUERY_KEY });
  }, [queryClient]);

  const setTaskTagsMutation = useMutation({
    mutationFn: async ({
      taskId,
      tagIds,
    }: {
      taskId: string;
      tagIds: string[];
    }) => {
      await supabase.from('task_tags').delete().eq('task_id', taskId);
      if (tagIds.length > 0) {
        await supabase
          .from('task_tags')
          .insert(tagIds.map((tagId) => ({ task_id: taskId, tag_id: tagId })));
      }
    },
    onSuccess: () => invalidateTaskTags(),
  });

  const setTaskTags = useCallback(
    async (taskId: string, tagIds: string[]) => {
      await setTaskTagsMutation.mutateAsync({ taskId, tagIds });
    },
    [setTaskTagsMutation]
  );

  const getTagsForTask = useCallback(
    (taskId: string): Tag[] => tagsByTaskId.get(taskId) ?? EMPTY_TAGS,
    [tagsByTaskId]
  );

  return {
    tagsByTaskId,
    loading,
    setTaskTags,
    getTagsForTask,
    refetch,
  };
}
