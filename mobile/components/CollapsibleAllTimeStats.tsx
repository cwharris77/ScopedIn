/**
 * CollapsibleAllTimeStats — expandable all-time stats below AI Insights
 */

import { Colors } from '@/constants/colors';
import { TASK_STATUS } from '@/constants/tasks';
import { useTasks } from '@/contexts/TasksContext';
import { calculatePerTaskAccuracy } from '@/utils/accuracy';
import { secondsToDisplay } from '@shared/utils/time';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

export function CollapsibleAllTimeStats() {
  const { tasks } = useTasks();
  const { width } = useWindowDimensions();
  const [expanded, setExpanded] = useState(true);
  const narrow = width < 400;

  const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
  const completedCount = completedTasks.length;
  const totalSeconds = Math.floor(
    completedTasks.reduce(
      (sum, t) => {
        const actual = Number(t.actual_seconds) || 0;
        const estimated = (Number(t.estimated_minutes) || 0) * 60;
        return sum + (actual > 0 ? actual : estimated);
      },
      0
    )
  );
  const accuracy = calculatePerTaskAccuracy(completedTasks);

  if (completedCount === 0) return null;

  return (
    <View style={styles.card}>
      <Pressable
        style={({ pressed }) => [styles.header, pressed && styles.headerPressed]}
        onPress={() => setExpanded((e) => !e)}>
        <View style={styles.headerInner}>
          <Text style={styles.label} numberOfLines={1}>
            All-time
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
          <View style={[styles.statRow, narrow && styles.statRowColumn]}>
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
    padding: 20,
  },
  header: {
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  headerPressed: {
    opacity: 0.8,
  },
  label: {
    fontSize: 14,
    color: Colors.textMuted,
    flexShrink: 0,
  },
  expanded: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 20,
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  statRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statRowColumn: {
    flexDirection: 'column',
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
    flexShrink: 0,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    marginTop: 4,
  },
});
