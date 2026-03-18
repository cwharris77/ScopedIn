import { supabase } from '@/lib/supabase-client';
import { Colors } from '@/constants/colors';
import { logger } from '@shared/utils';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

// Handles two deep link entry points:
//   scopedin://auth/callback?code=...   — OAuth PKCE code exchange
//   https://scopedin.app/auth/callback  — Android App Link for email flows
//
// Supabase sends both successful codes and error params (e.g. otp_expired)
// to the same URL, so we must handle the error case explicitly.

/** Returns the first string value from a URL param (which may be an array if the key is repeated). */
function pick(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function useAuthCallback() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const handledRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* eslint-disable-next-line no-restricted-syntax -- process OAuth callback once on mount; Phase 2: redirect in handler */
  useEffect(() => {
    // Ensure we only process the callback once, even if params identity changes
    if (handledRef.current) return;
    handledRef.current = true;

    function scheduleRedirect(delay: number) {
      if (timerRef.current != null) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => router.replace('/auth'), delay);
    }

    const handleCallback = async () => {
      const error = pick(params.error);
      if (error) {
        const errorCode = pick(params.error_code);
        const description = pick(params.error_description);
        const isExpired =
          errorCode === 'otp_expired' || description.toLowerCase().includes('expired');
        setErrorMessage(
          isExpired
            ? 'This link has expired. Please sign in again to receive a new one.'
            : 'Sign in link is invalid. Please try again.'
        );
        // Log only non-sensitive fields — error/error_code are enum-like strings, not tokens
        logger.warn('Auth callback error', { error, error_code: errorCode });
        scheduleRedirect(3000);
        return;
      }

      const code = pick(params.code);
      if (code) {
        try {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            logger.error(exchangeError, { context: 'auth_callback_exchange_code' });
            setErrorMessage('Sign in failed. Please try again.');
            scheduleRedirect(2000);
            return;
          }
          router.replace('/(tabs)');
        } catch (err: any) {
          logger.error(err, { context: 'auth_callback_exchange_code' });
          setErrorMessage('Sign in failed. Please try again.');
          scheduleRedirect(2000);
        }
        return;
      }

      const accessToken = pick(params.access_token);
      const refreshToken = pick(params.refresh_token);
      if (accessToken && refreshToken) {
        try {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) {
            logger.error(sessionError, { context: 'auth_callback_set_session' });
            setErrorMessage('Sign in failed. Please try again.');
            scheduleRedirect(2000);
            return;
          }
          router.replace('/(tabs)');
        } catch (err: any) {
          logger.error(err, { context: 'auth_callback_set_session' });
          setErrorMessage('Sign in failed. Please try again.');
          scheduleRedirect(2000);
        }
        return;
      }

      // Log only presence flags — never raw token values
      logger.warn('Auth callback: unrecognised params', {
        hasCode: !!params.code,
        hasAccessToken: !!params.access_token,
        hasRefreshToken: !!params.refresh_token,
        paramCount: Object.keys(params).length,
      });
      scheduleRedirect(1500);
    };

    handleCallback();

    return () => {
      if (timerRef.current != null) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  return { errorMessage };
}

export default function AuthCallback() {
  const { errorMessage } = useAuthCallback();

  return (
    <View style={styles.container}>
      {errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : (
        <>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Completing sign in…</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: 20,
    color: Colors.textSecondary,
    fontSize: 16,
  },
  errorText: {
    color: Colors.text,
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
});
