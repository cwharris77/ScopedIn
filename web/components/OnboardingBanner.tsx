'use client';

import { useTasks } from '@shared/hooks/useTasks';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'onboarding_web_v1';

export function OnboardingBanner() {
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

  if (!visible) return null;

  return (
    <div className="flex items-center justify-between gap-4 bg-primary/10 border border-primary/30 rounded-lg px-4 py-3 mx-4 mt-4 text-sm">
      <span className="text-foreground">
        Create a task to get started{' '}
        <Link href="/tasks" className="text-primary font-medium underline underline-offset-2">
          →
        </Link>
      </span>
      <button
        onClick={dismiss}
        className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
        aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
