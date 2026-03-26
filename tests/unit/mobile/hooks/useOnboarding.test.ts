import { renderHook, act } from '@testing-library/react-native';

// Mock MMKV storage
const mmkvStore: Record<string, string> = {};
jest.mock('@/lib/storage', () => ({
  mmkv: {
    getString: (key: string) => mmkvStore[key] ?? undefined,
    set: (key: string, value: string) => {
      mmkvStore[key] = value;
    },
    delete: (key: string) => {
      delete mmkvStore[key];
    },
  },
}));

jest.mock('@/lib/onboardingTargetRegistry', () => ({
  onboardingTargetRegistry: {
    setTaskAddedListener: jest.fn(),
  },
}));

import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import { OnboardingProvider, useOnboarding } from '@/contexts/OnboardingContext';

const mockRegistry = onboardingTargetRegistry as jest.Mocked<typeof onboardingTargetRegistry>;

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mmkvStore).forEach((k) => delete mmkvStore[k]);
});

test('initial state: stepIndex 0, not complete', () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  expect(result.current.stepIndex).toBe(0);
  expect(result.current.isComplete).toBe(false);
});

test('advance increments stepIndex and persists to MMKV', () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  act(() => {
    result.current.advance();
  });
  expect(result.current.stepIndex).toBe(1);
  const stored = JSON.parse(mmkvStore['onboarding_v1']);
  expect(stored.stepIndex).toBe(1);
});

test('skip marks isComplete and persists', () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  act(() => {
    result.current.skip();
  });
  expect(result.current.isComplete).toBe(true);
  const stored = JSON.parse(mmkvStore['onboarding_v1']);
  expect(stored.completed).toBe(true);
});

test('reset clears completion and stepIndex', () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  act(() => {
    result.current.skip();
  });
  act(() => {
    result.current.reset();
  });
  expect(result.current.isComplete).toBe(false);
  expect(result.current.stepIndex).toBe(0);
});

test('resumes from persisted stepIndex on mount', () => {
  mmkvStore['onboarding_v1'] = JSON.stringify({ stepIndex: 3, completed: false });
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  expect(result.current.stepIndex).toBe(3);
});

test('restores complete state on mount', () => {
  mmkvStore['onboarding_v1'] = JSON.stringify({ stepIndex: 6, completed: true });
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  expect(result.current.isComplete).toBe(true);
});

test('registers task-added listener on mount and clears on unmount', () => {
  const { unmount } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  expect(mockRegistry.setTaskAddedListener).toHaveBeenCalledWith(expect.any(Function));
  unmount();
  expect(mockRegistry.setTaskAddedListener).toHaveBeenLastCalledWith(null);
});

test('task-added listener advances step when on step 2', () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });

  act(() => {
    result.current.advance();
    result.current.advance();
  });
  expect(result.current.stepIndex).toBe(2);

  const listener = mockRegistry.setTaskAddedListener.mock.calls[0][0] as () => void;
  act(() => {
    listener();
  });
  expect(result.current.stepIndex).toBe(3);
});

test('task-added listener does NOT advance when not on step 2', () => {
  const { result } = renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });
  // stepIndex is 0

  const listener = mockRegistry.setTaskAddedListener.mock.calls[0][0] as () => void;
  act(() => {
    listener();
  });
  expect(result.current.stepIndex).toBe(0);
});
