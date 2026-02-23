'use client';

import { createClient } from '@/lib/supabase/client';
import { Session } from '@supabase/supabase-js';
import React, { createContext, useContext, useEffect, useState } from 'react';

type AuthContextType = {
  session: Session | null;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    // Check for existing session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoading(false);
      if (session?.user?.id) {
        supabase
          .from('user_profiles')
          .update({ platform: 'web' })
          .eq('id', session.user.id)
          .then(() => {});
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  // Update platform on initial session
  useEffect(() => {
    if (session?.user?.id) {
      supabase
        .from('user_profiles')
        .update({ platform: 'web' })
        .eq('id', session.user.id)
        .then(() => {});
    }
  }, [session?.user?.id, supabase]);

  return <AuthContext.Provider value={{ session, loading }}>{children}</AuthContext.Provider>;
}
