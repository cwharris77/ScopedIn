/**
 * Floating timer bar for task detail — Time Estimate | Start/Pause | Tracked Time
 * Styled like the main tab bar for consistency.
 */

import { FloatingBar } from '@/components/FloatingBar';
import { OnboardingTarget } from '@/components/onboarding/OnboardingTarget';
import { Colors } from '@/constants/colors';
import { FLOATING_TAB_BAR_BOTTOM, FLOATING_TAB_BAR_HEIGHT } from '@/constants/layout';
import { Ionicons } from '@expo/vector-icons';
import { minutesToDisplay, secondsToDisplay } from '@shared/utils/time';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export const TASK_TIMER_BAR_TOTAL_HEIGHT = FLOATING_TAB_BAR_HEIGHT + FLOATING_TAB_BAR_BOTTOM;

interface TaskTimerFloatingBarProps {
  elapsedSeconds: number;
  estimatedMinutes: number | null;
  isRunning: boolean;
  onStart: () => void;
  onPause: () => void;
}

export function TaskTimerFloatingBar({
  elapsedSeconds,
  estimatedMinutes,
  isRunning,
  onStart,
  onPause,
}: TaskTimerFloatingBarProps) {
  const estimateLabel =
    estimatedMinutes && estimatedMinutes > 0 ? minutesToDisplay(estimatedMinutes) : 'No estimate';

  return (
    <OnboardingTarget step="timer-bar">
      <FloatingBar
        height={FLOATING_TAB_BAR_HEIGHT}
        maxWidth={400}
        borderRadius={32}
        containerPaddingHorizontal={20}
        minBottomPadding={FLOATING_TAB_BAR_BOTTOM}
        wrapperStyle={styles.wrapperExtra}>
        <View style={styles.side}>
          <Text style={styles.label}>Estimate</Text>
          <Text style={styles.value} numberOfLines={1}>
            {estimateLabel}
          </Text>
        </View>

        <View style={styles.centerSpacer} pointerEvents="box-none">
          <Pressable
            onPress={isRunning ? onPause : onStart}
            style={({ pressed }) => [styles.centerButtonWrap, pressed && styles.buttonPressed]}
            accessibilityRole="button"
            accessibilityLabel={isRunning ? 'Pause' : 'Start'}>
            <View
              style={[
                styles.centerButtonCircle,
                isRunning ? styles.pauseButton : styles.startButton,
              ]}>
              <View style={!isRunning && styles.playIconNudge}>
                <Ionicons name={isRunning ? 'pause' : 'play'} size={28} color={Colors.white} />
              </View>
            </View>
          </Pressable>
        </View>

        <View style={styles.side}>
          <Text style={styles.label}>Tracked</Text>
          <Text style={[styles.value, isRunning && styles.valueRunning]} numberOfLines={1}>
            {secondsToDisplay(elapsedSeconds)}
          </Text>
        </View>
      </FloatingBar>
    </OnboardingTarget>
  );
}

const styles = StyleSheet.create({
  wrapperExtra: {
    paddingHorizontal: 20,
  },
  side: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 1,
    marginBottom: 2,
  },
  value: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  valueRunning: {
    color: Colors.primary,
  },
  centerSpacer: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerButtonWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  centerButtonCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  playIconNudge: {
    paddingLeft: 2,
  },
  startButton: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryLight,
    boxShadow: '0 6px 12px rgba(6, 106, 117, 0.45)',
  },
  pauseButton: {
    backgroundColor: Colors.warning,
    borderColor: '#fbbf24',
    boxShadow: '0 6px 12px rgba(245, 158, 11, 0.4)',
  },
  buttonPressed: {
    transform: [{ scale: 0.94 }],
  },
});
