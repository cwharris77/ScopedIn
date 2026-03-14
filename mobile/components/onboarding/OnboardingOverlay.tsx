// mobile/components/onboarding/OnboardingOverlay.tsx
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import { ONBOARDING_STEPS } from '@/constants/onboardingSteps';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { OnboardingTooltip } from './OnboardingTooltip';
import { WelcomeOverlay } from './WelcomeOverlay';
import { CompletionOverlay } from './CompletionOverlay';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const OVERLAY_COLOR = 'rgba(0,0,0,0.75)';
const SPOTLIGHT_PADDING = 8;
const TOOLTIP_WIDTH = 260;
const TOOLTIP_MARGIN = 12;
const TOOLTIP_ESTIMATED_HEIGHT = 130; // generous estimate; adjust if content grows

type TargetLayout = { x: number; y: number; width: number; height: number } | null;

export function OnboardingOverlay() {
  const { stepIndex, isComplete, advance, skip } = useOnboarding();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [targetLayout, setTargetLayout] = useState<TargetLayout>(null);
  // For isAutoAdvance steps: spotlight shows first to orient the user, then dismisses so they
  // can interact with the target. The step itself advances when the underlying action completes.
  const [spotlightDismissed, setSpotlightDismissed] = useState(false);

  const step = ONBOARDING_STEPS[stepIndex];
  const isWelcome = step?.id === 'welcome';
  const isCompletionStep = step?.id === 'complete';
  const hasTarget = step && !isWelcome && !isCompletionStep;

  // Reset spotlight dismissed state when the step changes
  useEffect(() => {
    setSpotlightDismissed(false);
  }, [stepIndex]);

  // Measure target whenever step changes
  useEffect(() => {
    if (isComplete || !hasTarget) {
      setTargetLayout(null);
      return;
    }

    let cancelled = false;
    onboardingTargetRegistry.whenReady(step.id, step.whenReadyTimeoutMs).then(async (ready) => {
      if (cancelled) return;
      if (!ready) {
        advance(); // target never mounted — skip this step
        return;
      }
      // Scroll the target into view (or run any other pre-measure action)
      await onboardingTargetRegistry.runBeforeMeasure(step.id);
      if (cancelled) return;
      // Wait for navigation animations or other deferred rendering
      if (step.delayMs) {
        await new Promise<void>((r) => setTimeout(r, step.delayMs));
        if (cancelled) return;
      }
      onboardingTargetRegistry.measure(step.id).then((layout) => {
        if (!cancelled) setTargetLayout(layout);
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    stepIndex,
    isComplete,
    hasTarget,
    step?.id,
    step?.whenReadyTimeoutMs,
    step?.delayMs,
    advance,
  ]);

  if (isWelcome && !isComplete) return <WelcomeOverlay />;
  if (isCompletionStep && !isComplete) return <CompletionOverlay />;
  if (isComplete) return null;
  if (!targetLayout) return null;

  const { x, y, width, height } = targetLayout;
  // Clamp to screen bounds so cutout Pressable never gets a negative left/top
  const spotX = Math.max(0, x - SPOTLIGHT_PADDING);
  const spotY = Math.max(0, y - SPOTLIGHT_PADDING);
  const spotW = width + (x - spotX) + SPOTLIGHT_PADDING;
  const spotH = height + (y - spotY) + SPOTLIGHT_PADDING;

  // Four rects surrounding the cutout
  const rects = {
    top: { top: 0, left: 0, width: screenWidth, height: spotY },
    bottom: {
      top: spotY + spotH,
      left: 0,
      width: screenWidth,
      height: Math.max(0, screenHeight - spotY - spotH),
    },
    left: { top: spotY, left: 0, width: spotX, height: spotH },
    right: {
      top: spotY,
      left: spotX + spotW,
      width: Math.max(0, screenWidth - spotX - spotW),
      height: spotH,
    },
  };

  // Position tooltip above or below, clamped to safe area on both ends
  const tooltipLeft = Math.max(16, Math.min(x, screenWidth - TOOLTIP_WIDTH - 16));
  const tooltipMaxBottom = screenHeight - insets.bottom - TOOLTIP_MARGIN;
  const tooltipTop =
    step.tooltipPosition === 'above'
      ? Math.max(insets.top + 8, spotY - TOOLTIP_MARGIN - TOOLTIP_ESTIMATED_HEIGHT)
      : Math.min(tooltipMaxBottom - TOOLTIP_ESTIMATED_HEIGHT, spotY + spotH + TOOLTIP_MARGIN);

  const handleCutoutPress = () => {
    advance();
    onboardingTargetRegistry.triggerAction(step.id);
  };

  const spotlightRects = Object.entries(rects).map(([key, rect]) => (
    <View
      key={key}
      pointerEvents="none"
      style={[styles.overlayRect, { backgroundColor: OVERLAY_COLOR }, rect]}
    />
  ));

  const tooltip = (
    <OnboardingTooltip
      copy={step.copy}
      cta={step.cta}
      isHardGated={step.isHardGated}
      hideCta={step.hideCta || (step.isAutoAdvance && !spotlightDismissed)}
      top={tooltipTop}
      left={tooltipLeft}
      width={TOOLTIP_WIDTH}
      onCta={step.isHardGated ? handleCutoutPress : advance}
      onSkip={skip}
    />
  );

  // isAutoAdvance steps (e.g. task-submit): show the spotlight first to orient the user,
  // then dismiss it when they tap the cutout so the underlying input becomes accessible.
  // The step itself still auto-advances when the underlying action completes (e.g. task saved).
  if (step.isAutoAdvance) {
    if (spotlightDismissed) {
      if (step.hideTooltipAfterDismiss) return null;
      // Overlay is out of the way — user can now interact with the target freely.
      // Keep showing the tooltip as a floating hint until the step auto-advances.
      return tooltip;
    }
    return (
      <Modal transparent animationType="fade" visible statusBarTranslucent>
        {spotlightRects}
        {/* Backdrop absorber — tap anywhere outside cutout is blocked */}
        <View style={StyleSheet.absoluteFill} pointerEvents="box-only" />
        {/* Cutout tap dismisses the spotlight so user can interact with the target */}
        <Pressable
          onPress={() => setSpotlightDismissed(true)}
          style={[styles.cutoutPressable, { left: spotX, top: spotY, width: spotW, height: spotH }]}
        />
        {tooltip}
      </Modal>
    );
  }

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      statusBarTranslucent
      onRequestClose={step.isHardGated ? undefined : skip}>
      {/* 1. Spotlight: four dark rects surrounding the cutout — no touch absorption */}
      {spotlightRects}

      {/* 2. Backdrop touch absorber for hard-gated steps — rendered first so cutout Pressable sits above */}
      {step.isHardGated && <View style={StyleSheet.absoluteFill} pointerEvents="box-only" />}

      {/* 3. Cutout Pressable — on top of absorber */}
      {step.isHardGated && (
        <Pressable
          onPress={handleCutoutPress}
          style={[styles.cutoutPressable, { left: spotX, top: spotY, width: spotW, height: spotH }]}
        />
      )}

      {/* 4. Tooltip — topmost */}
      {tooltip}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRect: {
    position: 'absolute',
  },
  cutoutPressable: {
    position: 'absolute',
  },
});
