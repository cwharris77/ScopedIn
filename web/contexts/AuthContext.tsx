'use client';

import { createClient } from '@/lib/supabase/client';
import { Session } from '@supabase/supabase-js';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import { useRouter } from 'next/navigation';
import React, { createContext, useContext, useMemo, useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';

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
  const router = useRouter();

  useMountEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setLoading(false);

      if (event === 'PASSWORD_RECOVERY') {
        router.push('/auth/set-password');
        return;
      }

      if (session?.user) {
        const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? '')
          .split(',')
          .map((e) => e.trim().toLowerCase());
        if (adminEmails.includes(session.user.email?.toLowerCase() ?? '')) {
          posthog.opt_out_capturing();
        } else {
          posthog.opt_in_capturing();
        }
        posthog.identify(session.user.id, {
          email: session.user.email,
        });
      } else if (event === 'SIGNED_OUT') {
        posthog.capture(POSTHOG_EVENTS.USER_SIGNED_OUT);
        posthog.reset();
      }
    });

    return () => subscription.unsubscribe();
  });

  const value = useMemo(() => ({ session, loading }), [session, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
