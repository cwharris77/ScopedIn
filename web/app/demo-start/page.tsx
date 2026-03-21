'use client';

import { createClient } from '@/lib/supabase/client';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import { useRouter } from 'next/navigation';
import { useMountEffect } from '@shared/hooks/useMountEffect';

// Visited when a user lands on demo.scopein.app without a session.
// Silently signs them in anonymously and redirects to the app.
export default function DemoStartPage() {
  const supabase = createClient();
  const router = useRouter();

  useMountEffect(() => {
    supabase.auth.signInAnonymously().then(({ error }) => {
      if (error) {
        // Sign-in failed (e.g. anon auth disabled, service down).
        // Fall back to the login page so the user isn't stuck in a redirect loop.
        router.replace('/login');
        return;
      }
      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, { method: 'anonymous' });
      router.replace('/');
    });
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <p className="text-text-muted text-sm">Setting up your demo…</p>
    </div>
  );
}
