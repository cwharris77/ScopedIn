import { supabase } from '@/lib/supabase';
import { logger } from '@shared/utils';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/constants/colors';

// Handles two deep link entry points:
//   scopedin://auth/callback?code=...   — OAuth PKCE code exchange
//   https://scopedin.app/auth/callback  — Android App Link for email flows
//
// Supabase sends both successful codes and error params (e.g. otp_expired)
// to the same URL, so we must handle the error case explicitly.

export default function AuthCallback() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      // Error case: Supabase redirects expired / invalid links with error params
      const error = params.error as string;
      if (error) {
        const description = params.error_description as string;
        const isExpired =
          params.error_code === 'otp_expired' ||
          (description && description.toLowerCase().includes('expired'));
        const message = isExpired
          ? 'This link has expired. Please sign in again to receive a new one.'
          : 'Sign in link is invalid. Please try again.';
        setErrorMessage(message);
        logger.warn('Auth callback error', {
          error,
          error_code: params.error_code as string,
          description,
        });
        setTimeout(() => router.replace('/auth'), 3000);
        return;
      }

      // Success case: exchange PKCE code for session
      const code = params.code as string;
      if (code) {
        try {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            logger.error(exchangeError, { context: 'auth_callback_exchange_code' });
            setErrorMessage('Sign in failed. Please try again.');
            setTimeout(() => router.replace('/auth'), 2000);
            return;
          }
          router.replace('/(tabs)');
        } catch (err: any) {
          logger.error(err, { context: 'auth_callback_exchange_code' });
          setErrorMessage('Sign in failed. Please try again.');
          setTimeout(() => router.replace('/auth'), 2000);
        }
        return;
      }

      // OAuth token case (implicit flow fallback)
      const accessToken = params.access_token as string;
      const refreshToken = params.refresh_token as string;
      if (accessToken && refreshToken) {
        try {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) {
            logger.error(sessionError, { context: 'auth_callback_set_session' });
            setErrorMessage('Sign in failed. Please try again.');
            setTimeout(() => router.replace('/auth'), 2000);
            return;
          }
          router.replace('/(tabs)');
        } catch (err: any) {
          logger.error(err, { context: 'auth_callback_set_session' });
          setErrorMessage('Sign in failed. Please try again.');
          setTimeout(() => router.replace('/auth'), 2000);
        }
        return;
      }

      logger.warn('Auth callback: no recognisable params', { params });
      setTimeout(() => router.replace('/auth'), 1500);
    };

    handleCallback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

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
