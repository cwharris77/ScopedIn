/**
 * CollapsibleAllTimeStats — expandable all-time stats below AI Insights
 */

import { Colors } from '@/constants/colors';
import { TASK_STATUS } from '@/constants/tasks';
import { useTasks } from '@/contexts/TasksContext';
import { calculatePerTaskAccuracy } from '@/utils/accuracy';
import { secondsToDisplay } from '@/utils/time';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function CollapsibleAllTimeStats() {
  const { tasks } = useTasks();
  const [expanded, setExpanded] = useState(false);

  const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
  const completedCount = completedTasks.length;
  const totalSeconds = completedTasks.reduce((sum, t) => sum + (t.actual_seconds ?? 0), 0);
  const accuracy = calculatePerTaskAccuracy(completedTasks);

  if (completedCount === 0) return null;

  const summary = `${completedCount} tasks · ${secondsToDisplay(totalSeconds)} · ${accuracy}%`;

  return (
    <View style={styles.card}>
      <Pressable
        style={({ pressed }) => [styles.header, pressed && styles.headerPressed]}
        onPress={() => setExpanded((e) => !e)}>
        <Text style={styles.label}>All-time stats</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summary} numberOfLines={1}>
            {summary}
          </Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={Colors.textMuted}
          />
        </View>
      </Pressable>
      {expanded && (
        <View style={styles.expanded}>
          <View style={styles.statRow}>
            <View style={styles.statCard}>
              <Ionicons name="checkmark-circle-outline" size={20} color={Colors.success} />
              <Text style={styles.statValue}>{completedCount}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="time-outline" size={20} color={Colors.primary} />
              <Text style={styles.statValue}>{secondsToDisplay(totalSeconds)}</Text>
              <Text style={styles.statLabel}>Total Time</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="locate" size={20} color={Colors.warning} />
              <Text style={styles.statValue}>{accuracy}%</Text>
              <Text style={styles.statLabel}>Accuracy</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    gap: 12,
  },
  headerPressed: {
    opacity: 0.8,
  },
  label: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  summaryRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    minWidth: 0,
  },
  summary: {
    fontSize: 14,
    color: Colors.textSecondary,
    flexShrink: 1,
  },
  expanded: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    padding: 16,
    paddingTop: 16,
  },
  statRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    marginTop: 4,
  },
});
