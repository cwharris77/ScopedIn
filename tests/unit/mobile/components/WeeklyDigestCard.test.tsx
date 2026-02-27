/**
 * WeeklyDigestCard - P2 fix: should use useCompletedTasks() instead of useTasks() + inline filter.
 *
 * RED: before fix, component uses useTasks() → returns [] → shows empty state.
 * GREEN: after fix, component uses useCompletedTasks() → returns weekly task → shows task count.
 */

// Mock context modules before imports
jest.mock('@/contexts/TasksContext', () => ({
  useTasks: jest.fn(),
}));
jest.mock('@/contexts/taskSelectors', () => ({
  useCompletedTasks: jest.fn(),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

import { render, screen } from '@testing-library/react-native';
import { WeeklyDigestCard } from '@/components/WeeklyDigestCard';
import { useTasks } from '@/contexts/TasksContext';
import { useCompletedTasks } from '@/contexts/taskSelectors';
import { mockTask } from '../../../helpers/fixtures';

describe('WeeklyDigestCard', () => {
  // A task completed this week
  const thisWeekTask = mockTask({
    status: 'completed',
    completed_at: new Date().toISOString(),
    actual_seconds: 600,
    estimated_minutes: 10,
  });

  beforeEach(() => {
    // useTasks returns empty — simulates a wider context with no tasks
    (useTasks as jest.Mock).mockReturnValue({ tasks: [] });
    // useCompletedTasks returns the completed task
    (useCompletedTasks as jest.Mock).mockReturnValue([thisWeekTask]);
  });

  it('shows task count from completed tasks selector, not raw useTasks', () => {
    render(<WeeklyDigestCard />);

    // Should show "1" in the Tasks stat (from useCompletedTasks)
    // If it used useTasks() + inline filter, it would show the empty state instead
    expect(screen.getByText('1')).toBeOnTheScreen();
  });

  it('shows empty state when useCompletedTasks returns no weekly tasks', () => {
    (useCompletedTasks as jest.Mock).mockReturnValue([]);

    render(<WeeklyDigestCard />);

    expect(screen.getByText(/No tasks completed this week/)).toBeOnTheScreen();
  });
});
