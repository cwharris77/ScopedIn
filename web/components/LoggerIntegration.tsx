'use client';

import * as Sentry from '@sentry/nextjs';
import { logger } from '@shared/utils';
import posthog from 'posthog-js';
import { useEffect } from 'react';

/**
 * Client-side component that registers web-specific error and event reporters
 * (Sentry and PostHog) with the shared logger utility.
 */
export function LoggerIntegration() {
  useEffect(() => {
    // Register Sentry for error tracking
    logger.addErrorReporter((error, context) => {
      Sentry.captureException(error, { extra: context });
    });

    // Register PostHog for event tracking
    logger.addEventReporter((name, props) => {
      if (typeof window !== 'undefined') {
        posthog.capture(name, props);
      }
    });

    logger.info('Logger integration initialized on Web');
  }, []);

  return null;
}
