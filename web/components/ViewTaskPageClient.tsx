'use client';

import dynamic from 'next/dynamic';
import { ViewTaskSkeleton } from '@/components/ViewTaskSkeleton';

const ViewTaskContent = dynamic(() => import('@/components/ViewTaskContent'), {
  ssr: false,
  loading: () => <ViewTaskSkeleton />,
});

export function ViewTaskPageClient() {
  return <ViewTaskContent />;
}
