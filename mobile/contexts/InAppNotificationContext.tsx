/**
 * In-app notification toast when a notification is received while the app is in foreground.
 * Suppresses the system notification and shows a banner inside the app instead.
 */

import { addForegroundNotificationListener } from '@/notifications/setup';
import type { ForegroundNotification } from '@/notifications/setup';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';

interface InAppNotificationState extends ForegroundNotification {
  visible: boolean;
}

const initialState: InAppNotificationState = {
  title: '',
  body: '',
  visible: false,
};

const InAppNotificationContext = createContext<{
  notification: InAppNotificationState;
  dismiss: () => void;
} | null>(null);

export function InAppNotificationProvider({ children }: { children: React.ReactNode }) {
  const [notification, setNotification] = useState<InAppNotificationState>(initialState);

  const show = useCallback((n: ForegroundNotification) => {
    setNotification({
      ...n,
      visible: true,
    });
  }, []);

  const dismiss = useCallback(() => {
    setNotification((prev) => ({ ...prev, visible: false }));
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const remove = addForegroundNotificationListener(show);
    return remove;
  }, [show]);

  return (
    <InAppNotificationContext.Provider value={{ notification, dismiss }}>
      {children}
    </InAppNotificationContext.Provider>
  );
}

export function useInAppNotification() {
  const ctx = useContext(InAppNotificationContext);
  if (!ctx) throw new Error('useInAppNotification must be used within InAppNotificationProvider');
  return ctx;
}
