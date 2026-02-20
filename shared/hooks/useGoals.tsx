import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useCallback, useEffect, useState } from 'react';

// New tables (user_goals, goal_checkpoints, user_milestones) - types not yet in generated schema
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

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

export function useGoals() {
  const { session } = useAuth();
  const [goals, setGoals] = useState<UserGoal[]>([]);
  const [checkpoints, setCheckpoints] = useState<GoalCheckpoint[]>([]);
  const [milestones, setMilestones] = useState<UserMilestone[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGoals = useCallback(async () => {
    if (!session?.user.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [goalsRes, checkpointsRes, milestonesRes] = await Promise.all([
        db.from('user_goals')
          .select('*')
          .eq('user_id', session.user.id)
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
        db.from('goal_checkpoints')
          .select('*')
          .eq('user_id', session.user.id)
          .order('window_end', { ascending: false })
          .limit(20),
        db.from('user_milestones')
          .select('*')
          .eq('user_id', session.user.id)
          .order('achieved_at', { ascending: false })
          .limit(10),
      ]);

      if (goalsRes.error) throw goalsRes.error;
      setGoals((goalsRes.data ?? []) as UserGoal[]);

      if (checkpointsRes.error) throw checkpointsRes.error;
      setCheckpoints((checkpointsRes.data ?? []) as GoalCheckpoint[]);

      if (milestonesRes.error) throw milestonesRes.error;
      setMilestones((milestonesRes.data ?? []) as UserMilestone[]);
    } catch (err) {
      console.warn('[useGoals] Failed to fetch:', err);
      setGoals([]);
      setCheckpoints([]);
      setMilestones([]);
    } finally {
      setLoading(false);
    }
  }, [session?.user.id]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const addGoal = useCallback(
    async (goal: {
      type: UserGoal['type'];
      target_value: number;
      target_unit?: string;
      window_days?: number;
    }) => {
      if (!session?.user.id) return { error: 'Not authenticated' };

      const { data, error } = await db
        .from('user_goals')
        .insert({
          user_id: session.user.id,
          type: goal.type,
          target_value: goal.target_value,
          target_unit: goal.target_unit ?? 'percent',
          window_days: goal.window_days ?? 7,
        })
        .select()
        .single();

      if (error) return { error };
      setGoals((prev) => [data as UserGoal, ...prev]);
      return { data: data as UserGoal };
    },
    [session?.user.id]
  );

  const deactivateGoal = useCallback(async (goalId: string) => {
    const { error } = await db
      .from('user_goals')
      .update({ is_active: false })
      .eq('id', goalId);

    if (error) return { error };
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
    return {};
  }, []);

  const getCheckpointsForGoal = useCallback(
    (goalId: string) => checkpoints.filter((c) => c.goal_id === goalId),
    [checkpoints]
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
    loading,
    refetch: fetchGoals,
    addGoal,
    deactivateGoal,
    getCheckpointsForGoal,
    getLatestCheckpoint,
    getStreakForGoal,
  };
}
