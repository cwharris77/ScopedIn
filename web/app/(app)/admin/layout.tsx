'use client';

import { Refine } from '@refinedev/core';
import { useRouter } from 'next/navigation';
import routerProvider from '@refinedev/nextjs-router';
import { adminDataProvider } from '@/lib/adminDataProvider';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useEffect } from 'react';

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading } = useIsAdmin();
  const router = useRouter();

  /* eslint-disable-next-line no-restricted-syntax -- auth redirect when isAdmin/loading; Phase 2: loader */
  useEffect(() => {
    if (!loading && !isAdmin) router.replace('/');
  }, [isAdmin, loading, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-sm text-[--color-text-muted]">Checking access…</p>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <Refine
      dataProvider={adminDataProvider}
      routerProvider={routerProvider}
      resources={[
        {
          name: 'admin_users',
          list: '/admin/users',
          show: '/admin/users/:id',
          edit: '/admin/users/:id/edit',
          meta: { label: 'Users' },
        },
        { name: 'tasks', list: '/admin/tasks', meta: { label: 'Tasks' } },
        { name: 'projects', list: '/admin/projects', meta: { label: 'Projects' } },
        { name: 'tags', list: '/admin/tags', meta: { label: 'Tags' } },
        { name: 'templates', list: '/admin/templates', meta: { label: 'Templates' } },
        { name: 'daily_logs', list: '/admin/daily_logs', meta: { label: 'Daily Logs' } },
      ]}
      options={{ syncWithLocation: true, warnWhenUnsavedChanges: false }}>
      <AdminLayout>{children}</AdminLayout>
    </Refine>
  );
}
