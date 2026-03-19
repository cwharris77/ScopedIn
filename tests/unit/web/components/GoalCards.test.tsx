import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GoalCards } from '@/components/GoalCards';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import type { UserGoal, GoalCheckpoint } from '@shared/hooks/useGoals';

const mockGoal: UserGoal = {
  id: 'goal-1',
  type: 'accuracy',
  target_value: 85,
  target_unit: 'percent',
  window_days: 7,
  project_id: null,
  tag_id: null,
  is_active: true,
  created_at: '2026-02-19T00:00:00Z',
};

const mockCheckpoint: GoalCheckpoint = {
  id: 'cp-1',
  goal_id: 'goal-1',
  window_start: '2026-02-10T00:00:00Z',
  window_end: '2026-02-16T23:59:59Z',
  achieved: true,
  actual_value: 87,
  task_count: 5,
  created_at: '2026-02-17T00:00:00Z',
};

const mockUseGoals = vi.hoisted(() => vi.fn());
const mockUseProfile = vi.hoisted(() => vi.fn());
const mockUseProjects = vi.hoisted(() => vi.fn());
const mockUseTags = vi.hoisted(() => vi.fn());
vi.mock('@shared/hooks/useGoals', () => ({
  useGoals: mockUseGoals,
}));
vi.mock('@shared/hooks/useProfile', () => ({
  useProfile: mockUseProfile,
}));
vi.mock('@shared/hooks/useProjects', () => ({
  useProjects: mockUseProjects,
}));
vi.mock('@shared/hooks/useTags', () => ({
  useTags: mockUseTags,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn() },
}));

describe('GoalCards', () => {
  const mockGetLatestCheckpoint = vi.fn();
  const mockGetStreakForGoal = vi.fn();
  const mockDeactivateGoal = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseProfile.mockReturnValue({ tier: 'pro', profile: null, loading: false });
    mockUseProjects.mockReturnValue({ projects: [], loading: false, error: null });
    mockUseTags.mockReturnValue({ tags: [], loading: false, error: null });
    mockGetLatestCheckpoint.mockReturnValue(mockCheckpoint);
    mockGetStreakForGoal.mockReturnValue(0);
    mockUseGoals.mockReturnValue({
      goals: [mockGoal],
      loading: false,
      getLatestCheckpoint: mockGetLatestCheckpoint,
      getStreakForGoal: mockGetStreakForGoal,
      deactivateGoal: mockDeactivateGoal,
      checkpoints: [],
      milestones: [],
      refetch: vi.fn(),
      addGoal: vi.fn(),
      getCheckpointsForGoal: vi.fn(),
    });
  });

  it('shows loading state', () => {
    mockUseGoals.mockReturnValue({
      goals: [],
      loading: true,
      getLatestCheckpoint: vi.fn(),
      getStreakForGoal: vi.fn(),
      deactivateGoal: vi.fn(),
      checkpoints: [],
      milestones: [],
      refetch: vi.fn(),
      addGoal: vi.fn(),
      getCheckpointsForGoal: vi.fn(),
    });

    render(<GoalCards />);
    expect(screen.getByText('Loading goals…')).toBeInTheDocument();
  });

  it('shows hint when no goals', () => {
    mockUseGoals.mockReturnValue({
      goals: [],
      loading: false,
      getLatestCheckpoint: vi.fn(),
      getStreakForGoal: vi.fn(),
      deactivateGoal: vi.fn(),
      checkpoints: [],
      milestones: [],
      refetch: vi.fn(),
      addGoal: vi.fn(),
      getCheckpointsForGoal: vi.fn(),
    });

    render(<GoalCards />);
    expect(screen.getByText('Your goals')).toBeInTheDocument();
    expect(screen.getByText(/Add a goal below/)).toBeInTheDocument();
  });

  it('renders goals with checkpoint status', () => {
    render(<GoalCards />);

    expect(screen.getByText('85% accuracy')).toBeInTheDocument();
    expect(screen.getByText(/Last wk: 87% · Met/)).toBeInTheDocument();
  });

  it('calls deactivateGoal when Remove is clicked', async () => {
    const user = userEvent.setup();
    render(<GoalCards />);

    await user.click(screen.getByText('Remove'));

    expect(mockDeactivateGoal).toHaveBeenCalledWith('goal-1');
  });

  it('shows streak when present', () => {
    mockGetStreakForGoal.mockReturnValue(3);
    render(<GoalCards />);

    expect(screen.getByText(/3wk streak/)).toBeInTheDocument();
  });
});
