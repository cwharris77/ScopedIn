/**
 * 2×2 info grid: DUE | TARGET, ELAPSED | PRIO
 *
 * Owns the 1-second tick when isRunning so only this component re-renders
 * during live timing, not the entire TaskCard tree.
 */

import { Colors } from '@/constants/colors';
import { TaskPriorityValueName, type TaskPriorityValue } from '@/constants/tasks';
import { Task } from '@shared/types';
import { minutesToDisplay, secondsToDisplay } from '@shared/utils/time';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface TaskCardInfoGridProps {
  task: Task;
  isRunning: boolean;
  isCompleted: boolean;
}

function TaskCardInfoGridInner({ task, isRunning, isCompleted }: TaskCardInfoGridProps) {
  const [now, setNow] = useState(() => Date.now());

  /* eslint-disable-next-line no-restricted-syntax -- setInterval for live elapsed when isRunning; Phase 2: useNow */
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const startedAt = task.started_at;
  const base = task.actual_seconds || 0;
  const elapsedSeconds =
    isRunning && startedAt
      ? base + Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000))
      : base;
  const expectedSeconds = (task.estimated_minutes || 0) * 60;
  const isOver = elapsedSeconds > expectedSeconds;
  const elapsedColor = !isCompleted ? Colors.textMuted : isOver ? Colors.danger : Colors.success;
  const priorityName = TaskPriorityValueName[task.priority as TaskPriorityValue] || 'medium';
  const priorityColor =
    priorityName === 'low'
      ? Colors.lowPriority
      : priorityName === 'high'
        ? Colors.highPriority
        : Colors.mediumPriority;

  return (
    <View style={[styles.infoGrid, isRunning && styles.infoRowRunning]}>
      <View style={styles.infoRow}>
        <View style={styles.infoSegment}>
          <Text style={styles.infoLabel}>DUE</Text>
          <Text style={styles.infoValue} numberOfLines={1}>
            {task.due_date
              ? new Date(task.due_date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })
              : '—'}
          </Text>
        </View>
        <View style={styles.infoDivider} />
        <View style={styles.infoSegment}>
          <Text style={styles.infoLabel}>TARGET</Text>
          <Text style={styles.infoValue} numberOfLines={1}>
            {minutesToDisplay(task.estimated_minutes || 0)}
          </Text>
        </View>
      </View>
      <View style={[styles.infoRow, styles.infoRowSecond]}>
        <View style={styles.infoSegment}>
          <Text style={styles.infoLabel}>ELAPSED</Text>
          <Text
            style={[
              styles.infoValue,
              isRunning && styles.elapsedRunning,
              isCompleted && { color: elapsedColor },
            ]}
            numberOfLines={1}>
            {secondsToDisplay(elapsedSeconds)}
          </Text>
        </View>
        <View style={styles.infoDivider} />
        <View style={styles.infoSegment}>
          <Text style={styles.infoLabel}>PRIO</Text>
          <Text style={[styles.infoValue, { color: priorityColor }]} numberOfLines={1}>
            {priorityName.charAt(0).toUpperCase() + priorityName.slice(1)}
          </Text>
        </View>
      </View>
    </View>
  );
}

export const TaskCardInfoGrid = React.memo(TaskCardInfoGridInner);

const styles = StyleSheet.create({
  infoGrid: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: `${Colors.backgroundSecondary}80`,
    borderRadius: 12,
    marginBottom: 16,
  },
  infoRowRunning: {
    backgroundColor: `${Colors.primary}15`,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
  },
  infoRowSecond: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    marginTop: 8,
    paddingTop: 8,
  },
  infoSegment: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
  },
  infoLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.textMuted,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  elapsedRunning: {
    fontSize: 14,
    fontWeight: '900',
    color: Colors.primary,
  },
  infoDivider: {
    width: 1,
    height: 20,
    backgroundColor: Colors.border,
    marginHorizontal: 4,
    flexShrink: 0,
  },
});
