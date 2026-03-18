'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  /* eslint-disable-next-line no-restricted-syntax -- Sentry error reporting on error change */
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html>
      <body className="flex min-h-screen items-center justify-center bg-background text-white">
        <div className="text-center">
          <h2 className="mb-4 text-xl font-semibold">Something went wrong</h2>
          <button
            onClick={reset}
            className="rounded bg-primary px-4 py-2 text-white hover:opacity-90">
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
