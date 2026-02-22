'use client';

import dynamic from 'next/dynamic';

const SpeedInsightsClient = dynamic(
  () =>
    import('@/components/SpeedInsightsClient').then((m) => ({ default: m.SpeedInsightsClient })),
  { ssr: false }
);

const Analytics = dynamic(
  () => import('@vercel/analytics/next').then((m) => ({ default: m.Analytics })),
  { ssr: false }
);

const LoggerIntegration = dynamic(
  () =>
    import('@/components/LoggerIntegration').then((m) => ({
      default: m.LoggerIntegration,
    })),
  { ssr: false }
);

/**
 * Defers loading of Analytics, SpeedInsights, and LoggerIntegration until after hydration.
 * Improves FCP by not blocking the critical rendering path.
 */
export function DeferredScripts() {
  return (
    <>
      <SpeedInsightsClient />
      <Analytics />
      <LoggerIntegration />
    </>
  );
}
