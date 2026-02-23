import type { AuthProvider } from 'ra-core';
import { createClient } from '@/lib/supabase/client';

export const adminAuthProvider: AuthProvider = {
  login: async () => {
    // Users reach /admin only when already logged in and checked as admin.
    return Promise.reject(new Error('Use the main app to sign in'));
  },
  logout: async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    return Promise.resolve();
  },
  checkAuth: async () => {
    const res = await fetch('/api/admin/status', { credentials: 'include' });
    const data = await res.json();
    if (!data?.isAdmin) {
      return Promise.reject(new Error('Forbidden'));
    }
    return Promise.resolve();
  },
  checkError: async (error) => {
    const status = (error as { status?: number })?.status;
    if (status === 401 || status === 403) {
      return Promise.reject(error);
    }
    return Promise.resolve();
  },
  getIdentity: async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return Promise.reject(new Error('Not authenticated'));
    return Promise.resolve({
      id: user.id,
      fullName: user.email ?? 'Admin',
    });
  },
  getPermissions: () => Promise.resolve(undefined),
};
