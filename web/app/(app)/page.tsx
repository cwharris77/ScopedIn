'use client';

import dynamic from 'next/dynamic';
import { TasksPageSkeleton } from '@/components/TasksPageSkeleton';

const TasksPageContent = dynamic(
  () => import('@/components/TasksPageContent').then((mod) => mod.TasksPageContent),
  { ssr: false, loading: () => <TasksPageSkeleton /> }
);

export default function TasksPage() {
  return <TasksPageContent />;
}
