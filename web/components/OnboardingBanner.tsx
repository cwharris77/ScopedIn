'use client';

import { useOnboardingBanner } from '@/hooks/useOnboardingBanner';
import Link from 'next/link';

export function OnboardingBanner() {
  const { visible, dismiss } = useOnboardingBanner();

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
