import {
  useGoals,
  type UserGoal,
  type GoalCheckpoint,
  type UserMilestone,
} from '@shared/hooks/useGoals';
import { mockPostgrestChain } from '../../../helpers/mocks';
import { renderHook, act, waitFor } from '@testing-library/react';
import { createQueryWrapper } from '../../../helpers/queryWrapper';
import { describe, expect, it, vi, beforeEach } from 'vitest';

const mockGoals: UserGoal[] = [
  {
    id: 'goal-1',
    type: 'accuracy',
    target_value: 85,
    target_unit: 'percent',
    window_days: 7,
    project_id: null,
    tag_id: null,
    is_active: true,
    created_at: '2026-02-19T00:00:00Z',
  },
];

// Use a recent window_end (within 14 days) so getStreakForGoal returns 1
const recentWindowEnd = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
const mockCheckpoints: GoalCheckpoint[] = [
  {
    id: 'cp-1',
    goal_id: 'goal-1',
    window_start: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    window_end: recentWindowEnd,
    achieved: true,
    actual_value: 87,
    task_count: 5,
    created_at: recentWindowEnd,
  },
];

const mockMilestones: UserMilestone[] = [
  {
    id: 'ms-1',
    milestone_type: 'first_85_accuracy',
    achieved_at: '2026-02-17T00:00:00Z',
    metadata: { accuracy: 87 },
  },
];

const mockFrom = vi.hoisted(() => vi.fn());
const mockUseAuth = vi.hoisted(() => vi.fn());

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: mockUseAuth,
}));

vi.mock('@/lib/supabase', () => ({
  supabase: { from: mockFrom },
}));

describe('useGoals', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      session: { user: { id: 'user-123' } },
    });
    vi.clearAllMocks();
    mockFrom.mockImplementation((table: string) => {
      const results: Record<string, { data: unknown; error: unknown }> = {
        user_goals: { data: mockGoals, error: null },
        goal_checkpoints: { data: mockCheckpoints, error: null },
        user_milestones: { data: mockMilestones, error: null },
      };
      return mockPostgrestChain(results[table] ?? { data: [], error: null });
    });
  });

  it('returns loading then goals, checkpoints, milestones when session exists', async () => {
    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.goals).toEqual(mockGoals);
    expect(result.current.checkpoints).toEqual(mockCheckpoints);
    expect(result.current.milestones).toEqual(mockMilestones);
  });

  it('does not fetch when session is null', async () => {
    mockUseAuth.mockReturnValue({ session: null });

    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.goals).toEqual([]);
    expect(result.current.checkpoints).toEqual([]);
    expect(result.current.milestones).toEqual([]);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns empty arrays on fetch error', async () => {
    mockFrom.mockImplementation(() =>
      mockPostgrestChain({ data: null, error: new Error('DB error') })
    );

    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.goals).toEqual([]);
    expect(result.current.checkpoints).toEqual([]);
    expect(result.current.milestones).toEqual([]);
    consoleSpy.mockRestore();
  });

  it('getCheckpointsForGoal filters checkpoints by goal_id', async () => {
    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    const cps = result.current.getCheckpointsForGoal('goal-1');
    expect(cps).toHaveLength(1);
    expect(cps[0]?.goal_id).toBe('goal-1');

    const empty = result.current.getCheckpointsForGoal('nonexistent');
    expect(empty).toHaveLength(0);
  });

  it('getLatestCheckpoint returns first checkpoint for goal', async () => {
    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    const latest = result.current.getLatestCheckpoint('goal-1');
    expect(latest?.id).toBe('cp-1');
    expect(latest?.achieved).toBe(true);

    const none = result.current.getLatestCheckpoint('nonexistent');
    expect(none).toBeUndefined();
  });

  it('addGoal inserts and prepends to goals on success', async () => {
    const newGoal: UserGoal = {
      id: 'goal-new',
      type: 'cadence',
      target_value: 5,
      target_unit: 'tasks_per_week',
      window_days: 7,
      project_id: null,
      tag_id: null,
      is_active: true,
      created_at: '2026-02-19T12:00:00Z',
    };

    let callCount = 0;
    mockFrom.mockImplementation((table: string) => {
      callCount++;
      if (table === 'user_goals' && callCount > 3) {
        return mockPostgrestChain({ data: newGoal, error: null });
      }
      const results: Record<string, { data: unknown; error: unknown }> = {
        user_goals: { data: mockGoals, error: null },
        goal_checkpoints: { data: mockCheckpoints, error: null },
        user_milestones: { data: mockMilestones, error: null },
      };
      return mockPostgrestChain(results[table] ?? { data: [], error: null });
    });

    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let addResult: { data?: UserGoal; error?: unknown } = {};
    await act(async () => {
      addResult = await result.current.addGoal({
        type: 'cadence',
        target_value: 5,
        target_unit: 'tasks_per_week',
      });
    });

    expect(addResult.error).toBeUndefined();
    expect(addResult.data).toEqual(newGoal);
    await waitFor(() => {
      expect(result.current.goals[0]).toEqual(newGoal);
    });
  });

  it('addGoal returns error when not authenticated', async () => {
    mockUseAuth.mockReturnValue({ session: null });

    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let addResult: { data?: UserGoal; error?: unknown } = {};
    await act(async () => {
      addResult = await result.current.addGoal({
        type: 'accuracy',
        target_value: 85,
      });
    });

    expect(addResult.error).toBe('Not authenticated');
  });

  it('deactivateGoal removes goal from state on success', async () => {
    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.goals).toHaveLength(1);

    await act(async () => {
      await result.current.deactivateGoal('goal-1');
    });

    await waitFor(() => {
      expect(result.current.goals).toHaveLength(0);
    });
  });

  it('getStreakForGoal returns 0 when no achieved checkpoints', async () => {
    mockFrom.mockImplementation((table: string) => {
      const results: Record<string, { data: unknown; error: unknown }> = {
        user_goals: { data: mockGoals, error: null },
        goal_checkpoints: { data: [], error: null },
        user_milestones: { data: mockMilestones, error: null },
      };
      return mockPostgrestChain(results[table] ?? { data: [], error: null });
    });

    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.getStreakForGoal('goal-1')).toBe(0);
  });

  it('getStreakForGoal returns 1 when one recent checkpoint achieved', async () => {
    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.getStreakForGoal('goal-1')).toBe(1);
  });

  it('getStreakForGoal returns 0 when most recent checkpoint is older than 14 days', async () => {
    const twentyDaysAgo = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString();
    const oldCheckpoints: GoalCheckpoint[] = [
      {
        id: 'cp-old',
        goal_id: 'goal-1',
        window_start: new Date(Date.now() - 27 * 24 * 60 * 60 * 1000).toISOString(),
        window_end: twentyDaysAgo,
        achieved: true,
        actual_value: 85,
        task_count: 5,
        created_at: twentyDaysAgo,
      },
    ];
    mockFrom.mockImplementation((table: string) => {
      const results: Record<string, { data: unknown; error: unknown }> = {
        user_goals: { data: mockGoals, error: null },
        goal_checkpoints: { data: oldCheckpoints, error: null },
        user_milestones: { data: mockMilestones, error: null },
      };
      return mockPostgrestChain(results[table] ?? { data: [], error: null });
    });

    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.getStreakForGoal('goal-1')).toBe(0);
  });

  it('getStreakForGoal increments streak for consecutive checkpoints 5-9 days apart', async () => {
    const now = Date.now();
    const ms = 24 * 60 * 60 * 1000;
    const cps: GoalCheckpoint[] = [
      { id: 'cp1', goal_id: 'g1', window_start: '', window_end: new Date(now - 2 * ms).toISOString(), achieved: true, actual_value: 90, task_count: 5, created_at: '' },
      { id: 'cp2', goal_id: 'g1', window_start: '', window_end: new Date(now - 9 * ms).toISOString(), achieved: true, actual_value: 88, task_count: 4, created_at: '' },
      { id: 'cp3', goal_id: 'g1', window_start: '', window_end: new Date(now - 18 * ms).toISOString(), achieved: true, actual_value: 86, task_count: 6, created_at: '' },
    ];
    mockFrom.mockImplementation((table: string) => {
      const results: Record<string, { data: unknown; error: unknown }> = {
        user_goals: { data: [{ ...mockGoals[0], id: 'g1' }], error: null },
        goal_checkpoints: { data: cps, error: null },
        user_milestones: { data: mockMilestones, error: null },
      };
      return mockPostgrestChain(results[table] ?? { data: [], error: null });
    });

    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.getStreakForGoal('g1')).toBe(3);
  });

  it('getStreakForGoal breaks when checkpoint gap is outside 5-9 days', async () => {
    const now = Date.now();
    const ms = 24 * 60 * 60 * 1000;
    const cps: GoalCheckpoint[] = [
      { id: 'cp1', goal_id: 'g1', window_start: '', window_end: new Date(now - 2 * ms).toISOString(), achieved: true, actual_value: 90, task_count: 5, created_at: '' },
      { id: 'cp2', goal_id: 'g1', window_start: '', window_end: new Date(now - 9 * ms).toISOString(), achieved: true, actual_value: 88, task_count: 4, created_at: '' },
      { id: 'cp3', goal_id: 'g1', window_start: '', window_end: new Date(now - 11 * ms).toISOString(), achieved: true, actual_value: 86, task_count: 6, created_at: '' },
    ];
    mockFrom.mockImplementation((table: string) => {
      const results: Record<string, { data: unknown; error: unknown }> = {
        user_goals: { data: [{ ...mockGoals[0], id: 'g1' }], error: null },
        goal_checkpoints: { data: cps, error: null },
        user_milestones: { data: mockMilestones, error: null },
      };
      return mockPostgrestChain(results[table] ?? { data: [], error: null });
    });

    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.getStreakForGoal('g1')).toBe(2);
  });

  it('refetch can be called to reload goals', async () => {
    const { result } = renderHook(() => useGoals(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.goals).toEqual(mockGoals);

    mockFrom.mockImplementation((table: string) => {
      const results: Record<string, { data: unknown; error: unknown }> = {
        user_goals: { data: [], error: null },
        goal_checkpoints: { data: [], error: null },
        user_milestones: { data: [], error: null },
      };
      return mockPostgrestChain(results[table] ?? { data: [], error: null });
    });

    await act(async () => {
      await result.current.refetch();
    });

    await waitFor(() => {
      expect(result.current.goals).toEqual([]);
    });
  });
});
