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
jest.mock('@/lib/supabase-client', () => ({ supabase: {} }));

jest.mock('@shared/hooks/useTaskSessions', () => ({
  useTaskSessions: jest.fn(() => ({ sessions: [], loading: false, refetch: jest.fn(), error: null })),
}));

jest.mock('@shared/hooks/useSubtasks', () => ({
  useSubtasks: jest.fn(() => ({ subtasks: [], loading: false, addSubtask: jest.fn(), toggleSubtask: jest.fn(), deleteSubtask: jest.fn() })),
}));

jest.mock('@shared/hooks/useProfile', () => ({
  useProfile: () => ({ tier: 'pro', profile: null, loading: false }),
}));

const mockUseTasks = require('@/contexts/TasksContext').useTasks as jest.Mock;
const mockUseTaskSessions = require('@shared/hooks/useTaskSessions').useTaskSessions as jest.Mock;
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

  const mockEnsureTaskLoaded = jest.fn();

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
      ensureTaskLoaded: mockEnsureTaskLoaded,
      refetch: jest.fn(),
    });
    mockUseTaskSessions.mockReturnValue({ sessions: [], loading: false, refetch: jest.fn(), error: null });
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
      refetch: jest.fn(),
      });

      const { UNSAFE_getByType } = render(<ViewTaskScreen />);

      expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    });
  });

  describe('not-found state', () => {
    it('shows "Task not found" when no valid task id is provided', () => {
      // EnsureTaskLoaded guard only fires when id is a non-empty string.
      // With id=undefined the screen skips that branch and falls through to "Task not found".
      mockUseLocalSearchParams.mockReturnValue({ id: undefined });
      mockUseTasks.mockReturnValue({
        tasks: [mockTask({ id: 'other-task' })],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      refetch: jest.fn(),
      });

      render(<ViewTaskScreen />);

      expect(screen.getByText('Task not found')).toBeOnTheScreen();
    });
  });

  describe('running timer', () => {
    it('updates elapsed time when task is running', async () => {
      jest.useFakeTimers();
      try {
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
          refetch: jest.fn(),
        });

        render(<ViewTaskScreen />);

        // Initially ~5 seconds elapsed (secondsToDisplay formats as "5s")
        // Appears in both TimeEfficiencyBar and TaskTimerFloatingBar
        expect(screen.getAllByText('5s').length).toBeGreaterThan(0);

        await act(async () => {
          jest.advanceTimersByTime(2000);
        });

        // After 2 more seconds, ~7 seconds elapsed
        expect(screen.getAllByText('7s').length).toBeGreaterThan(0);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('handleStart', () => {
    it('calls startTask and captures posthog on success', async () => {
      mockStartTask.mockResolvedValue({ data: mockTask({ id: taskId }) });

      render(<ViewTaskScreen />);
      fireEvent.press(screen.getByLabelText('Start'));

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
      refetch: jest.fn(),
      });
      mockPauseTask.mockResolvedValue({ data: mockTask({ id: taskId }) });

      render(<ViewTaskScreen />);
      fireEvent.press(screen.getByLabelText('Pause'));

      await act(async () => {
        await Promise.resolve();
      });

      expect(mockPauseTask).toHaveBeenCalledWith(taskId);
      expect(mockPosthog.capture).toHaveBeenCalled();
    });
  });

  // handleCompletionSubmit is invoked from TaskCard (task list), not from the view screen.
  // The Finish button was intentionally removed from the view screen floating bar.

  describe('ensureTaskLoaded', () => {
    it('calls ensureTaskLoaded when mounting with task id', () => {
      mockUseTasks.mockReturnValue({
        tasks: [],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: mockEnsureTaskLoaded,
      refetch: jest.fn(),
      });

      render(<ViewTaskScreen />);

      expect(mockEnsureTaskLoaded).toHaveBeenCalledWith(taskId);
    });
  });

  describe('work log / sessions', () => {
    it('renders session entries when task has sessions', () => {
      // Session: 45 min duration (unique, not in estimate)
      const startedAt = new Date(Date.now() - 2 * 3600000).toISOString();
      const endedAt = new Date(Date.now() - 1.25 * 3600000).toISOString();
      mockUseTaskSessions.mockReturnValue({
        sessions: [
          {
            id: 'session-1',
            task_id: taskId,
            user_id: 'user-1',
            started_at: startedAt,
            ended_at: endedAt,
          },
        ],
        loading: false,
        refetch: jest.fn(),
        error: null,
      });

      render(<ViewTaskScreen />);

      expect(screen.getByText('WORK LOG')).toBeOnTheScreen();
      // formatSessionForDisplay produces "45m" for 45 min duration
      expect(screen.getByText('45m')).toBeOnTheScreen();
    });

    it('shows "In progress" for open session', () => {
      const startedAt = new Date(Date.now() - 60000).toISOString();
      mockUseTaskSessions.mockReturnValue({
        sessions: [
          {
            id: 'session-open',
            task_id: taskId,
            user_id: 'user-1',
            started_at: startedAt,
            ended_at: null,
          },
        ],
        loading: false,
        refetch: jest.fn(),
        error: null,
      });

      render(<ViewTaskScreen />);

      expect(screen.getByText('In progress')).toBeOnTheScreen();
    });

    it('does not render work log section when no sessions', () => {
      mockUseTaskSessions.mockReturnValue({
        sessions: [],
        loading: false,
        refetch: jest.fn(),
        error: null,
      });

      render(<ViewTaskScreen />);

      expect(screen.queryByText('WORK LOG')).not.toBeOnTheScreen();
    });

    it('renders multiple sessions', () => {
      const sessions = [
        {
          id: 'session-1',
          task_id: taskId,
          user_id: 'user-1',
          started_at: new Date(Date.now() - 7200000).toISOString(),
          ended_at: new Date(Date.now() - 5400000).toISOString(),
        },
        {
          id: 'session-2',
          task_id: taskId,
          user_id: 'user-1',
          started_at: new Date(Date.now() - 3600000).toISOString(),
          ended_at: new Date(Date.now() - 1800000).toISOString(),
        },
      ];

      mockUseTaskSessions.mockReturnValue({
        sessions,
        loading: false,
        refetch: jest.fn(),
        error: null,
      });

      render(<ViewTaskScreen />);

      expect(screen.getByText('WORK LOG')).toBeOnTheScreen();
    });
  });

  describe('edge cases', () => {
    it('handles task with no description', () => {
      mockUseTasks.mockReturnValue({
        tasks: [mockTask({ id: taskId, name: 'No Description Task', description: null })],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      refetch: jest.fn(),
      });

      render(<ViewTaskScreen />);

      expect(screen.getByText('No Description Task')).toBeOnTheScreen();
      // DESCRIPTION section is always shown; empty description renders placeholder
      expect(screen.getByText('DESCRIPTION')).toBeOnTheScreen();
      expect(screen.getByText('No description')).toBeOnTheScreen();
    });

    it('handles completed task with completion notes', () => {
      mockUseTasks.mockReturnValue({
        tasks: [
          mockTask({
            id: taskId,
            status: 'completed',
            completed_at: new Date().toISOString(),
            completion_notes: 'Task completed successfully',
          }),
        ],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      refetch: jest.fn(),
      });

      render(<ViewTaskScreen />);

      expect(screen.getByText('NOTES')).toBeOnTheScreen();
      expect(screen.getByText('Task completed successfully')).toBeOnTheScreen();
    });

    it('hides actions for completed task', () => {
      mockUseTasks.mockReturnValue({
        tasks: [
          mockTask({
            id: taskId,
            status: 'completed',
            completed_at: new Date().toISOString(),
          }),
        ],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      refetch: jest.fn(),
      });

      render(<ViewTaskScreen />);

      expect(screen.queryByText('Start')).not.toBeOnTheScreen();
      expect(screen.queryByText('Pause')).not.toBeOnTheScreen();
      expect(screen.queryByText('Finish')).not.toBeOnTheScreen();
    });

    it('handles task with estimated_minutes = 0', () => {
      mockUseTasks.mockReturnValue({
        tasks: [mockTask({ id: taskId, estimated_minutes: 0 })],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      refetch: jest.fn(),
      });

      render(<ViewTaskScreen />);

      // "No estimate" appears in both TimeEfficiencyBar and TaskTimerFloatingBar
      expect(screen.getAllByText('No estimate').length).toBeGreaterThan(0);
    });

    it('navigates to edit screen when edit button pressed', () => {
      const task = mockTask({ id: taskId, name: 'Editable Task', priority: 5 });
      mockUseTasks.mockReturnValue({
        tasks: [task],
        loading: false,
        startTask: mockStartTask,
        pauseTask: mockPauseTask,
        completeTask: mockCompleteTask,
        ensureTaskLoaded: jest.fn(),
      refetch: jest.fn(),
      });

      render(<ViewTaskScreen />);

      const editButton = screen.getByLabelText('Edit task');
      fireEvent.press(editButton);

      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/edit-task',
        params: { id: taskId, name: 'Editable Task', priority: 5 },
      });
    });

    it('navigates back when back button pressed', () => {
      render(<ViewTaskScreen />);

      const backButton = screen.getByLabelText('Go back');
      fireEvent.press(backButton);

      expect(mockBack).toHaveBeenCalled();
    });
  });
});