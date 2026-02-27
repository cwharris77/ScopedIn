/**
 * Calendar view for tasks — no sort/filter bar (those are for list view only).
 */

import { CalendarView } from './CalendarView';
import { Colors } from '@/constants/colors';
import type { Project, Task } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface TasksCalendarViewProps {
  tasks: Task[];
  projects: Project[];
  colorMode: CalendarEventColorMode;
  onColorModeChange: (mode: CalendarEventColorMode) => void;
  onTaskPress?: (task: Task) => void;
  onViewModeChange: (mode: 'list') => void;
}

export function TasksCalendarView({
  tasks,
  projects,
  colorMode,
  onColorModeChange,
  onTaskPress,
  onViewModeChange,
}: TasksCalendarViewProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={1}>
            Scoped<Text style={styles.titleAccent}>In</Text>
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            MASTER YOUR ESTIMATION
          </Text>
        </View>
        <View style={styles.viewToggle}>
          <Pressable
            onPress={() => {}}
            accessibilityRole="button"
            accessibilityState={{ selected: true }}
            accessibilityLabel="Calendar view"
            style={[styles.toggleButton, styles.toggleActive]}>
            <Ionicons name="calendar-outline" size={22} color="#fff" />
          </Pressable>
          <Pressable
            onPress={() => onViewModeChange('list')}
            accessibilityRole="button"
            accessibilityState={{ selected: false }}
            accessibilityLabel="List view"
            style={styles.toggleButton}>
            <Ionicons name="list-outline" size={22} color={Colors.textMuted} />
          </Pressable>
        </View>
      </View>
      <View style={styles.content}>
        <CalendarView
          tasks={tasks}
          projects={projects}
          colorMode={colorMode}
          onColorModeChange={onColorModeChange}
          onTaskPress={onTaskPress}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    alignSelf: 'stretch',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -1,
  },
  titleAccent: {
    color: Colors.primary,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 10,
    padding: 4,
  },
  toggleButton: {
    padding: 8,
    borderRadius: 8,
  },
  toggleActive: {
    backgroundColor: Colors.primary,
  },
  content: {
    flex: 1,
    minHeight: 0,
    alignSelf: 'stretch',
  },
});

export default TasksCalendarView;
