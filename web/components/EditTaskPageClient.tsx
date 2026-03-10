'use client';

import dynamic from 'next/dynamic';
import { EditTaskSkeleton } from '@/components/EditTaskSkeleton';

const EditTaskContent = dynamic(() => import('@/components/EditTaskContent'), {
  ssr: false,
  loading: () => <EditTaskSkeleton />,
});

export function EditTaskPageClient() {
  return <EditTaskContent />;
}
