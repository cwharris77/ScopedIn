import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import React, { useLayoutEffect, useRef } from 'react';
import { View, ViewStyle } from 'react-native';

interface OnboardingTargetProps {
  step: string;
  children: React.ReactNode;
  style?: ViewStyle;
}

export function OnboardingTarget({ step, children, style }: OnboardingTargetProps) {
  const ref = useRef<View>(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    onboardingTargetRegistry.register(step, ref.current);
    return () => onboardingTargetRegistry.unregister(step);
  }, [step]);

  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
