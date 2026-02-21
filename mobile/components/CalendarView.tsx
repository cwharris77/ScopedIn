import { getEventsForRange, getEventSourceColor } from '@shared/services/calendar';
import type { CalendarEvent } from '@shared/types/calendar';
import type { AgendaEntry, AgendaSchedule } from 'react-native-calendars';
import { Agenda } from 'react-native-calendars';
import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import type { Task } from '@shared/types';
import { TaskCard } from './TaskCard';
import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';

type CalendarViewProps = {
  tasks: Task[];
  projectMap: Map<string, { id: string; name: string } | undefined>;
  getTagsForTask: (taskId: string) => { id: string; name: string }[];
  onStartTask: (id: string) => void;
  onPauseTask: (id: string) => void;
  onCompleteClick: (id: string) => void;
  onDeleteTask: (id: string) => void;
};

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function CalendarView({
  tasks,
  projectMap,
  getTagsForTask,
  onStartTask,
  onPauseTask,
  onCompleteClick,
  onDeleteTask,
}: CalendarViewProps) {
  const now = new Date();
  const rangeStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const rangeEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0);

  const events = useMemo(
    () => getEventsForRange(tasks, rangeStart, rangeEnd),
    [tasks, rangeStart, rangeEnd]
  );

  const itemsMap = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const evt of events) {
      const key = toDateString(evt.start);
      const arr = m.get(key) ?? [];
      arr.push(evt);
      m.set(key, arr);
    }
    return m;
  }, [events]);

  const items: AgendaSchedule = useMemo(() => {
    const schedule: AgendaSchedule = {};
    for (const [dateStr, evts] of itemsMap) {
      schedule[dateStr] = evts.map(
        (evt): AgendaEntry & { taskId: string } => ({
          name: evt.title,
          height: 80,
          day: dateStr,
          taskId: evt.taskId!,
        })
      );
    }
    return schedule;
  }, [itemsMap]);

  const renderItem = (reservation: AgendaEntry & { taskId?: string }) => {
    const taskId = reservation.taskId;
    if (!taskId) return null;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return null;

    const evt = events.find((e) => e.taskId === taskId);
    return (
      <View style={styles.itemWrapper}>
        <View
          style={[
            styles.originDot,
            { backgroundColor: evt ? getEventSourceColor(evt) : Colors.primary },
          ]}
        />
        <View style={styles.taskCardContainer}>
          <TaskCard
            task={task}
            project={task.project_id ? projectMap.get(task.project_id) ?? null : null}
            tags={getTagsForTask(task.id)}
            onStart={onStartTask}
            onPause={onPauseTask}
            onComplete={onCompleteClick}
            onDelete={onDeleteTask}
          />
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Agenda
        items={items}
        selected={toDateString(now)}
        renderItem={renderItem}
        theme={{
          backgroundColor: Colors.background,
          calendarBackground: Colors.background,
          selectedDayBackgroundColor: Colors.primary,
          selectedDayTextColor: '#fff',
          todayTextColor: Colors.primary,
          dayTextColor: Colors.text,
          textDisabledColor: Colors.textMuted,
          textSectionTitleColor: Colors.textMuted,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: PAGE_BOTTOM_PADDING,
  },
  itemWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  originDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginRight: 8,
    marginTop: 12,
  },
  taskCardContainer: {
    flex: 1,
  },
});
