import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

/**
 * Subscribes to network connectivity state.
 * `isConnected` is `null` until the first NetInfo event fires.
 */
export function useNetworkState() {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);

  useEffect(() => {
    // Seed initial state immediately — subscription may not fire until a change
    NetInfo.fetch().then((state) => setIsConnected(state.isConnected));
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected);
    });
    return unsubscribe;
  }, []);

  return { isConnected };
}
