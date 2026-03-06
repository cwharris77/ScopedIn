/**
 * Start/Pause and Finish action buttons for a TaskCard
 */

import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface TaskCardActionsProps {
  isRunning: boolean;
  onStart: () => void;
  onPause: () => void;
  onComplete: () => void;
  /** When true, only show the Finish button (timer controls are elsewhere, e.g. floating bar) */
  hideTimerControls?: boolean;
}

function TaskCardActionsInner({
  isRunning,
  onStart,
  onPause,
  onComplete,
  hideTimerControls,
}: TaskCardActionsProps) {
  return (
    <View style={styles.buttonRow}>
      {!hideTimerControls &&
        (isRunning ? (
          <Pressable onPress={onPause} style={[styles.primaryButton, styles.pauseButton]}>
            <Ionicons name="pause" size={20} color={Colors.white} />
            <Text style={styles.buttonText}>Pause</Text>
          </Pressable>
        ) : (
          <Pressable onPress={onStart} style={[styles.primaryButton, styles.startButton]}>
            <Ionicons name="play" size={20} color={Colors.white} />
            <Text style={styles.buttonText}>Start</Text>
          </Pressable>
        ))}
      <View style={{ flex: 1 }}>
        <Pressable onPress={onComplete}>
          {({ pressed }) => (
            <View style={[styles.completeButton, pressed && styles.completeButtonPressed]}>
              <Ionicons
                name="checkmark-circle-outline"
                size={20}
                color={pressed ? Colors.success : Colors.textSecondary}
              />
              <Text
                style={[styles.completeButtonText, pressed && styles.completeButtonTextPressed]}>
                Finish
              </Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
}

export const TaskCardActions = React.memo(TaskCardActionsInner);

const styles = StyleSheet.create({
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
  },
  startButton: {
    backgroundColor: Colors.primary,
  },
  pauseButton: {
    backgroundColor: Colors.warning,
  },
  buttonText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  completeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.border,
    gap: 8,
  },
  completeButtonPressed: {
    opacity: 0.7,
    borderColor: Colors.success,
  },
  completeButtonText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '800',
  },
  completeButtonTextPressed: {
    color: Colors.success,
  },
});
