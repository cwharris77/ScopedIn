/**
 * In-app banner shown when a notification is received while the app is in foreground.
 * Auto-dismisses after a few seconds; user can tap to dismiss.
 */

import { Colors } from '@/constants/colors';
import { useInAppNotification } from '@/contexts/InAppNotificationContext';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const AUTO_DISMISS_MS = 5000;

export function InAppNotificationToast() {
  const { notification, dismiss } = useInAppNotification();
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(-200)).current;
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!notification.visible) {
      Animated.timing(slideAnim, {
        toValue: -200,
        duration: 200,
        useNativeDriver: true,
      }).start();
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      return;
    }

    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 80,
      friction: 10,
    }).start();

    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      dismiss();
    }, AUTO_DISMISS_MS);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [notification.visible, dismiss, slideAnim]);

  if (!notification.visible) return null;

  return (
    <Animated.View
      style={[styles.container, { top: insets.top }, { transform: [{ translateY: slideAnim }] }]}
      pointerEvents="box-none">
      <Pressable
        style={styles.banner}
        onPress={dismiss}
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification">
        <Text style={styles.title} numberOfLines={1}>
          {notification.title}
        </Text>
        {notification.body ? (
          <Text style={styles.body} numberOfLines={2}>
            {notification.body}
          </Text>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 9999,
  },
  banner: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  body: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
});
