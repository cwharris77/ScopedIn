import { getEmailRedirectUrl, getRedirectUrl, supabase } from '@/lib/supabase-client';
import { posthog } from '@/lib/posthog';
import { identifyRevenueCatUser, logoutRevenueCat } from '@/lib/revenuecat';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { logger } from '@shared/utils';
import NetInfo from '@react-native-community/netinfo';
import { Session } from '@supabase/supabase-js';
import * as QueryParams from 'expo-auth-session/build/QueryParams';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useContext, useRef, useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';

WebBrowser.maybeCompleteAuthSession();
const REDIRECT_URL = getRedirectUrl();
const EMAIL_REDIRECT_URL = getEmailRedirectUrl();

type AuthContextType = {
  session: Session | null;
  loading: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signInWithProvider: (provider: 'google' | 'apple' | 'github') => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<{ action: string }>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInAnonymously: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  resendEmail: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
  isPasswordRecovery: false,
  clearPasswordRecovery: () => {},
  signInWithProvider: async () => {},
  signUpWithEmail: async () => ({ action: 'confirm_email' }),
  signInWithEmail: async () => {},
  signInAnonymously: async () => {},
  resetPassword: async () => {},
  updatePassword: async () => {},
  resendEmail: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const isConnectedRef = useRef<boolean | null>(null);

  useMountEffect(() => {
    // Track connectivity synchronously so onAuthStateChange can check it
    // without an async hop (Supabase ignores returned Promises from the callback).
    const netUnsubscribe = NetInfo.addEventListener((state) => {
      isConnectedRef.current = state.isConnected;
    });

    // Check for existing session on mount
    supabase.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (error?.code === 'refresh_token_not_found') {
          // Stale refresh token — clear storage and treat as signed out; don't surface error to user
          supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          posthog.reset();
          setSession(null);
        } else if (error) {
          logger.error(error, { context: 'auth_get_session' });
          supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          setSession(null);
        } else {
          setSession(session);
          if (session?.user.id && !session.user.is_anonymous) identifyRevenueCatUser(session.user.id);
        }
        setLoading(false);
      })
      .catch((err) => {
        logger.error(err, { context: 'auth_get_session' });
        setLoading(false);
      });

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session === null && event !== 'SIGNED_OUT' && isConnectedRef.current !== true) {
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setSession(session);
      if (session?.user.id && !session.user.is_anonymous) {
        identifyRevenueCatUser(session.user.id);
      } else if (event === 'SIGNED_OUT') {
        logoutRevenueCat();
      }
    });

    return () => {
      netUnsubscribe();
      subscription.unsubscribe();
    };
  });

  const signInWithProvider = async (provider: 'google' | 'apple' | 'github') => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: REDIRECT_URL,
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      posthog.capture('$exception', {
        $exception_list: [
          {
            type: error.name,
            value: error.message,
          },
        ],
        context: 'sign_in_oauth',
        provider,
      });
      throw error;
    }

    // Open in-app browser instead of external browser
    if (data?.url) {
      const result = await WebBrowser.openAuthSessionAsync(data.url, REDIRECT_URL);

      if (result.type === 'success') {
        const url = result.url;
        const { params } = QueryParams.getQueryParams(url);

        if (params.access_token && params.refresh_token) {
          await supabase.auth.setSession({
            access_token: params.access_token,
            refresh_token: params.refresh_token,
          });
          posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, { method: provider });
        }
      }
    }
  };

  const signUpWithEmail = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: EMAIL_REDIRECT_URL,
      },
    });

    // If Supabase errors, fallback to magic link
    if (error) {
      logger.warn('Sign up failed, falling back to magic link', { errorSnapshot: error });

      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: EMAIL_REDIRECT_URL,
        },
      });

      if (otpError) {
        logger.error(otpError, { context: 'auth_magic_link' });
        posthog.capture('$exception', {
          $exception_list: [{ type: otpError.name, value: otpError.message }],
          context: 'auth_magic_link',
        });
        throw otpError;
      }

      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_UP, { method: 'magic_link' });
      return { action: 'magic_link' as const };
    }

    // Empty identities means the email is already registered (Supabase anti-enumeration).
    // Fall back to magic link so the user actually receives an email.
    if (data.user && data.user.identities?.length === 0) {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: EMAIL_REDIRECT_URL,
        },
      });

      if (otpError) {
        logger.error(otpError, { context: 'auth_magic_link' });
        posthog.capture('$exception', {
          $exception_list: [{ type: otpError.name, value: otpError.message }],
          context: 'auth_magic_link_existing_user',
        });
        throw otpError;
      }

      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, { method: 'magic_link' });
      return { action: 'magic_link' as const };
    }

    // Email confirmation required (expected for new users)
    if (data.user && !data.session) {
      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_UP, { method: 'email', action: 'confirm_email' });
      if (data.user.id) {
        posthog.identify(data.user.id, { $set: { email: data.user.email ?? null } });
      }
      return { action: 'confirm_email' as const };
    }

    // Rare case: auto signed in
    if (data.session) {
      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_UP, { method: 'email', action: 'signed_in' });
      posthog.identify(data.session.user.id, {
        $set: { email: data.session.user.email ?? null },
        $set_once: { first_signup_date: new Date().toISOString() },
      });
      return { action: 'signed_in' as const };
    }

    // Final fallback (should not happen, but keeps UI stable)
    return { action: 'check_email' as const };
  };

  const signInWithEmail = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      posthog.capture('$exception', {
        $exception_list: [{ type: error.name, value: error.message }],
        context: 'sign_in_email',
      });
      throw error;
    }

    if (data.session) {
      posthog.identify(data.session.user.id, {
        $set: { email: data.session.user.email ?? null },
        $set_once: { first_login_date: new Date().toISOString() },
      });
      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, { method: 'email' });
    }
  };

  const signInAnonymously = async () => {
    const { data, error } = await supabase.auth.signInAnonymously();

    if (error) {
      logger.error(error, { context: 'auth_sign_in_anonymously' });
      throw error;
    }

    if (data.session) {
      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, { method: 'anonymous' });
    }
  };

  const resendEmail = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: EMAIL_REDIRECT_URL,
      },
    });

    if (error) {
      throw error;
    }
  };

  const clearPasswordRecovery = () => setIsPasswordRecovery(false);

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getEmailRedirectUrl(),
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setIsPasswordRecovery(false);
  };

  const signOut = async () => {
    posthog.capture(POSTHOG_EVENTS.USER_SIGNED_OUT);
    posthog.reset();
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        isPasswordRecovery,
        clearPasswordRecovery,
        signInWithProvider,
        signUpWithEmail,
        signInWithEmail,
        signInAnonymously,
        resetPassword,
        updatePassword,
        resendEmail,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}
