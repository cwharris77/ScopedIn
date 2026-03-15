'use client';

import { createClient } from '@/lib/supabase/client';
import { Session } from '@supabase/supabase-js';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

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
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setLoading(false);

      if (session?.user) {
        // Identify the user in PostHog so all events are correlated to the right profile
        posthog.identify(session.user.id, {
          email: session.user.email,
        });
      } else if (event === 'SIGNED_OUT') {
        posthog.capture(POSTHOG_EVENTS.USER_SIGNED_OUT);
        posthog.reset();
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  const value = useMemo(() => ({ session, loading }), [session, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
