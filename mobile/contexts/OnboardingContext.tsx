import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTasks } from '@/contexts/TasksContext';
import { ONBOARDING_STEP_COUNT, ONBOARDING_STEPS } from '@/constants/onboardingSteps';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'onboarding_v1';
const SKIP_ONBOARDING = __DEV__ && process.env.EXPO_PUBLIC_SKIP_ONBOARDING === 'true';
const RESET_ONBOARDING = __DEV__ && process.env.EXPO_PUBLIC_RESET_ONBOARDING === 'true';

type OnboardingContextValue = {
  stepIndex: number;
  advance: () => void;
  skip: () => void;
  reset: () => void;
  isComplete: boolean;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isComplete, setIsComplete] = useState(SKIP_ONBOARDING);
  const { tasks } = useTasks();
  const prevTasksLengthRef = useRef<number | null>(null);

  // Load persisted state on mount
  useEffect(() => {
    if (SKIP_ONBOARDING) return;
    if (RESET_ONBOARDING) {
      AsyncStorage.removeItem(STORAGE_KEY);
      return;
    }
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.completed === 'boolean' && parsed.completed) {
          setIsComplete(true);
          return;
        }
        const saved = parsed?.stepIndex;
        if (typeof saved === 'number' && Number.isFinite(saved)) {
          const clamped = Math.max(0, Math.min(saved, ONBOARDING_STEP_COUNT - 1));
          setStepIndex(clamped);
        }
      } catch {
        // Malformed JSON — ignore and use defaults
      }
    });
  }, []);

  // Seed prevTasksLengthRef once after AsyncStorage loads (avoid spurious advance on resume)
  useEffect(() => {
    if (prevTasksLengthRef.current === null) {
      prevTasksLengthRef.current = tasks.length;
    }
  }, [tasks.length]);

  // Auto-advance the task-submit step when a new task is created
  useEffect(() => {
    if (prevTasksLengthRef.current === null) return;
    const currentStep = ONBOARDING_STEPS[stepIndex];
    if (currentStep?.id === 'task-submit' && tasks.length > prevTasksLengthRef.current) {
      advance();
    }
    prevTasksLengthRef.current = tasks.length;
    // `advance` is intentionally omitted: it uses setStepIndex(prev => ...) and stable `persist`,
    // so a stale closure is safe — no render-time state is captured.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks.length, stepIndex]);

  const persist = useCallback((next: { stepIndex: number; completed: boolean }) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const advance = useCallback(() => {
    setStepIndex((prev) => {
      const next = Math.min(prev + 1, ONBOARDING_STEP_COUNT - 1);
      persist({ stepIndex: next, completed: false });
      return next;
    });
  }, [persist]);

  const skip = useCallback(() => {
    setIsComplete(true);
    persist({ stepIndex: ONBOARDING_STEP_COUNT, completed: true });
  }, [persist]);

  const reset = useCallback(() => {
    setIsComplete(false);
    setStepIndex(0);
    prevTasksLengthRef.current = null;
    persist({ stepIndex: 0, completed: false });
  }, [persist]);

  return (
    <OnboardingContext.Provider value={{ stepIndex, advance, skip, reset, isComplete }}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be used within OnboardingProvider');
  return ctx;
}
