import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Tag, TagInsert, TagUpdate } from '@shared/types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

/**
 * Minimal error interface to avoid direct dependency on @supabase/supabase-js
 */
export interface MinimalPostgrestError {
  message: string;
  details: string;
  hint: string;
  code: string;
}

const TAGS_QUERY_KEY = ['tags'] as const;

function tagsQueryKey(userId: string | undefined) {
  return [...TAGS_QUERY_KEY, userId] as const;
}

async function fetchTags(userId: string) {
  const { data, error } = await supabase
    .from('tags')
    .select('*')
    .eq('user_id', userId)
    .order('name', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export function useTags() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const key = tagsQueryKey(userId);

  const {
    data: tags = [],
    isPending: loading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: () => fetchTags(userId!),
    enabled: !!userId,
    staleTime: 1000 * 60 * 2,
  });

  const error = queryError
    ? ({
        message: (queryError as unknown as MinimalPostgrestError).message ?? String(queryError),
        details: (queryError as unknown as MinimalPostgrestError).details ?? '',
        hint: (queryError as unknown as MinimalPostgrestError).hint ?? '',
        code: (queryError as unknown as MinimalPostgrestError).code ?? '',
      } as MinimalPostgrestError)
    : null;

  const invalidateTags = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
  }, [queryClient]);

  const addTagMutation = useMutation({
    mutationFn: async (tagData: Omit<TagInsert, 'user_id'>) => {
      const { data, error } = await supabase
        .from('tags')
        .insert({ ...tagData, user_id: userId! })
        .select()
        .single();
      if (error) throw error;
      return data as Tag;
    },
    onSuccess: () => invalidateTags(),
  });

  const addTag = useCallback(
    async (tagData: Omit<TagInsert, 'user_id'>) => {
      if (!userId) return { data: null, error: 'No user' };
      try {
        const data = await addTagMutation.mutateAsync(tagData);
        return { data, error: null };
      } catch (err) {
        return { data: null, error: err };
      }
    },
    [userId, addTagMutation]
  );

  const updateTagMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: TagUpdate }) => {
      const { data, error } = await supabase
        .from('tags')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Tag;
    },
    onSuccess: () => invalidateTags(),
  });

  const updateTag = useCallback(
    async (id: string, updates: TagUpdate) => {
      try {
        const data = await updateTagMutation.mutateAsync({ id, updates });
        return { data, error: null };
      } catch (err) {
        return { data: null, error: err };
      }
    },
    [updateTagMutation]
  );

  const deleteTagMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tags').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => invalidateTags(),
  });

  const deleteTag = useCallback(
    async (id: string) => {
      try {
        await deleteTagMutation.mutateAsync(id);
        return { error: null };
      } catch (err) {
        return { error: err };
      }
    },
    [deleteTagMutation]
  );

  return {
    tags,
    loading,
    error,
    addTag,
    updateTag,
    deleteTag,
    refetch,
  };
}
