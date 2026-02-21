/**
 * WeeklyDigestCard — "Your Week" summary for Analytics tab
 */

import { Colors } from '@/constants/colors';
import { TASK_STATUS } from '@/constants/tasks';
import { useTasks } from '@/contexts/TasksContext';
import { secondsToDisplay } from '@shared/utils/time';
import { getWeeklyDigestStats } from '@shared/utils/weeklyDigest';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export function WeeklyDigestCard() {
  const { tasks } = useTasks();
  const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
  const stats = getWeeklyDigestStats(completedTasks);

  if (stats.taskCount === 0) {
    return (
      <View style={styles.card}>
        <View style={styles.header}>
          <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
          <Text style={styles.title}>Your Week</Text>
        </View>
        <Text style={styles.emptyText}>
          No tasks completed this week. Finish a few to see your digest.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
        <Text style={styles.title}>Your Week</Text>
      </View>
      <Text style={styles.weekLabel}>{stats.weekLabel}</Text>
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <View style={styles.statHeader}>
            <Ionicons name="checkmark-circle-outline" size={16} color={Colors.success} />
            <Text style={styles.statLabel}>Tasks</Text>
          </View>
          <Text style={styles.statValue}>{stats.taskCount}</Text>
        </View>
        <View style={styles.stat}>
          <View style={styles.statHeader}>
            <Ionicons name="locate-outline" size={16} color={Colors.warning} />
            <Text style={styles.statLabel}>Accuracy</Text>
          </View>
          <Text style={styles.statValue}>{stats.accuracy}%</Text>
        </View>
        <View style={styles.stat}>
          <View style={styles.statHeader}>
            <Ionicons name="time-outline" size={16} color={Colors.primary} />
            <Text style={styles.statLabel}>Time</Text>
          </View>
          <Text style={styles.statValue}>{secondsToDisplay(stats.totalSeconds)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 16,
    padding: 12,
    marginBottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  weekLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stat: {
    flex: 1,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
});
