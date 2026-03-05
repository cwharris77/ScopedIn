/**
 * ViewTaskScreen unit tests.
 * Covers loading state, not-found state, running timer, and async action handlers.
 */

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { mockTask } from '../../../helpers/fixtures';

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
  useLocalSearchParams: jest.fn(),
}));

jest.mock('@/contexts/TasksContext', () => ({
  useTasks: jest.fn(),
}));

jest.mock('@/contexts/TaskTagsContext', () => ({
  useTaskTags: () => ({ getTagsForTask: () => [] }),
}));

jest.mock('@/contexts/ProjectsContext', () => ({
  useProjects: () => ({ projects: [] }),
}));

jest.mock('@/lib/posthog', () => ({
  posthog: { capture: jest.fn() },
}));

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

jest.mock('@shared/hooks/useTaskSessions', () => ({
  useTaskSessions: () => ({ sessions: [] }),
}));

const mockUseTasks = require('@/contexts/TasksContext').useTasks as jest.Mock;
const mockUseRouter = useRouter as jest.Mock;
const mockUseLocalSearchParams = useLocalSearchParams as jest.Mock;
const mockPosthog = require('@/lib/posthog').posthog;

import ViewTaskScreen from '@/app/(screens)/view-task';

describe('ViewTaskScreen', () => {
  const taskId = 'task-123';
  const mockBack = jest.fn();
  const mockPush = jest.fn();
  const mockStartTask = jest.fn();
  const mockPauseTask = jest.fn();
  const mockCompleteTask = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(jest.fn());
    mockUseRouter.mockReturnValue({ back: mockBack, push: mockPush });
    mockUseLocalSearchParams.mockReturnValue({ id: taskId });
    mockUseTasks.mockReturnValue({
      tasks: [mockTask({ id: taskId, name: 'Test Task', status: 'pending' })],
      loading: false,
      startTask: mockStartTask,
      pauseTask: mockPauseTask,
      completeTask: mockCompleteTask,
      ensureTaskLoaded: jest.fn(),
    });
  });

  describe('loading state', () => {
    it('shows ActivityIndicator when tasks are loading', () => {
      mockUseTasks.mockReturnValue({
        tasks: [],
        loading: true,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      });

      const { UNSAFE_getByType } = render(<ViewTaskScreen />);

      expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    });
  });

  describe('not-found state', () => {
    it('shows "Task not found" when task id does not match any task', () => {
      mockUseTasks.mockReturnValue({
        tasks: [mockTask({ id: 'other-task' })],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      });

      render(<ViewTaskScreen />);

      expect(screen.getByText('Task not found')).toBeOnTheScreen();
    });
  });

  describe('running timer', () => {
    it('updates elapsed time when task is running', async () => {
      jest.useFakeTimers();
      const startedAt = new Date(Date.now() - 5000).toISOString(); // 5 seconds ago
      mockUseTasks.mockReturnValue({
        tasks: [
          mockTask({
            id: taskId,
            name: 'Running Task',
            status: 'running',
            started_at: startedAt,
            actual_seconds: 0,
          }),
        ],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      });

      render(<ViewTaskScreen />);

      // Initially ~5 seconds elapsed (secondsToDisplay formats as "5s")
      expect(screen.getByText('5s')).toBeOnTheScreen();

      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      // After 2 more seconds, ~7 seconds elapsed
      expect(screen.getByText('7s')).toBeOnTheScreen();
      jest.useRealTimers();
    });
  });

  describe('handleStart', () => {
    it('calls startTask and captures posthog on success', async () => {
      mockStartTask.mockResolvedValue({ data: mockTask({ id: taskId }) });

      render(<ViewTaskScreen />);
      fireEvent.press(screen.getByText('Start'));

      await act(async () => {
        await Promise.resolve();
      });

      expect(mockStartTask).toHaveBeenCalledWith(taskId);
      expect(mockPosthog.capture).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ priority: expect.anything() })
      );
    });
  });

  describe('handlePause', () => {
    it('calls pauseTask and captures posthog on success', async () => {
      mockUseTasks.mockReturnValue({
        tasks: [
          mockTask({
            id: taskId,
            name: 'Running Task',
            status: 'running',
            started_at: new Date().toISOString(),
          }),
        ],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      });
      mockPauseTask.mockResolvedValue({ data: mockTask({ id: taskId }) });

      render(<ViewTaskScreen />);
      fireEvent.press(screen.getByText('Pause'));

      await act(async () => {
        await Promise.resolve();
      });

      expect(mockPauseTask).toHaveBeenCalledWith(taskId);
      expect(mockPosthog.capture).toHaveBeenCalled();
    });
  });

  describe('handleCompletionSubmit', () => {
    it('closes sheet and navigates back on successful completeTask', async () => {
      mockCompleteTask.mockResolvedValue({
        data: mockTask({ id: taskId, status: 'completed' }),
        error: null,
      });

      render(<ViewTaskScreen />);
      fireEvent.press(screen.getByText('Finish'));

      // Sheet opens with Done and Skip buttons
      fireEvent.press(screen.getByText('Skip'));

      await act(async () => {
        await Promise.resolve();
      });

      expect(mockCompleteTask).toHaveBeenCalledWith(taskId, {
        completion_notes: undefined,
      });
      expect(mockPosthog.capture).toHaveBeenCalled();
      expect(mockBack).toHaveBeenCalled();
    });

    it('shows Alert and keeps sheet open on completeTask error', async () => {
      mockCompleteTask.mockResolvedValue({
        data: null,
        error: new Error('Network error'),
      });

      render(<ViewTaskScreen />);
      fireEvent.press(screen.getByText('Finish'));

      fireEvent.press(screen.getByText('Skip'));

      await act(async () => {
        await Promise.resolve();
      });

      expect(Alert.alert).toHaveBeenCalledWith(
        'Error',
        'Failed to complete task. Please try again.'
      );
      expect(mockBack).not.toHaveBeenCalled();
    });
  });
});
