import { supabase } from '@/lib/supabase';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.cwharris77.ScopedIn';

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

  return {
    updateRequired,
    openStore: () => Linking.openURL(PLAY_STORE_URL),
  };
}
