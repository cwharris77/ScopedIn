'use client';

import posthog from 'posthog-js';
import { PostHogProvider as PHProvider, usePostHog } from 'posthog-js/react';
import { useEffect, useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { usePathname, useSearchParams } from 'next/navigation';

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function usePostHogInit() {
  const [ready, setReady] = useState(
    () => !POSTHOG_KEY || !IS_PRODUCTION || typeof window === 'undefined'
  );

  useMountEffect(() => {
    if (!POSTHOG_KEY || !IS_PRODUCTION || typeof window === 'undefined') {
      return;
    }
    const init = () => {
      posthog.init(POSTHOG_KEY!, {
        api_host: '/ingest',
        ui_host: 'https://us.posthog.com',
        person_profiles: 'identified_only',
        capture_pageview: false,
        capture_pageleave: true,
      });
      setReady(true);
    };
    if ('requestIdleCallback' in window) {
      (
        window as Window & {
          requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void;
        }
      ).requestIdleCallback(init, { timeout: 2000 });
    } else {
      setTimeout(init, 0);
    }
  });

  return ready;
}

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const ph = usePostHog();

  /* eslint-disable-next-line no-restricted-syntax -- pageview tracking runs on route change; Phase 2 refactor */
  useEffect(() => {
    if (pathname && ph) {
      let url = window.origin + pathname;
      if (searchParams.toString()) {
        url = url + '?' + searchParams.toString();
      }
      ph.capture('$pageview', { $current_url: url });
    }
  }, [pathname, searchParams, ph]);

  return null;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const ready = usePostHogInit();

  if (!POSTHOG_KEY || !IS_PRODUCTION) {
    return <>{children}</>;
  }

  if (!ready) {
    return <>{children}</>;
  }

  return (
    <PHProvider client={posthog}>
      <PostHogPageView />
      {children}
    </PHProvider>
  );
}
