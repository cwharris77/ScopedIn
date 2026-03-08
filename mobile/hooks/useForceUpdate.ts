import { supabase } from '@/lib/supabase-client';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.cwharris77.ScopedIn';
// TODO(ios): when releasing on iOS, add an APP_STORE_URL constant and update openStore to pick
// the correct URL via Platform.OS === 'ios' ? APP_STORE_URL : PLAY_STORE_URL

function isVersionBelow(current: string, minimum: string): boolean {
  const c = current.split('.').map(Number);
  const m = minimum.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((c[i] ?? 0) < (m[i] ?? 0)) return true;
    if ((c[i] ?? 0) > (m[i] ?? 0)) return false;
  }
  return false;
}

export function useForceUpdate() {
  const [updateRequired, setUpdateRequired] = useState(false);

  useEffect(() => {
    async function check() {
      try {
        // TODO: remove `as any` once app_config is included in generated Supabase types
        // (see memory-sessions.md — run `npm run generate-types` after migration lands)
        // Expected shape: { key: string; value: string }
        const { data } = (await (supabase as any)
          .from('app_config')
          .select('value')
          .eq('key', 'android_min_version')
          .single()) as { data: { value: string } | null };

        if (!data) return;

        const current = Constants.expoConfig?.version ?? '0.0.0';
        if (isVersionBelow(current, data.value)) {
          setUpdateRequired(true);
        }
      } catch {
        // Non-blocking — don't force update if the check fails
      }
    }

    check();
  }, []);

  async function openStore() {
    try {
      const opened = await Linking.openURL(PLAY_STORE_URL);
      if (!opened) {
        Alert.alert('Could not open store', 'Please visit the Play Store manually to update.');
      }
    } catch (err) {
      console.error('[useForceUpdate] Failed to open Play Store:', err);
      Alert.alert('Could not open store', 'Please visit the Play Store manually to update.');
    }
  }

  return { updateRequired, openStore };
}
