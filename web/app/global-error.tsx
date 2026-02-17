'use client';

import { logtail } from '@/lib/logtail';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logtail?.error('Unhandled error', {
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
  }, [error]);

  return (
    <html>
      <body className="flex min-h-screen items-center justify-center bg-[#181922] text-white">
        <div className="text-center">
          <h2 className="mb-4 text-xl font-semibold">Something went wrong</h2>
          <button
            onClick={reset}
            className="rounded bg-[#087f8c] px-4 py-2 text-white hover:opacity-90"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
