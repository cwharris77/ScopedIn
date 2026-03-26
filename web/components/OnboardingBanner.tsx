'use client';

import { useTasks } from '@shared/hooks/useTasks';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { useCallback, useState } from 'react';
import Link from 'next/link';

const STORAGE_KEY = 'onboarding_web_v1';

export function OnboardingBanner() {
  const [dismissedInStorage, setDismissedInStorage] = useState(false);
  const { tasks } = useTasks();

  // Read localStorage on mount (external system sync — useMountEffect per hooks policy)
  useMountEffect(() => {
    if (localStorage.getItem(STORAGE_KEY)) setDismissedInStorage(true);
  });

  // Derived: visible only when not previously dismissed AND user has no tasks yet.
  // When the first task is created, tasks.length > 0 and banner disappears automatically.
  const visible = !dismissedInStorage && tasks.length === 0;

  const dismiss = useCallback(() => {
    setDismissedInStorage(true);
    localStorage.setItem(STORAGE_KEY, '1');
  }, []);

  if (!visible) return null;

  return (
    <div className="mx-4 mt-4 flex items-center justify-between gap-4 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
      <span className="text-foreground">
        Create a task to get started{' '}
        <Link href="/tasks" className="font-medium text-primary underline underline-offset-2">
          →
        </Link>
      </span>
      <button
        type="button"
        onClick={dismiss}
        className="text-muted-foreground hover:text-foreground shrink-0 transition-colors"
        aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
