import { render, screen } from '@testing-library/react-native';
import { fireEvent } from '@testing-library/react-native';
import { GoalCards } from '@/components/GoalCards';
import { useGoals } from '@shared/hooks/useGoals';
import { useProfile } from '@shared/hooks/useProfile';

const mockUseGoals = useGoals as jest.MockedFunction<typeof useGoals>;
const mockUseProfile = useProfile as jest.MockedFunction<typeof useProfile>;

jest.mock('@shared/hooks/useProfile', () => ({
  useProfile: jest.fn(),
}));

const mockGoal = {
  id: 'goal-1',
  type: 'accuracy' as const,
  target_value: 85,
  target_unit: 'percent',
  window_days: 7,
  project_id: null,
  tag_id: null,
  is_active: true,
  created_at: '2026-02-19T00:00:00Z',
};

const mockCheckpoint = {
  id: 'cp-1',
  goal_id: 'goal-1',
  window_start: '2026-02-10T00:00:00Z',
  window_end: '2026-02-16T23:59:59Z',
  achieved: true,
  actual_value: 87,
  task_count: 5,
  created_at: '2026-02-17T00:00:00Z',
};

describe('GoalCards', () => {
  const mockGetLatestCheckpoint = jest.fn();
  const mockGetStreakForGoal = jest.fn();
  const mockDeactivateGoal = jest.fn();

  beforeEach(() => {
    mockUseGoals.mockClear();
    mockUseProfile.mockReturnValue({ tier: 'free', profile: null, loading: false });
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
      refetch: jest.fn(),
      addGoal: jest.fn(),
      getCheckpointsForGoal: jest.fn(),
    });
  });

  it('shows loading state', () => {
    mockUseGoals.mockReturnValue({
      goals: [],
      loading: true,
      getLatestCheckpoint: jest.fn(),
      getStreakForGoal: jest.fn(),
      deactivateGoal: jest.fn(),
      checkpoints: [],
      milestones: [],
      refetch: jest.fn(),
      addGoal: jest.fn(),
      getCheckpointsForGoal: jest.fn(),
    });

    render(<GoalCards />);
    expect(screen.getByText('Loading goals…')).toBeOnTheScreen();
  });

  it('shows hint when no goals', () => {
    mockUseGoals.mockReturnValue({
      goals: [],
      loading: false,
      getLatestCheckpoint: jest.fn(),
      getStreakForGoal: jest.fn(),
      deactivateGoal: jest.fn(),
      checkpoints: [],
      milestones: [],
      refetch: jest.fn(),
      addGoal: jest.fn(),
      getCheckpointsForGoal: jest.fn(),
    });

    render(<GoalCards />);
    expect(screen.getByText('Your goals')).toBeOnTheScreen();
    expect(screen.getByText(/Add a goal below/)).toBeOnTheScreen();
  });

  it('renders goals with checkpoint status', () => {
    render(<GoalCards />);

    expect(screen.getByText('85% accuracy')).toBeOnTheScreen();
    expect(screen.getByText(/Last wk: 87% · Met/)).toBeOnTheScreen();
  });

  it('calls deactivateGoal when Remove is pressed', () => {
    render(<GoalCards />);

    fireEvent.press(screen.getByText('Remove'));

    expect(mockDeactivateGoal).toHaveBeenCalledWith('goal-1');
  });

  it('shows streak when present', () => {
    mockGetStreakForGoal.mockReturnValue(3);
    render(<GoalCards />);

    expect(screen.getByText(/3wk streak/)).toBeOnTheScreen();
  });

  it('shows custom goal type label', () => {
    mockUseGoals.mockReturnValue({
      goals: [
        {
          ...mockGoal,
          id: 'goal-custom',
          type: 'custom',
          target_value: 10,
          target_unit: 'items',
          window_days: 7,
        },
      ],
      loading: false,
      getLatestCheckpoint: mockGetLatestCheckpoint,
      getStreakForGoal: mockGetStreakForGoal,
      deactivateGoal: mockDeactivateGoal,
      checkpoints: [],
      milestones: [],
      refetch: jest.fn(),
      addGoal: jest.fn(),
      getCheckpointsForGoal: jest.fn(),
    });
    render(<GoalCards />);

    expect(screen.getByText('10 items')).toBeOnTheScreen();
  });

  it('shows cadence goal type label', () => {
    mockUseGoals.mockReturnValue({
      goals: [
        { ...mockGoal, id: 'g2', type: 'cadence', target_value: 5, target_unit: 'tasks', window_days: 7 },
      ],
      loading: false,
      getLatestCheckpoint: mockGetLatestCheckpoint,
      getStreakForGoal: mockGetStreakForGoal,
      deactivateGoal: mockDeactivateGoal,
      checkpoints: [],
      milestones: [],
      refetch: jest.fn(),
      addGoal: jest.fn(),
      getCheckpointsForGoal: jest.fn(),
    });
    render(<GoalCards />);

    expect(screen.getByText('5 tasks/week')).toBeOnTheScreen();
  });

  it('shows No data yet when no checkpoint', () => {
    mockGetLatestCheckpoint.mockReturnValue(undefined);
    render(<GoalCards />);

    expect(screen.getByText(/No data yet/)).toBeOnTheScreen();
  });

  it('shows Missed when checkpoint not achieved', () => {
    mockGetLatestCheckpoint.mockReturnValue({
      ...mockCheckpoint,
      achieved: false,
      actual_value: 70,
    });
    render(<GoalCards />);

    expect(screen.getByText(/Last wk: 70% · Missed/)).toBeOnTheScreen();
  });
});
