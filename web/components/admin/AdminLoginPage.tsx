'use client';

import { useEffect } from 'react';

/**
 * Admin login redirect: users must sign in via the main app.
 * Redirects to /login instead of showing the default Acme login form.
 */
export function AdminLoginPage() {
  useEffect(() => {
    window.location.href = '/login';
  }, []);

  return (
    <div className="flex min-h-[400px] items-center justify-center">
      <p className="text-text-muted">Redirecting to sign in…</p>
    </div>
  );
}
