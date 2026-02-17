'use client';

import { logtail } from '@/lib/logtail';
import { useEffect } from 'react';

export function ErrorLogger() {
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      logtail?.error('Uncaught error', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      logtail?.error('Unhandled promise rejection', {
        reason: String(event.reason),
      });
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  return null;
}
