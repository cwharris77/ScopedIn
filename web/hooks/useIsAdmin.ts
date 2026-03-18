'use client';

import { useQuery } from '@tanstack/react-query';

const ADMIN_STATUS_QUERY_KEY = ['admin', 'status'] as const;

async function fetchAdminStatus(): Promise<boolean> {
  const res = await fetch('/api/admin/status');
  const data = await res.json();
  return data.isAdmin === true;
}

export function useIsAdmin(): { isAdmin: boolean; loading: boolean } {
  const { data: isAdmin = false, isPending: loading } = useQuery({
    queryKey: ADMIN_STATUS_QUERY_KEY,
    queryFn: fetchAdminStatus,
    staleTime: 1000 * 60 * 5,
  });

  return { isAdmin, loading };
}
