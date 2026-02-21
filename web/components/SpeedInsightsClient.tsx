'use client';

import { SpeedInsights } from '@vercel/speed-insights/next';

/**
 * Client wrapper for Speed Insights with beforeSend filter to exclude e2e/synthetic traffic.
 */
export function SpeedInsightsClient() {
  return (
    <SpeedInsights
      beforeSend={(data) => {
        if (typeof navigator !== 'undefined' && navigator.webdriver) return null;
        if (data?.url && (data.url.includes('?e2e=') || data.url.includes('&e2e='))) return null;
        return data;
      }}
    />
  );
}
