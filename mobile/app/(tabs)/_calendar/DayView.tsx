/**
 * Day detail view - selected date with task list.
 */

import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { minutesToDisplay } from '@shared/utils/time';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import {
  getPriorityColor,
  getPriorityName,
} from '@shared/services/calendar/service';

export type DayViewProps = {
  selectedDate: Date;
  tasks: { task: Task; event: CalendarEvent }[];
  onBack: () => void;
  onTaskPress: (task: Task, event: CalendarEvent) => void;
};

export function DayView({
  selectedDate,
  tasks,
  onBack,
  onTaskPress,
}: DayViewProps) {
  return (
    <>
      <View style={styles.header}>
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
          accessibilityLabel="Back to month view">
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.date}>{format(selectedDate, 'EEEE, MMMM d, yyyy')}</Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: PAGE_BOTTOM_PADDING + 80 },
        ]}
        showsVerticalScrollIndicator={false}>
        {tasks.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No tasks for this day</Text>
          </View>
        ) : (
          tasks.map(({ task, event }) => (
            <Pressable
              key={task.id}
              onPress={() => onTaskPress(task, event)}
              style={({ pressed }) => [
                styles.taskCard,
                pressed && styles.taskCardPressed,
              ]}>
              <View
                style={[
                  styles.taskPbar,
                  {
                    backgroundColor: getPriorityColor(task.priority),
                  },
                ]}
              />
              <View style={styles.taskBody}>
                <Text style={styles.taskName} numberOfLines={2}>
                  {task.name}
                </Text>
                <View style={styles.taskMeta}>
                  <View
                    style={[
                      styles.taskBadge,
                      getPriorityName(task.priority) === 'high' &&
                        styles.taskBadgeHigh,
                      getPriorityName(task.priority) === 'medium' &&
                        styles.taskBadgeMed,
                      getPriorityName(task.priority) === 'low' &&
                        styles.taskBadgeLow,
                    ]}>
                    <Text
                      style={[
                        styles.taskBadgeText,
                        getPriorityName(task.priority) === 'high' &&
                          styles.taskBadgeTextHigh,
                        getPriorityName(task.priority) === 'medium' &&
                          styles.taskBadgeTextMed,
                        getPriorityName(task.priority) === 'low' &&
                          styles.taskBadgeTextLow,
                      ]}>
                      {getPriorityName(task.priority)}
                    </Text>
                  </View>
                  {task.estimated_minutes != null && (
                    <Text style={styles.taskTime}>
                      {minutesToDisplay(task.estimated_minutes)}
                    </Text>
                  )}
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    padding: 4,
  },
  date: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 16,
    color: Colors.textMuted,
  },
  taskCard: {
    flexDirection: 'row',
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  taskCardPressed: {
    opacity: 0.9,
  },
  taskPbar: {
    width: 4,
  },
  taskBody: {
    flex: 1,
    padding: 16,
  },
  taskName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 8,
  },
  taskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  taskBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  taskBadgeHigh: {
    backgroundColor: 'rgba(239,68,68,0.2)',
  },
  taskBadgeMed: {
    backgroundColor: 'rgba(245,158,11,0.2)',
  },
  taskBadgeLow: {
    backgroundColor: 'rgba(16,185,129,0.2)',
  },
  taskBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  taskBadgeTextHigh: {
    color: Colors.danger,
  },
  taskBadgeTextMed: {
    color: Colors.warning,
  },
  taskBadgeTextLow: {
    color: Colors.success,
  },
  taskTime: {
    fontSize: 13,
    color: Colors.textMuted,
  },
});
