import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/contexts/TasksContext', () => ({
  useTasks: jest.fn(),
}));

import { useTasks } from '@/contexts/TasksContext';
import { OnboardingProvider, useOnboarding } from '@/contexts/OnboardingContext';
import type { Task } from '@shared/types';

const mockUseTasks = useTasks as jest.Mock;

function makeTask(id: string): Task {
  return { id, name: 'Task ' + id } as unknown as Task;
}

beforeEach(() => {
  jest.clearAllMocks();
  AsyncStorage.clear();
  mockUseTasks.mockReturnValue({ tasks: [] });
});

test('initial state: stepIndex 0, not complete', async () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  expect(result.current.stepIndex).toBe(0);
  expect(result.current.isComplete).toBe(false);
});

test('advance increments stepIndex and persists to AsyncStorage', async () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => { result.current.advance(); });
  expect(result.current.stepIndex).toBe(1);
  const stored = JSON.parse((await AsyncStorage.getItem('onboarding_v1'))!);
  expect(stored.stepIndex).toBe(1);
});

test('skip marks isComplete and persists', async () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => { result.current.skip(); });
  expect(result.current.isComplete).toBe(true);
  const stored = JSON.parse((await AsyncStorage.getItem('onboarding_v1'))!);
  expect(stored.completed).toBe(true);
});

test('reset clears completion and stepIndex', async () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => { result.current.skip(); });
  await act(async () => { result.current.reset(); });
  expect(result.current.isComplete).toBe(false);
  expect(result.current.stepIndex).toBe(0);
});

test('resumes from persisted stepIndex on mount', async () => {
  await AsyncStorage.setItem('onboarding_v1', JSON.stringify({ stepIndex: 3, completed: false }));
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  // Wait for the useEffect to load from AsyncStorage
  await act(async () => {});
  expect(result.current.stepIndex).toBe(3);
});

test('restores complete state on mount', async () => {
  await AsyncStorage.setItem('onboarding_v1', JSON.stringify({ stepIndex: 6, completed: true }));
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => {});
  expect(result.current.isComplete).toBe(true);
});

test('task-submit step auto-advances when task count increases', async () => {
  mockUseTasks.mockReturnValue({ tasks: [] });
  const { result, rerender } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  // Advance to step 5 (task-submit) — the step that auto-advances on task creation
  await act(async () => {
    for (let i = 0; i < 5; i++) result.current.advance();
  });
  expect(result.current.stepIndex).toBe(5);

  // Simulate task being created
  mockUseTasks.mockReturnValue({ tasks: [makeTask('t1')] });
  await act(async () => { rerender({}); });
  expect(result.current.stepIndex).toBe(6);
});

test('task-submit does NOT auto-advance on resume when tasks already exist', async () => {
  await AsyncStorage.setItem('onboarding_v1', JSON.stringify({ stepIndex: 5, completed: false }));
  mockUseTasks.mockReturnValue({ tasks: [makeTask('t1')] });
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => {});
  // Should still be at step 5 — tasks existed before we mounted, not a new creation
  expect(result.current.stepIndex).toBe(5);
});

test('advancing to completion step does NOT set isComplete (CompletionOverlay can render)', async () => {
  // Pre-seed at second-to-last step (analytics-tab, index 8)
  await AsyncStorage.setItem('onboarding_v1', JSON.stringify({ stepIndex: 8, completed: false }));
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  await act(async () => {});
  expect(result.current.stepIndex).toBe(8);
  expect(result.current.isComplete).toBe(false);

  // Advance to completion step (index 9)
  await act(async () => {
    result.current.advance();
  });
  expect(result.current.stepIndex).toBe(9);
  expect(result.current.isComplete).toBe(false);

  const stored = JSON.parse((await AsyncStorage.getItem('onboarding_v1'))!);
  expect(stored.completed).toBe(false);
});
