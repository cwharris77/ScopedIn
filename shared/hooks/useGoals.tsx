import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

export interface UserGoal {
  id: string;
  type: 'accuracy' | 'consistency' | 'cadence' | 'custom';
  target_value: number | null;
  target_unit: string | null;
  window_days: number;
  project_id: string | null;
  tag_id: string | null;
  is_active: boolean;
  created_at: string;
}

export interface GoalCheckpoint {
  id: string;
  goal_id: string;
  window_start: string;
  window_end: string;
  achieved: boolean;
  actual_value: number | null;
  task_count: number;
  created_at: string;
}

export interface UserMilestone {
  id: string;
  milestone_type: string;
  achieved_at: string;
  metadata: Record<string, unknown> | null;
}

const GOALS_QUERY_KEY = ['goals'] as const;

function goalsQueryKey(userId: string | undefined) {
  return [...GOALS_QUERY_KEY, userId] as const;
}

async function fetchGoalsData(userId: string) {
  const [goalsRes, checkpointsRes, milestonesRes] = await Promise.all([
    supabase
      .from('user_goals')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    supabase
      .from('goal_checkpoints')
      .select('*')
      .eq('user_id', userId)
      .order('window_end', { ascending: false })
      .limit(20),
    supabase
      .from('user_milestones')
      .select('*')
      .eq('user_id', userId)
      .order('achieved_at', { ascending: false })
      .limit(10),
  ]);

  if (goalsRes.error) throw goalsRes.error;
  if (checkpointsRes.error) throw checkpointsRes.error;
  if (milestonesRes.error) throw milestonesRes.error;

  return {
    goals: (goalsRes.data ?? []) as UserGoal[],
    checkpoints: (checkpointsRes.data ?? []) as GoalCheckpoint[],
    milestones: (milestonesRes.data ?? []) as UserMilestone[],
  };
}

export function useGoals() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const key = goalsQueryKey(userId);

  const {
    data,
    isPending,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: () => fetchGoalsData(userId!),
    enabled: !!userId,
    staleTime: 1000 * 60 * 2,
  });

  const goals = data?.goals ?? [];
  const checkpoints = data?.checkpoints ?? [];
  const milestones = data?.milestones ?? [];

  const invalidateGoals = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: GOALS_QUERY_KEY });
  }, [queryClient]);

  const addGoalMutation = useMutation({
    mutationFn: async (goal: {
      type: UserGoal['type'];
      target_value: number;
      target_unit?: string;
      window_days?: number;
    }) => {
      const { data, error } = await supabase
        .from('user_goals')
        .insert({
          user_id: userId!,
          type: goal.type,
          target_value: goal.target_value,
          target_unit: goal.target_unit ?? 'percent',
          window_days: goal.window_days ?? 7,
        })
        .select()
        .single();
      if (error) throw error;
      return data as UserGoal;
    },
    onSuccess: (newGoal) => {
      queryClient.setQueryData(key, (old: { goals: UserGoal[] } | undefined) =>
        old ? { ...old, goals: [newGoal, ...old.goals] } : { goals: [newGoal], checkpoints: [], milestones: [] }
      );
    },
  });

  const addGoal = useCallback(
    async (goal: {
      type: UserGoal['type'];
      target_value: number;
      target_unit?: string;
      window_days?: number;
    }) => {
      if (!userId) return { error: 'Not authenticated' };
      try {
        const data = await addGoalMutation.mutateAsync(goal);
        return { data };
      } catch (err) {
        return { error: err };
      }
    },
    [userId, addGoalMutation]
  );

  const deactivateGoalMutation = useMutation({
    mutationFn: async (goalId: string) => {
      const { error } = await supabase
        .from('user_goals')
        .update({ is_active: false })
        .eq('id', goalId);
      if (error) throw error;
      return goalId;
    },
    onSuccess: (goalId) => {
      queryClient.setQueryData(key, (old: { goals: UserGoal[] } | undefined) =>
        old ? { ...old, goals: old.goals.filter((g) => g.id !== goalId) } : old
      );
    },
  });

  const deactivateGoal = useCallback(
    async (goalId: string) => {
      try {
        await deactivateGoalMutation.mutateAsync(goalId);
        return {};
      } catch (err) {
        return { error: err };
      }
    },
    [deactivateGoalMutation]
  );

  // Pre-index checkpoints by goal_id for O(1) lookup
  const checkpointsByGoal = useMemo(() => {
    const map = new Map<string, GoalCheckpoint[]>();
    for (const c of checkpoints) {
      const arr = map.get(c.goal_id);
      if (arr) arr.push(c);
      else map.set(c.goal_id, [c]);
    }
    return map;
  }, [checkpoints]);

  const getCheckpointsForGoal = useCallback(
    (goalId: string) => checkpointsByGoal.get(goalId) ?? [],
    [checkpointsByGoal]
  );

  const getStreakForGoal = useCallback(
    (goalId: string): number => {
      const cps = getCheckpointsForGoal(goalId)
        .filter((c) => c.achieved)
        .sort((a, b) => b.window_end.localeCompare(a.window_end));

      if (cps.length === 0) return 0;

      let streak = 0;
      let prevEnd: Date | null = null;
      for (const cp of cps) {
        const cpEnd = new Date(cp.window_end);
        if (prevEnd === null) {
          const daysSince = (Date.now() - cpEnd.getTime()) / (24 * 60 * 60 * 1000);
          if (daysSince > 14) break;
          streak = 1;
          prevEnd = cpEnd;
        } else {
          const daysDiff = (prevEnd.getTime() - cpEnd.getTime()) / (24 * 60 * 60 * 1000);
          if (daysDiff >= 5 && daysDiff <= 9) {
            streak++;
            prevEnd = cpEnd;
          } else {
            break;
          }
        }
      }
      return streak;
    },
    [getCheckpointsForGoal]
  );

  const getLatestCheckpoint = useCallback(
    (goalId: string): GoalCheckpoint | undefined =>
      getCheckpointsForGoal(goalId)[0],
    [getCheckpointsForGoal]
  );

  return {
    goals,
    checkpoints,
    milestones,
    loading: !!userId && isPending,
    refetch,
    addGoal,
    deactivateGoal,
    getCheckpointsForGoal,
    getLatestCheckpoint,
    getStreakForGoal,
  };
}
