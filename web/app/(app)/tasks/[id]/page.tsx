'use client';

import dynamic from 'next/dynamic';

const ViewTaskContent = dynamic(() => import('@/components/ViewTaskContent'), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center">
      <p className="text-text-muted">Loading…</p>
    </div>
  ),
});

export default function ViewTaskPage() {
  return <ViewTaskContent />;
}
