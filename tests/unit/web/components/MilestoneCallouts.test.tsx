import { render, screen } from '@testing-library/react';
import { MilestoneCallouts } from '@/components/MilestoneCallouts';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import type { UserMilestone } from '@shared/hooks/useGoals';

const mockMilestones: UserMilestone[] = [
  {
    id: 'ms-1',
    milestone_type: 'first_85_accuracy',
    achieved_at: '2026-02-17T00:00:00Z',
    metadata: { accuracy: 87 },
  },
  {
    id: 'ms-2',
    milestone_type: 'first_5_tasks_week',
    achieved_at: '2026-02-10T00:00:00Z',
    metadata: { task_count: 5 },
  },
];

const mockUseGoals = vi.hoisted(() => vi.fn());
vi.mock('@shared/hooks/useGoals', () => ({
  useGoals: mockUseGoals,
}));

describe('MilestoneCallouts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseGoals.mockReturnValue({
      milestones: mockMilestones,
      loading: false,
      goals: [],
      checkpoints: [],
      refetch: vi.fn(),
      addGoal: vi.fn(),
      deactivateGoal: vi.fn(),
      getCheckpointsForGoal: vi.fn(),
      getLatestCheckpoint: vi.fn(),
      getStreakForGoal: vi.fn(),
    });
  });

  it('returns null when loading', () => {
    mockUseGoals.mockReturnValue({
      milestones: [],
      loading: true,
      goals: [],
      checkpoints: [],
      refetch: vi.fn(),
      addGoal: vi.fn(),
      deactivateGoal: vi.fn(),
      getCheckpointsForGoal: vi.fn(),
      getLatestCheckpoint: vi.fn(),
      getStreakForGoal: vi.fn(),
    });

    const { container } = render(<MilestoneCallouts />);
    expect(container.firstChild).toBeNull();
  });

  it('returns null when no milestones', () => {
    mockUseGoals.mockReturnValue({
      milestones: [],
      loading: false,
      goals: [],
      checkpoints: [],
      refetch: vi.fn(),
      addGoal: vi.fn(),
      deactivateGoal: vi.fn(),
      getCheckpointsForGoal: vi.fn(),
      getLatestCheckpoint: vi.fn(),
      getStreakForGoal: vi.fn(),
    });

    const { container } = render(<MilestoneCallouts />);
    expect(container.firstChild).toBeNull();
  });

  it('renders milestones with formatted text', () => {
    render(<MilestoneCallouts />);

    expect(screen.getByText('Milestones')).toBeInTheDocument();
    expect(screen.getByText('First time you hit 85% accuracy!')).toBeInTheDocument();
    expect(screen.getByText('First time you completed 5 tasks in a week!')).toBeInTheDocument();
  });

  it('shows at most 3 milestones', () => {
    const many = [
      ...mockMilestones,
      {
        id: 'ms-3',
        milestone_type: 'first_90_accuracy',
        achieved_at: '2026-02-19T00:00:00Z',
        metadata: null,
      },
      {
        id: 'ms-4',
        milestone_type: 'first_10_tasks_week',
        achieved_at: '2026-02-19T00:00:00Z',
        metadata: null,
      },
    ];
    mockUseGoals.mockReturnValue({
      milestones: many,
      loading: false,
      goals: [],
      checkpoints: [],
      refetch: vi.fn(),
      addGoal: vi.fn(),
      deactivateGoal: vi.fn(),
      getCheckpointsForGoal: vi.fn(),
      getLatestCheckpoint: vi.fn(),
      getStreakForGoal: vi.fn(),
    });

    render(<MilestoneCallouts />);

    expect(screen.getByText('First time you hit 85% accuracy!')).toBeInTheDocument();
    expect(screen.getByText('First time you completed 5 tasks in a week!')).toBeInTheDocument();
    expect(screen.getByText('First time you hit 90% accuracy!')).toBeInTheDocument();
    expect(screen.queryByText('First time you completed 10 tasks in a week!')).not.toBeInTheDocument();
  });
});
