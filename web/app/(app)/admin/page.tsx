'use client';

import dynamic from 'next/dynamic';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const AdminApp = dynamic(() => import('@/components/admin/AdminApp').then((m) => m.AdminApp), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[400px] items-center justify-center">
      <p className="text-text-muted">Loading admin…</p>
    </div>
  ),
});

export default function AdminPage() {
  const { isAdmin, loading } = useIsAdmin();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!isAdmin) {
      router.replace('/');
      return;
    }
  }, [isAdmin, loading, router]);

  if (loading || !isAdmin) {
    return (
      <div className="mx-auto max-w-4xl">
        <div className="pageheader mb-6">Admin</div>
        <p className="text-text-muted">Checking access…</p>
      </div>
    );
  }

  return <AdminApp />;
}
