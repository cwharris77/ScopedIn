/**
 * Custom calendar view for mobile.
 * Month view: full-screen 7×5 grid. Tap a day to enter day view.
 * Day view: task list for selected date with back button to month.
 */

import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { Ionicons } from '@expo/vector-icons';
import { TaskPriorityValueName, type TaskPriorityValue } from '@shared/constants';
import { getEventsForRange } from '@shared/services/calendar/service';
import type { Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toDateKey(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

function priorityName(priority: number | null | undefined): 'low' | 'medium' | 'high' {
  if (priority == null) return 'medium';
  const name = TaskPriorityValueName[priority as TaskPriorityValue];
  return (name ?? 'medium') as 'low' | 'medium' | 'high';
}

function sourceLabel(origin: CalendarEvent['origin']): string | null {
  if (origin === 'scopedin') return null;
  if (origin === 'google') return 'Google Cal';
  if (origin === 'outlook') return 'Outlook';
  if (origin === 'apple') return 'Apple';
  return null;
}

const PRIORITY_COLORS = {
  low: Colors.success,
  medium: Colors.warning,
  high: Colors.danger,
} as const;

type CalendarViewProps = {
  tasks: Task[];
  onTaskPress?: (task: Task) => void;
};

export function CalendarView({ tasks, onTaskPress }: CalendarViewProps) {
  const router = useRouter();
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(() => new Date(today));
  const [currentView, setCurrentView] = useState<'month' | 'day'>('month');

  const rangeStart = useMemo(() => new Date(viewYear, viewMonth - 1, 1), [viewYear, viewMonth]);
  const rangeEnd = useMemo(() => new Date(viewYear, viewMonth + 2, 0), [viewYear, viewMonth]);

  const events = useMemo(
    () => getEventsForRange(tasks, rangeStart, rangeEnd),
    [tasks, rangeStart, rangeEnd]
  );

  const eventsByDate = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const evt of events) {
      const key = toDateKey(evt.start);
      const arr = m.get(key) ?? [];
      arr.push(evt);
      m.set(key, arr);
    }
    return m;
  }, [events]);

  const tasksForDate = useCallback(
    (d: Date) => {
      const evts = eventsByDate.get(toDateKey(d)) ?? [];
      return evts
        .map((e) => tasks.find((t) => t.id === e.taskId))
        .filter((t): t is Task => t != null)
        .map((task) => {
          const evt = events.find((e) => e.taskId === task.id)!;
          return { task, event: evt };
        });
    },
    [eventsByDate, events, tasks]
  );

  const selectedTasks = useMemo(() => tasksForDate(selectedDate), [tasksForDate, selectedDate]);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(new Date(viewYear, viewMonth, 1)));
    const end = endOfWeek(endOfMonth(new Date(viewYear, viewMonth, 31)));
    return eachDayOfInterval({ start, end }).slice(0, 35);
  }, [viewYear, viewMonth]);

  const weekRows = useMemo(
    () => Array.from({ length: 5 }, (_, i) => monthDays.slice(i * 7, i * 7 + 7)),
    [monthDays]
  );

  const handlePrev = useCallback(() => {
    if (currentView === 'month') {
      const d = subMonths(new Date(viewYear, viewMonth, 1), 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    } else {
      const next = subDays(selectedDate, 1);
      setSelectedDate(next);
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    }
  }, [currentView, viewYear, viewMonth, selectedDate]);

  const handleNext = useCallback(() => {
    if (currentView === 'month') {
      const d = addMonths(new Date(viewYear, viewMonth, 1), 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    } else {
      const next = addDays(selectedDate, 1);
      setSelectedDate(next);
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    }
  }, [currentView, viewYear, viewMonth, selectedDate]);

  const handleToday = useCallback(() => {
    setSelectedDate(new Date(today));
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  }, [today]);

  const handleDaySelect = useCallback(
    (d: Date) => {
      setSelectedDate(d);
      const isOther = !isSameMonth(d, new Date(viewYear, viewMonth, 1));
      if (isOther) {
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
      }
      setCurrentView('day');
    },
    [viewYear, viewMonth]
  );

  const handleBackToMonth = useCallback(() => {
    setCurrentView('month');
  }, []);

  // Swipe left → next month, swipe right → prev month.
  // Only activate when horizontal movement is dominant to avoid eating vertical scrolls.
  const swipeHandlersRef = useRef({ handleNext, handlePrev });
  swipeHandlersRef.current = { handleNext, handlePrev };

  const monthSwipePan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) =>
          Math.abs(gs.dx) > Math.abs(gs.dy) && Math.abs(gs.dx) > 12,
        onPanResponderRelease: (_, gs) => {
          if (gs.dx < -48) swipeHandlersRef.current.handleNext();
          else if (gs.dx > 48) swipeHandlersRef.current.handlePrev();
        },
      }),
    []
  );

  const handleTaskPress = useCallback(
    (task: Task) => {
      if (onTaskPress) {
        onTaskPress(task);
      } else {
        router.push(
          `/edit-task?id=${task.id}&name=${encodeURIComponent(task.name)}&priority=${task.priority}`
        );
      }
    },
    [onTaskPress, router]
  );

  const toolbarLabel =
    currentView === 'month'
      ? `${MONTHS[viewMonth]} ${viewYear}`
      : `${DAYS_FULL[selectedDate.getDay()]}, ${MONTHS[selectedDate.getMonth()]} ${selectedDate.getDate()}`;

  // Cell sizing: fill screen width with 7 columns; cap height at 1.6× width so cells
  // stay balanced rather than becoming tall portrait rectangles on large screens.
  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
  const cellW = screenWidth / 7;
  const maxCellH = Math.round(cellW * 1.6);
  const availableH = screenHeight - 47 - 80 - 48 - 28 - PAGE_BOTTOM_PADDING;
  const cellH = Math.min(Math.round(availableH / 5), maxCellH);
  const gridHeight = 5 * cellH;

  return (
    <View style={styles.container}>
      {/* Toolbar */}
      <View style={styles.toolbar}>
        {currentView === 'day' ? (
          <Pressable
            onPress={handleBackToMonth}
            style={({ pressed }) => [styles.backBtn, pressed && styles.iconBtnPressed]}
            accessibilityLabel="Back to month">
            <Ionicons name="chevron-back" size={22} color={Colors.text} />
          </Pressable>
        ) : null}
        <View style={styles.toolbarNav}>
          <Pressable
            onPress={handlePrev}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            accessibilityLabel="Previous">
            <Text style={styles.iconBtnText}>‹</Text>
          </Pressable>
          <Pressable
            onPress={handleToday}
            style={({ pressed }) => [styles.todayBtn, pressed && styles.todayBtnPressed]}>
            <Text style={styles.todayBtnText}>Today</Text>
          </Pressable>
          <Pressable
            onPress={handleNext}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            accessibilityLabel="Next">
            <Text style={styles.iconBtnText}>›</Text>
          </Pressable>
        </View>
        <Text style={styles.toolbarLabel} numberOfLines={1}>
          {toolbarLabel}
        </Text>
      </View>

      {currentView === 'month' ? (
        // Month view: calendar grid fills all remaining space; pan responder drives swipe nav
        <View style={styles.monthView} {...monthSwipePan.panHandlers}>
          <View style={styles.dowHeader}>
            {DOW.map((d) => (
              <View key={d} style={styles.dowCell}>
                <Text style={styles.dowText}>{d}</Text>
              </View>
            ))}
          </View>
          <View style={[styles.grid, { height: gridHeight }]}>
            {weekRows.map((week, rowIdx) => (
              <View key={rowIdx} style={styles.gridRow}>
                {week.map((d) => {
                  const isOther = !isSameMonth(d, new Date(viewYear, viewMonth, 1));
                  const isSel = isSameDay(d, selectedDate);
                  const dayTasks = tasksForDate(d);
                  return (
                    <Pressable
                      key={d.toISOString()}
                      onPress={() => handleDaySelect(d)}
                      style={({ pressed }) => [
                        styles.dayCell,
                        { height: cellH },
                        isSel && styles.dayCellSelected,
                        isOther && styles.dayCellOther,
                        pressed && styles.dayCellPressed,
                      ]}>
                      <View style={styles.dayNumWrap}>
                        <View
                          style={[
                            styles.dayNum,
                            isToday(d) && styles.dayNumToday,
                            isSel && !isToday(d) && styles.dayNumSelected,
                          ]}>
                          <Text
                            style={[
                              styles.dayNumText,
                              isToday(d) && styles.dayNumTextToday,
                              isSel && !isToday(d) && styles.dayNumTextSelected,
                            ]}>
                            {d.getDate() === 1
                              ? `${format(d, 'MMM')} ${format(d, 'd')}`
                              : format(d, 'd')}
                          </Text>
                        </View>
                      </View>
                      {dayTasks.slice(0, 2).map(({ task, event }) => {
                        const prio = priorityName(task.priority);
                        const isExternal = event.origin !== 'scopedin';
                        return (
                          <Pressable
                            key={task.id}
                            onPress={(e) => {
                              e.stopPropagation();
                              handleTaskPress(task);
                            }}
                            style={[
                              styles.taskPill,
                              { backgroundColor: `${PRIORITY_COLORS[prio]}30` },
                              isExternal && styles.taskPillExternal,
                            ]}>
                            <View
                              style={[styles.pillDot, { backgroundColor: PRIORITY_COLORS[prio] }]}
                            />
                            <Text style={styles.pillText} numberOfLines={1}>
                              {task.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                      {dayTasks.length > 2 && (
                        <Pressable onPress={() => handleDaySelect(d)} style={styles.moreLabel}>
                          <Text style={styles.moreLabelText}>+{dayTasks.length - 2} more</Text>
                        </Pressable>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      ) : (
        // Day view: date header + scrollable task list
        <>
          <View style={styles.dailyHeader}>
            <Text style={[styles.dailyDateBig, isToday(selectedDate) && styles.dailyDateBigToday]}>
              {`${MONTHS[selectedDate.getMonth()]} ${selectedDate.getDate()}, ${selectedDate.getFullYear()}`}
            </Text>
            <Text style={styles.dailyDateSub}>
              {DAYS_FULL[selectedDate.getDay()]}
              {isToday(selectedDate) ? ' — Today' : ''}
            </Text>
          </View>
          <ScrollView
            style={styles.tasksSection}
            contentContainerStyle={styles.tasksContent}
            showsVerticalScrollIndicator={false}>
            {selectedTasks.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No tasks scheduled for this day.</Text>
              </View>
            ) : (
              selectedTasks.map(({ task, event }) => {
                const prio = priorityName(task.priority);
                const source = sourceLabel(event.origin);
                const est = task.estimated_minutes ? minutesToDisplay(task.estimated_minutes) : '—';
                return (
                  <Pressable
                    key={task.id}
                    onPress={() => handleTaskPress(task)}
                    style={({ pressed }) => [styles.taskCard, pressed && styles.taskCardPressed]}>
                    <View
                      style={[styles.taskPriorityBar, { backgroundColor: PRIORITY_COLORS[prio] }]}
                    />
                    <View style={styles.taskBody}>
                      <Text style={styles.taskTitle} numberOfLines={2}>
                        {task.name}
                      </Text>
                      <View style={styles.taskTags}>
                        <View
                          style={[styles.tag, { backgroundColor: `${PRIORITY_COLORS[prio]}25` }]}>
                          <Text style={[styles.tagText, { color: PRIORITY_COLORS[prio] }]}>
                            {prio.charAt(0).toUpperCase() + prio.slice(1)}
                          </Text>
                        </View>
                        {source && (
                          <View style={styles.tagSource}>
                            <Text style={styles.tagSourceText}>{source}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <Text style={styles.taskTime}>~{est}</Text>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    alignSelf: 'stretch',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
  },
  toolbarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: {
    backgroundColor: Colors.backgroundTertiary,
  },
  iconBtnText: {
    fontSize: 18,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  todayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  todayBtnPressed: {
    opacity: 0.8,
  },
  todayBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  toolbarLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  // Month view: fills all space after toolbar
  monthView: {
    flex: 1,
    minHeight: 0,
    alignSelf: 'stretch',
    paddingBottom: PAGE_BOTTOM_PADDING,
  },
  dowHeader: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
  },
  dowCell: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
  },
  dowText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  // Grid: explicit height set via inline style (height: gridHeight)
  grid: {
    flexDirection: 'column',
    alignSelf: 'stretch',
  },
  gridRow: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  // dayCell: flex: 1 gives equal column width; height set via inline style (height: cellH)
  dayCell: {
    flex: 1,
    padding: 3,
    overflow: 'hidden',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: Colors.border,
  },
  dayCellSelected: {
    backgroundColor: `${Colors.primary}18`,
  },
  dayCellOther: {
    opacity: 0.38,
  },
  dayCellPressed: {
    opacity: 0.8,
  },
  dayNumWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayNum: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumToday: {
    backgroundColor: Colors.primary,
  },
  dayNumSelected: {},
  dayNumText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  dayNumTextToday: {
    color: '#fff',
    fontWeight: '700',
  },
  dayNumTextSelected: {
    color: Colors.primaryLight,
    fontWeight: '600',
  },
  taskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 4,
    marginTop: 2,
  },
  taskPillExternal: {
    borderLeftWidth: 2,
    borderLeftColor: Colors.primaryLight,
  },
  pillDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    flexShrink: 0,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '500',
    color: Colors.text,
    flex: 1,
  },
  moreLabel: {
    paddingHorizontal: 4,
    marginTop: 2,
  },
  moreLabelText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  // Day view
  dailyHeader: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
  },
  dailyDateBig: {
    fontSize: 28,
    fontWeight: '300',
    color: Colors.text,
  },
  dailyDateBigToday: {
    color: Colors.primaryLight,
  },
  dailyDateSub: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 3,
  },
  tasksSection: {
    flex: 1,
  },
  tasksContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: PAGE_BOTTOM_PADDING,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 120,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingVertical: 40,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 10,
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
  },
  taskCardPressed: {
    opacity: 0.9,
    borderColor: Colors.primary,
    backgroundColor: `${Colors.primary}10`,
  },
  taskPriorityBar: {
    width: 3,
    borderRadius: 2,
    alignSelf: 'stretch',
    minHeight: 32,
  },
  taskBody: {
    flex: 1,
    minWidth: 0,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.text,
    marginBottom: 5,
  },
  taskTags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  tagSource: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9999,
    backgroundColor: `${Colors.primary}30`,
  },
  tagSourceText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.primaryLight,
  },
  taskTime: {
    fontSize: 11,
    color: Colors.textMuted,
    fontFamily: 'monospace',
  },
});
