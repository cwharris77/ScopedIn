'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Detects Supabase auth errors in the URL hash (e.g. from expired recovery links)
 * and redirects to login with a user-friendly error.
 */
export function AuthHashErrorHandler() {
  const router = useRouter();

  /* eslint-disable-next-line no-restricted-syntax -- hash error detection on mount; Phase 2: event handler */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash?.slice(1);
    if (!hash) return;

    const params = new URLSearchParams(hash);
    const error = params.get('error');
    const errorCode = params.get('error_code');

    if (error === 'access_denied' && (errorCode === 'otp_expired' || errorCode === 'expired')) {
      router.replace('/login?error=otp_expired');
    }
  }, [router]);

  return null;
}
