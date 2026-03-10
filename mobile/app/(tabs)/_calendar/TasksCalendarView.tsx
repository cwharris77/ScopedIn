/**
 * Calendar view for tasks — no sort/filter bar (those are for list view only).
 */

import { CalendarView } from './CalendarView';
import { TasksHeader } from '@/components/TasksHeader';
import type { Project, Task } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import React from 'react';
import { StyleSheet, View } from 'react-native';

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
      <TasksHeader
        activeView="calendar"
        showViewToggle
        onSwitchToList={() => onViewModeChange('list')}
      />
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
  content: {
    flex: 1,
    minHeight: 0,
    alignSelf: 'stretch',
  },
});

export default TasksCalendarView;
