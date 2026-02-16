import { supabase } from '@/lib/supabase';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

export default function AuthCallback() {
  const router = useRouter();
  const params = useLocalSearchParams();

  useEffect(() => {
    const handleCallback = async () => {
      // OAuth in-app browser flow sends tokens directly
      const accessToken = params.access_token as string;
      const refreshToken = params.refresh_token as string;

      // Universal link / email flow sends an auth code to exchange
      const code = params.code as string;

      if (accessToken && refreshToken) {
        try {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) {
            console.error('Error setting session:', error);
            setTimeout(() => router.replace('/(auth)'), 2000);
            return;
          }

          router.replace('/(tabs)');
        } catch (err) {
          console.error('Callback error:', err);
          setTimeout(() => router.replace('/(auth)'), 2000);
        }
      } else if (code) {
        try {
          const { error } = await supabase.auth.exchangeCodeForSession(code);

          if (error) {
            console.error('Error exchanging code:', error);
            setTimeout(() => router.replace('/(auth)'), 2000);
            return;
          }

          router.replace('/(tabs)');
        } catch (err) {
          console.error('Code exchange error:', err);
          setTimeout(() => router.replace('/(auth)'), 2000);
        }
      } else {
        console.log('No tokens or code found in callback');
        setTimeout(() => router.replace('/(auth)'), 2000);
      }
    };

    handleCallback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <ActivityIndicator size="large" />
      <Text style={{ marginTop: 20 }}>Completing sign in...</Text>
    </View>
  );
}
