import { mmkv } from '@/lib/storage';
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import { ONBOARDING_STEP_COUNT } from '@/constants/onboardingSteps';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

const STORAGE_KEY = 'onboarding_v1';

type PersistedState = { stepIndex: number; completed: boolean };

type OnboardingContextValue = {
  stepIndex: number;
  advance: () => void;
  skip: () => void;
  reset: () => void;
  isComplete: boolean;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function readPersistedState(): PersistedState | null {
  const raw = mmkv.getString(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PersistedState;
  } catch {
    return null;
  }
}

function writePersistedState(state: PersistedState): void {
  mmkv.set(STORAGE_KEY, JSON.stringify(state));
}

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  // Single MMKV read on mount — both state values derived from the same parse.
  const [{ initialStepIndex, initialComplete }] = useState(() => {
    const p = readPersistedState();
    return {
      initialStepIndex: p?.completed ? 0 : (p?.stepIndex ?? 0),
      initialComplete: p?.completed ?? false,
    };
  });
  const [stepIndex, setStepIndex] = useState(initialStepIndex);
  const [isComplete, setIsComplete] = useState(initialComplete);
  const stepIndexRef = useRef(initialStepIndex);

  const persist = useCallback((next: PersistedState) => {
    writePersistedState(next);
  }, []);

  const advance = useCallback(() => {
    setStepIndex((prev) => {
      const next = Math.min(prev + 1, ONBOARDING_STEP_COUNT - 1);
      stepIndexRef.current = next;
      const completed = next >= ONBOARDING_STEP_COUNT - 1;
      persist({ stepIndex: next, completed });
      if (completed) setIsComplete(true);
      return next;
    });
  }, [persist]);

  const skip = useCallback(() => {
    setIsComplete(true);
    persist({ stepIndex: ONBOARDING_STEP_COUNT - 1, completed: true });
  }, [persist]);

  const reset = useCallback(() => {
    setIsComplete(false);
    setStepIndex(0);
    stepIndexRef.current = 0;
    persist({ stepIndex: 0, completed: false });
  }, [persist]);

  // Register task-added listener for step-2 auto-advance.
  // Event-driven: TasksContext.addTask calls notifyTaskAdded() — no reactive polling needed.
  // useMountEffect is appropriate here: external system registration, cleanup on unmount.
  useMountEffect(() => {
    onboardingTargetRegistry.setTaskAddedListener(() => {
      if (stepIndexRef.current === 2) {
        advance();
      }
    });
    return () => {
      onboardingTargetRegistry.setTaskAddedListener(null);
    };
  });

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
