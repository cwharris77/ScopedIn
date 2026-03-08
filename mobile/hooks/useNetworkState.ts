import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

/**
 * Subscribes to network connectivity state.
 * `isConnected` is `null` until the first NetInfo event fires.
 */
export function useNetworkState() {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected);
    });
    return unsubscribe;
  }, []);

  return { isConnected };
}
