import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import { ONBOARDING_STEPS } from '@/constants/onboardingSteps';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { CompletionOverlay } from './CompletionOverlay';
import { OnboardingTooltip } from './OnboardingTooltip';
import { WelcomeOverlay } from './WelcomeOverlay';

const OVERLAY_COLOR = 'rgba(0,0,0,0.75)';
const SPOTLIGHT_PADDING = 8;
const TOOLTIP_WIDTH = 260;
const TOOLTIP_MARGIN = 12;
const TOOLTIP_ESTIMATED_HEIGHT = 130;

type TargetLayout = { x: number; y: number; width: number; height: number } | null;

/**
 * Inner component keyed on stepIndex — remounts on each step change so useMountEffect
 * re-runs the measurement without useEffect dependency choreography (react-hooks-policy Rule 5).
 */
function StepSpotlight({
  step,
  advance,
  skip,
}: {
  step: (typeof ONBOARDING_STEPS)[number];
  advance: () => void;
  skip: () => void;
}) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [targetLayout, setTargetLayout] = useState<TargetLayout>(null);

  useMountEffect(() => {
    let cancelled = false;
    onboardingTargetRegistry.whenReady(step.id).then((ready) => {
      if (cancelled) return;
      if (!ready) {
        console.warn('[onboarding] target not ready, skipping step', step.id);
        advance();
        return;
      }
      onboardingTargetRegistry.measure(step.id).then((layout) => {
        if (!cancelled) setTargetLayout(layout);
      });
    });
    return () => {
      cancelled = true;
    };
  });

  if (!targetLayout) return null;

  const { x, y, width, height } = targetLayout;
  const spotX = Math.max(0, x - SPOTLIGHT_PADDING);
  const spotY = Math.max(0, y - SPOTLIGHT_PADDING);
  const spotW = width + (x - spotX) + SPOTLIGHT_PADDING;
  const spotH = height + (y - spotY) + SPOTLIGHT_PADDING;

  const rects = {
    top: { top: 0, left: 0, width: screenWidth, height: spotY },
    bottom: {
      top: spotY + spotH,
      left: 0,
      width: screenWidth,
      height: screenHeight - spotY - spotH,
    },
    left: { top: spotY, left: 0, width: spotX, height: spotH },
    right: {
      top: spotY,
      left: spotX + spotW,
      width: screenWidth - spotX - spotW,
      height: spotH,
    },
  };

  const tooltipLeft = Math.max(16, Math.min(x, screenWidth - TOOLTIP_WIDTH - 16));
  const tooltipTop =
    step.tooltipPosition === 'above'
      ? Math.max(8, spotY - TOOLTIP_MARGIN - TOOLTIP_ESTIMATED_HEIGHT)
      : spotY + spotH + TOOLTIP_MARGIN;

  const handleCutoutPress = () => {
    advance();
    onboardingTargetRegistry.triggerAction(step.id);
  };

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      statusBarTranslucent
      onRequestClose={step.isHardGated ? undefined : skip}>
      {/* 1. Spotlight: four dark rects surrounding the cutout */}
      {Object.entries(rects).map(([key, rect]) => (
        <View
          key={key}
          pointerEvents="none"
          style={[styles.overlayRect, { backgroundColor: OVERLAY_COLOR }, rect]}
        />
      ))}

      {/* 2. Backdrop touch absorber for hard-gated steps */}
      {step.isHardGated && <View style={StyleSheet.absoluteFill} pointerEvents="box-only" />}

      {/* 3. Cutout Pressable — on top of absorber, only for hard-gated steps */}
      {step.isHardGated && (
        <Pressable
          onPress={handleCutoutPress}
          style={[
            styles.cutoutPressable,
            { left: spotX, top: spotY, width: spotW, height: spotH },
          ]}
        />
      )}

      {/* 4. Tooltip — topmost */}
      <OnboardingTooltip
        copy={step.copy}
        cta={step.cta}
        isHardGated={step.isHardGated}
        showCta={step.id !== 'task-title-input'}
        top={tooltipTop}
        left={tooltipLeft}
        width={TOOLTIP_WIDTH}
        onCta={step.isHardGated ? handleCutoutPress : advance}
        onSkip={skip}
      />
    </Modal>
  );
}

export function OnboardingOverlay() {
  const { stepIndex, isComplete, advance, skip } = useOnboarding();

  if (isComplete) return null;

  const step = ONBOARDING_STEPS[stepIndex];
  if (!step) return null;
  if (step.id === 'welcome') return <WelcomeOverlay />;
  if (step.id === 'complete') return <CompletionOverlay />;

  // key={stepIndex} forces StepSpotlight to remount on each step — useMountEffect re-measures
  return <StepSpotlight key={stepIndex} step={step} advance={advance} skip={skip} />;
}

const styles = StyleSheet.create({
  overlayRect: {
    position: 'absolute',
  },
  cutoutPressable: {
    position: 'absolute',
  },
});
