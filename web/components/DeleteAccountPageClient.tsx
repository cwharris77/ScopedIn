'use client';

import dynamic from 'next/dynamic';
import { DeleteAccountSkeleton } from '@/components/DeleteAccountSkeleton';

const DeleteAccountContent = dynamic(
  () => import('@/components/DeleteAccountContent').then((mod) => mod.default),
  { ssr: false, loading: () => <DeleteAccountSkeleton /> }
);

export function DeleteAccountPageClient() {
  return <DeleteAccountContent />;
}
