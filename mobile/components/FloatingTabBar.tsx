/**
 * Floating Tab Bar - 4 icon-only tabs + center FAB
 */

import { FloatingBar } from '@/components/FloatingBar';
import { OnboardingTarget } from '@/components/onboarding/OnboardingTarget';
import { Colors } from '@/constants/colors';
import { FLOATING_TAB_BAR_BOTTOM, FLOATING_TAB_BAR_HEIGHT } from '@/constants/layout';
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useRouter } from 'expo-router';
import { ComponentProps, useEffect, useLayoutEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const TABS: {
  name: string;
  route: string;
  icon: { focused: IoniconName; unfocused: IoniconName };
}[] = [
  {
    name: 'index',
    route: 'index',
    icon: { focused: 'list', unfocused: 'list-outline' },
  },
  {
    name: 'projects',
    route: 'projects',
    icon: { focused: 'folder', unfocused: 'folder-outline' },
  },
  {
    name: 'analytics',
    route: 'analytics',
    icon: { focused: 'bar-chart', unfocused: 'bar-chart-outline' },
  },
  {
    name: 'settings',
    route: 'settings',
    icon: { focused: 'settings', unfocused: 'settings-outline' },
  },
];

export function FloatingTabBar({ state, navigation, insets }: BottomTabBarProps) {
  const router = useRouter();
  const bottomPadding = Math.max(insets?.bottom ?? 0, FLOATING_TAB_BAR_BOTTOM);

  useEffect(() => {
    onboardingTargetRegistry.registerAction('add-button', () => {
      router.push('/(screens)/add-task');
    });
    return () => onboardingTargetRegistry.unregisterAction('add-button');
  }, [router]);

  return (
    <FloatingBar
      height={FLOATING_TAB_BAR_HEIGHT}
      maxWidth="85%"
      borderRadius={32}
      containerPaddingHorizontal={8}
      minBottomPadding={FLOATING_TAB_BAR_BOTTOM}
      bottomPadding={bottomPadding}>
      <TabButton
        icon={TABS[0].icon}
        focused={state.index === 0}
        onPress={() => navigation.navigate(TABS[0].route)}
      />
      <TabButton
        icon={TABS[1].icon}
        focused={state.index === 1}
        onPress={() => navigation.navigate(TABS[1].route)}
      />
      <AddTabButton onPress={() => router.push('/(screens)/add-task')} />
      <OnboardingTarget step="analytics-tab" style={{ flex: 1 }}>
        <TabButton
          icon={TABS[2].icon}
          focused={state.index === 2}
          onPress={() => navigation.navigate(TABS[2].route)}
        />
      </OnboardingTarget>
      <TabButton
        icon={TABS[3].icon}
        focused={state.index === 3}
        onPress={() => navigation.navigate(TABS[3].route)}
      />
    </FloatingBar>
  );
}

function TabButton({
  icon,
  focused,
  onPress,
}: {
  icon: { focused: IoniconName; unfocused: IoniconName };
  focused: boolean;
  onPress: () => void;
}) {
  const iconName = focused ? icon.focused : icon.unfocused;

  return (
    <Pressable onPress={onPress} style={styles.tabButton}>
      <Ionicons name={iconName} size={24} color={focused ? Colors.primary : Colors.textMuted} />
      {focused && <View style={styles.indicator} />}
    </Pressable>
  );
}

const ADD_BUTTON_SIZE = 50;

function AddTabButton({ onPress }: { onPress: () => void }) {
  const circleRef = useRef<View>(null);

  useLayoutEffect(() => {
    if (circleRef.current) onboardingTargetRegistry.register('add-button', circleRef.current);
    return () => onboardingTargetRegistry.unregister('add-button');
  }, []);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.addButtonWrap, pressed && styles.addButtonPressed]}
      accessibilityLabel="Add task">
      <View ref={circleRef} collapsable={false} style={styles.addIconWrap}>
        <Ionicons name="add" size={28} color={Colors.white} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: 'relative',
    flex: 1,
    minWidth: 0,
  },
  indicator: {
    position: 'absolute',
    bottom: -4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  addButtonWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  addButtonPressed: {
    transform: [{ scale: 0.94 }],
  },
  addIconWrap: {
    width: ADD_BUTTON_SIZE,
    height: ADD_BUTTON_SIZE,
    borderRadius: ADD_BUTTON_SIZE / 2,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.primaryLight,
    boxShadow: '0 6px 12px rgba(6, 106, 117, 0.45)',
  },
});

export default FloatingTabBar;
