/**
 * Calendar view: month grid + day detail + task sheet.
 * Composes MonthSection, DayView, and TaskDetailSheet.
 */

import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import type { Task, Project } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import { endOfMonth, format } from 'date-fns';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  InteractionManager,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayView } from './DayView';
import { MonthSection } from './MonthSection';
import { TaskDetailSheet } from './TaskDetailSheet';
import {
  DOW_LABELS,
  dateToMonthIndex,
  END_YEAR,
  getCumulativeOffset,
  getEventsForRange,
  getMonthItemLayout,
  getTasksForDate,
  monthIndexToDate,
  MONTH_DATA,
  START_YEAR,
  toDateKey,
} from '@shared/services/calendar/service';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';

export type CalendarViewProps = {
  tasks: Task[];
  projects?: Project[];
  colorMode?: CalendarEventColorMode;
  onColorModeChange?: (mode: CalendarEventColorMode) => void;
  onTaskPress?: (task: Task) => void;
};

export function CalendarView({
  tasks,
  projects = [],
  colorMode = 'priority',
  onColorModeChange,
  onTaskPress,
}: CalendarViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<{ monthIndex: number }>>(null);
  const today = useMemo(() => new Date(), []);
  const todayMonthIndex = useMemo(() => dateToMonthIndex(today), [today]);
  const [selectedDate, setSelectedDate] = useState(() => new Date(today));
  const [sheetTask, setSheetTask] = useState<{
    task: Task;
    event: CalendarEvent;
  } | null>(null);
  const [visibleMonthIdx, setVisibleMonthIdx] = useState(todayMonthIndex);
  const [calendarViewMode, setCalendarViewMode] = useState<'month' | 'day'>('month');

  const rangeStart = useMemo(() => new Date(START_YEAR, 0, 1), []);
  const rangeEnd = useMemo(() => endOfMonth(new Date(END_YEAR, 11, 1)), []);

  const events = useMemo(
    () => getEventsForRange(tasks, rangeStart, rangeEnd),
    [tasks, rangeStart, rangeEnd]
  );

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, { color: p.color }])),
    [projects]
  );
  const colorOptions = useMemo(() => ({ mode: colorMode, projectMap }), [colorMode, projectMap]);

  const tasksForDate = useCallback((d: Date) => getTasksForDate(tasks, events, d), [tasks, events]);

  const handleDaySelect = useCallback((d: Date) => {
    setSelectedDate(d);
    setCalendarViewMode('day');
  }, []);

  const handleTaskPress = useCallback((task: Task, event: CalendarEvent) => {
    setSheetTask({ task, event });
  }, []);

  const handleOpenTask = useCallback(() => {
    if (!sheetTask) return;
    const { task } = sheetTask;
    setSheetTask(null);
    if (onTaskPress) {
      InteractionManager.runAfterInteractions(() => onTaskPress(task));
    } else {
      InteractionManager.runAfterInteractions(() => {
        router.push(
          `/edit-task?id=${task.id}&name=${encodeURIComponent(task.name)}&priority=${task.priority ?? 5}`
        );
      });
    }
  }, [sheetTask, onTaskPress, router]);

  const handleCloseSheet = useCallback(() => setSheetTask(null), []);

  const displayYear = useMemo(
    () => monthIndexToDate(visibleMonthIdx).getFullYear(),
    [visibleMonthIdx]
  );

  const onViewableItemsChanged = useRef(
    ({
      viewableItems,
    }: {
      viewableItems: { item: { monthIndex: number }; isViewable: boolean }[];
    }) => {
      const first = viewableItems.find((v) => v.isViewable);
      if (first) setVisibleMonthIdx(first.item.monthIndex);
    }
  ).current;
  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 10 }).current;

  const handleTodayPress = useCallback(() => {
    setSelectedDate(new Date(today));
    setVisibleMonthIdx(todayMonthIndex);
    const offset = getCumulativeOffset(todayMonthIndex);
    listRef.current?.scrollToOffset({ offset, animated: true });
  }, [today, todayMonthIndex]);

  const handleBackToMonth = useCallback(() => {
    setCalendarViewMode('month');
  }, []);

  const selectedDayTasks = useMemo(() => tasksForDate(selectedDate), [tasksForDate, selectedDate]);

  const todayKey = toDateKey(today);
  const [isTodayPressed, setIsTodayPressed] = useState(false);

  const renderMonthItem = useCallback(
    ({ item }: ListRenderItemInfo<{ monthIndex: number }>) => (
      <MonthSection
        monthIndex={item.monthIndex}
        todayKey={todayKey}
        selectedDateKey={toDateKey(selectedDate)}
        tasksForDate={tasksForDate}
        colorOptions={colorOptions}
        onDaySelect={handleDaySelect}
        onTaskPress={handleTaskPress}
      />
    ),
    [todayKey, selectedDate, tasksForDate, colorOptions, handleDaySelect, handleTaskPress]
  );

  return (
    <View style={styles.container}>
      {calendarViewMode === 'month' ? (
        <>
          <View style={styles.topBar}>
            <Pressable
              style={({ pressed }) => [styles.yearPill, pressed && styles.yearPillPressed]}
              onPress={() => {}}
              accessibilityLabel={`Year ${displayYear}`}>
              <Text style={styles.yearPillText}>{displayYear}</Text>
            </Pressable>
            <Pressable
              onPress={handleTodayPress}
              onPressIn={() => setIsTodayPressed(true)}
              onPressOut={() => setIsTodayPressed(false)}
              style={[styles.todayBtn, isTodayPressed && styles.todayBtnPressed]}
              accessibilityLabel="Go to today">
              <Text style={styles.todayBtnText}>Today</Text>
            </Pressable>
          </View>
          {onColorModeChange && (
            <View style={styles.colorModeRow}>
              {/* 'origin' color mode reserved for source integrations (e.g. calendar sync) */}
              {(['priority', 'project'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => onColorModeChange(m)}
                  style={[styles.colorModeChip, colorMode === m && styles.colorModeChipActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: colorMode === m }}
                  accessibilityLabel={`Color by ${m}`}>
                  <Text
                    style={[
                      styles.colorModeChipText,
                      colorMode === m && styles.colorModeChipTextActive,
                    ]}>
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.stickyHeader}>
            <Text style={styles.stickyMonthTitle}>
              {format(monthIndexToDate(visibleMonthIdx), 'MMMM')}
            </Text>
            <View style={styles.dowRow}>
              {DOW_LABELS.map((lbl, i) => (
                <View key={i} style={styles.dowCell}>
                  <Text style={styles.dowText}>{lbl}</Text>
                </View>
              ))}
            </View>
          </View>

          <FlatList
            ref={listRef}
            data={MONTH_DATA}
            keyExtractor={(item) => item.monthIndex.toString()}
            renderItem={renderMonthItem}
            style={styles.scrollView}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: PAGE_BOTTOM_PADDING }]}
            showsVerticalScrollIndicator={false}
            initialScrollIndex={todayMonthIndex}
            initialNumToRender={6}
            maxToRenderPerBatch={4}
            windowSize={7}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            getItemLayout={getMonthItemLayout}
          />
        </>
      ) : (
        <DayView
          selectedDate={selectedDate}
          tasks={selectedDayTasks}
          colorOptions={colorOptions}
          colorMode={colorMode}
          onBack={handleBackToMonth}
          onTaskPress={handleTaskPress}
        />
      )}

      {sheetTask && (
        <TaskDetailSheet
          task={sheetTask.task}
          event={sheetTask.event}
          colorOptions={colorOptions}
          colorMode={colorMode}
          visible
          onClose={handleCloseSheet}
          onOpenTask={handleOpenTask}
          bottomInset={insets.bottom}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  yearPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.backgroundSecondary,
  },
  yearPillPressed: {
    opacity: 0.8,
  },
  yearPillText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  todayBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.primary,
    alignSelf: 'flex-start',
  },
  todayBtnPressed: {
    backgroundColor: Colors.backgroundSecondary,
    borderColor: Colors.primaryLight,
  },
  todayBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  colorModeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  colorModeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.backgroundSecondary,
  },
  colorModeChipActive: {
    backgroundColor: Colors.primary,
  },
  colorModeChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  colorModeChipTextActive: {
    color: '#fff',
  },
  stickyHeader: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    backgroundColor: Colors.background,
  },
  stickyMonthTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
  },
  dowRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    paddingVertical: 8,
    marginBottom: 4,
  },
  dowCell: {
    flex: 1,
    alignItems: 'center',
  },
  dowText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
});

export default CalendarView;
