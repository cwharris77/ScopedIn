import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import React, { useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';

interface OnboardingTargetProps {
  step: string;
  children: React.ReactNode;
}

export function OnboardingTarget({ step, children }: OnboardingTargetProps) {
  const ref = useRef<View>(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    onboardingTargetRegistry.register(step, ref.current);
    return () => onboardingTargetRegistry.unregister(step);
  }, [step]);

  return (
    // collapsable={false} required on Android — without it RN may optimize the View away
    // and measureInWindow will fail
    <View ref={ref} collapsable={false}>
      {children}
    </View>
  );
}
