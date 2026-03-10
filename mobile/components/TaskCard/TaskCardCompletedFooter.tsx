/**
 * Completed task footer: variance summary + Reopen button
 */

import { Colors } from '@/constants/colors';
import { formatTime } from '@shared/utils/time';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface TaskCardCompletedFooterProps {
  varianceSeconds: number;
  isOver: boolean;
  onReopen: () => void;
}

function TaskCardCompletedFooterInner({
  varianceSeconds,
  isOver,
  onReopen,
}: TaskCardCompletedFooterProps) {
  const varianceColor = isOver ? Colors.danger : Colors.success;
  const varianceLabel = isOver
    ? `Over by ${formatTime(varianceSeconds * 1000)}`
    : `Efficient: Ahead by ${formatTime(Math.abs(varianceSeconds) * 1000)}`;

  return (
    <View style={styles.completedFooter}>
      <View style={styles.varianceRow}>
        <View style={[styles.varianceDot, { backgroundColor: varianceColor }]} />
        <Text style={[styles.varianceText, { color: varianceColor }]}>{varianceLabel}</Text>
      </View>
      <Pressable onPress={onReopen} style={styles.reopenButton} accessibilityLabel="Reopen task">
        <Ionicons name="refresh-outline" size={18} color={Colors.primary} />
        <Text style={styles.reopenText}>Reopen</Text>
      </Pressable>
    </View>
  );
}

export const TaskCardCompletedFooter = React.memo(TaskCardCompletedFooterInner);

const styles = StyleSheet.create({
  completedFooter: {
    marginTop: 8,
    gap: 12,
  },
  varianceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  varianceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  varianceText: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reopenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
    borderRadius: 12,
    backgroundColor: `${Colors.primary}20`,
  },
  reopenText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primary,
  },
});
