'use client';

import dynamic from 'next/dynamic';
import { AnalyticsSkeleton } from '@/components/AnalyticsSkeleton';

const AnalyticsContent = dynamic(() => import('@/components/AnalyticsContent'), {
  ssr: false,
  loading: () => <AnalyticsSkeleton />,
});

export function AnalyticsPageClient() {
  return <AnalyticsContent />;
}
