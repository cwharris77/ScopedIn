import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Project, ProjectInsert, ProjectUpdate } from '@shared/types';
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

const PROJECTS_QUERY_KEY = ['projects'] as const;

function projectsQueryKey(userId: string | undefined) {
  return [...PROJECTS_QUERY_KEY, userId] as const;
}

async function fetchProjects(userId: string) {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .eq('archived', false)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export function useProjects() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const key = projectsQueryKey(userId);

  const {
    data: projects = [],
    isPending: loading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: () => fetchProjects(userId!),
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

  const invalidateProjects = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
  }, [queryClient]);

  const addProjectMutation = useMutation({
    mutationFn: async (projectData: Omit<ProjectInsert, 'user_id'>) => {
      const { data, error } = await supabase
        .from('projects')
        .insert({ ...projectData, user_id: userId! })
        .select()
        .single();
      if (error) throw error;
      return data as Project;
    },
    onSuccess: () => invalidateProjects(),
  });

  const addProject = useCallback(
    async (projectData: Omit<ProjectInsert, 'user_id'>) => {
      if (!userId) return { data: null, error: 'No user' };
      try {
        const data = await addProjectMutation.mutateAsync(projectData);
        return { data, error: null };
      } catch (err) {
        return { data: null, error: err };
      }
    },
    [userId, addProjectMutation]
  );

  const updateProjectMutation = useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: ProjectUpdate;
    }) => {
      const { data, error } = await supabase
        .from('projects')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return { data: data as Project, id };
    },
    onSuccess: ({ data, id }) => {
      if (data.archived) {
        queryClient.setQueryData<Project[]>(key, (old) =>
          old ? old.filter((p) => p.id !== id) : old
        );
      } else {
        queryClient.setQueryData<Project[]>(key, (old) =>
          old ? old.map((p) => (p.id === id ? data : p)) : old
        );
      }
    },
  });

  const updateProject = useCallback(
    async (id: string, updates: ProjectUpdate) => {
      try {
        const { data } = await updateProjectMutation.mutateAsync({ id, updates });
        return { data, error: null };
      } catch (err) {
        return { data: null, error: err };
      }
    },
    [updateProjectMutation]
  );

  const deleteProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('projects').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_, id) => {
      queryClient.setQueryData<Project[]>(key, (old) =>
        old ? old.filter((p) => p.id !== id) : old
      );
    },
  });

  const deleteProject = useCallback(
    async (id: string) => {
      try {
        await deleteProjectMutation.mutateAsync(id);
        return { error: null };
      } catch (err) {
        return { error: err };
      }
    },
    [deleteProjectMutation]
  );

  return {
    projects,
    loading,
    error,
    addProject,
    updateProject,
    deleteProject,
    refetch,
  };
}
