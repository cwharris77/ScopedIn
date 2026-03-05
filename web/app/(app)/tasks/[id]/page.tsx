'use client';

import dynamic from 'next/dynamic';

const ViewTaskContent = dynamic(() => import('@/components/ViewTaskContent'), { ssr: false });

export default function ViewTaskPage() {
  return <ViewTaskContent />;
}
