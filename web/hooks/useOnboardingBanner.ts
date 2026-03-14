'use client';

import { useTasks } from '@shared/hooks/useTasks';
import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'onboarding_web_v1';

export function useOnboardingBanner() {
  const [visible, setVisible] = useState(false);
  const { tasks } = useTasks();
  const prevLengthRef = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    setVisible(false);
    localStorage.setItem(STORAGE_KEY, '1');
  }, []);

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY)) return;
    queueMicrotask(() => setVisible(true));
  }, []);

  // Dismiss when first task is created
  useEffect(() => {
    if (prevLengthRef.current === null) {
      prevLengthRef.current = tasks.length;
      return;
    }
    if (tasks.length > prevLengthRef.current && visible) {
      queueMicrotask(() => dismiss());
    }
    prevLengthRef.current = tasks.length;
  }, [tasks.length, visible, dismiss]);

  return { visible, dismiss };
}
