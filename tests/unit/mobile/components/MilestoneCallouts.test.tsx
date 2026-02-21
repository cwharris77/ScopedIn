import { render, screen } from '@testing-library/react-native';
import { MilestoneCallouts } from '@/components/MilestoneCallouts';
import { useGoals } from '@shared/hooks/useGoals';

const mockUseGoals = useGoals as jest.MockedFunction<typeof useGoals>;

describe('MilestoneCallouts', () => {
  beforeEach(() => {
    mockUseGoals.mockClear();
  });

  it('returns null when loading', () => {
    mockUseGoals.mockReturnValue({ milestones: [], loading: true } as any);
    const { toJSON } = render(<MilestoneCallouts />);
    expect(toJSON()).toBeNull();
  });

  it('returns null when no milestones', () => {
    mockUseGoals.mockReturnValue({ milestones: [], loading: false } as any);
    const { toJSON } = render(<MilestoneCallouts />);
    expect(toJSON()).toBeNull();
  });

  it('renders milestones with formatted text', () => {
    mockUseGoals.mockReturnValue({
      milestones: [
        {
          id: 'm1',
          milestone_type: 'first_85_accuracy',
          achieved_at: '2026-02-15T00:00:00Z',
        },
      ],
      loading: false,
    } as any);
    render(<MilestoneCallouts />);

    expect(screen.getByText('Milestones')).toBeOnTheScreen();
    expect(screen.getByText(/First time you hit 85% accuracy/)).toBeOnTheScreen();
  });

  it('formats unknown milestone type with underscores replaced', () => {
    mockUseGoals.mockReturnValue({
      milestones: [{ id: 'm1', milestone_type: 'custom_achievement', achieved_at: null }],
      loading: false,
    } as any);
    render(<MilestoneCallouts />);
    expect(screen.getByText(/custom achievement/)).toBeOnTheScreen();
  });

  it('shows at most 3 milestones', () => {
    mockUseGoals.mockReturnValue({
      milestones: [
        { id: 'm1', milestone_type: 'first_5_tasks_week', achieved_at: null },
        { id: 'm2', milestone_type: 'first_85_accuracy', achieved_at: null },
        { id: 'm3', milestone_type: 'first_10_tasks_week', achieved_at: null },
        { id: 'm4', milestone_type: 'first_90_accuracy', achieved_at: null },
      ],
      loading: false,
    } as any);
    render(<MilestoneCallouts />);

    expect(screen.getByText(/First time you completed 5 tasks in a week/)).toBeOnTheScreen();
    expect(screen.getByText(/First time you hit 85% accuracy/)).toBeOnTheScreen();
    expect(screen.getByText(/First time you completed 10 tasks in a week/)).toBeOnTheScreen();
    expect(screen.queryByText(/90% accuracy/)).not.toBeOnTheScreen();
  });
});
