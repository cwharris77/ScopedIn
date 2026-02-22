/**
 * Vertical-scrolling calendar view matching Apple Calendar layout.
 * Sticky header with dynamic month + DOW; day grids scroll past.
 */

import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { Ionicons } from '@expo/vector-icons';
import { TaskPriorityValueName, type TaskPriorityValue } from '@shared/constants';
import { getEventsForRange } from '@shared/services/calendar/service';
import type { Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import { eachDayOfInterval, endOfMonth, format, startOfMonth } from 'date-fns';
import { useRouter } from 'expo-router';
import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const _baseYear = new Date().getFullYear();
const START_YEAR = _baseYear - 10;
const END_YEAR = _baseYear + 10;
const TOTAL_MONTHS = (END_YEAR - START_YEAR + 1) * 12;

function monthIndexToDate(monthIndex: number): Date {
  const year = START_YEAR + Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  return new Date(year, month, 1);
}

function dateToMonthIndex(d: Date): number {
  return (d.getFullYear() - START_YEAR) * 12 + d.getMonth();
}

/** Matches monthSubheading: fontSize 16 (~20 line) + marginBottom 8 */
const SUBHEADING_HEIGHT = 28;
/** Matches weekRow: paddingVertical 10*2 + dayNum 32 + border ~1 */
const WEEK_ROW_HEIGHT = 53;
/** Matches monthSection marginBottom */
const MONTH_SECTION_MARGIN = 24;

function getWeeksInMonth(year: number, month: number): number {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = first.getDay();
  const days = last.getDate();
  const cells = startDow + days;
  return Math.ceil(cells / 7);
}

const monthHeightCache: number[] = [];

function getMonthHeight(monthIndex: number): number {
  if (monthHeightCache[monthIndex] != null) {
    return monthHeightCache[monthIndex];
  }
  const d = monthIndexToDate(monthIndex);
  const weeks = getWeeksInMonth(d.getFullYear(), d.getMonth());
  const h = SUBHEADING_HEIGHT + weeks * WEEK_ROW_HEIGHT + MONTH_SECTION_MARGIN;
  monthHeightCache[monthIndex] = h;
  return h;
}

const offsetCache: number[] = [0];

function getCumulativeOffset(index: number): number {
  if (index <= 0) return 0;
  while (offsetCache.length <= index) {
    const i = offsetCache.length - 1;
    offsetCache.push(offsetCache[i] + getMonthHeight(i));
  }
  return offsetCache[index];
}

function getMonthItemLayout(
  _data: ArrayLike<{ monthIndex: number }> | null | undefined,
  index: number
): { length: number; offset: number; index: number } {
  const offset = getCumulativeOffset(index);
  const length = getMonthHeight(index);
  return { length, offset, index };
}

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

type MonthSectionProps = {
  monthIndex: number;
  todayKey: string;
  selectedDateKey: string;
  tasksForDate: (d: Date) => { task: Task; event: CalendarEvent }[];
  onDaySelect: (d: Date) => void;
  onTaskPress: (task: Task, event: CalendarEvent) => void;
};

const MonthSection = memo(function MonthSection({
  monthIndex,
  todayKey,
  selectedDateKey,
  tasksForDate,
  onDaySelect,
  onTaskPress,
}: MonthSectionProps) {
  const monthStart = monthIndexToDate(monthIndex);
  const isFirstMonth = monthIndex === 0;

  const monthFirst = startOfMonth(monthStart);
  const monthLast = endOfMonth(monthStart);
  const daysInMonth = eachDayOfInterval({ start: monthFirst, end: monthLast });
  const startDow = monthFirst.getDay();
  const cells: (Date | null)[] = [...Array.from({ length: startDow }, () => null), ...daysInMonth];
  const paddedLength = Math.ceil(cells.length / 7) * 7;
  while (cells.length < paddedLength) {
    cells.push(null);
  }
  const weekChunks = Array.from({ length: cells.length / 7 }, (_, i) =>
    cells.slice(i * 7, i * 7 + 7)
  );

  return (
    <View style={styles.monthSection}>
      <Text style={styles.monthSubheading}>{format(monthStart, 'MMM')}</Text>
      {weekChunks.map((week, rowIdx) => (
        <View
          key={rowIdx}
          style={[
            styles.weekRow,
            rowIdx === weekChunks.length - 1 && !isFirstMonth && styles.weekRowLast,
          ]}>
          {week.map((d, cellIdx) => {
            if (d == null) {
              return <View key={`empty-${rowIdx}-${cellIdx}`} style={styles.dayCell} />;
            }
            const key = toDateKey(d);
            const isTodayCell = key === todayKey;
            const isSelected = key === selectedDateKey;
            const dayTasks = tasksForDate(d);

            return (
              <Pressable key={key} onPress={() => onDaySelect(d)} style={styles.dayCell}>
                <View
                  style={[
                    styles.dayNum,
                    isTodayCell && styles.dayNumToday,
                    isSelected && !isTodayCell && styles.dayNumSelected,
                  ]}>
                  <Text
                    style={[
                      styles.dayNumText,
                      isTodayCell && styles.dayNumTextToday,
                      isSelected && !isTodayCell && styles.dayNumTextSelected,
                    ]}>
                    {d.getDate()}
                  </Text>
                </View>
                {dayTasks.length > 0 && (
                  <View style={styles.eventPills}>
                    {dayTasks.length > 1 ? (
                      <View style={styles.eventPillCount}>
                        <Text style={styles.eventPillCountText}>{dayTasks.length} Tasks</Text>
                      </View>
                    ) : (
                      dayTasks.map(({ task, event }) => (
                        <Pressable
                          key={task.id}
                          onPress={() => onTaskPress(task, event)}
                          style={[
                            styles.eventPill,
                            {
                              backgroundColor: `${PRIORITY_COLORS[priorityName(task.priority)]}30`,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.eventPillText,
                              { color: PRIORITY_COLORS[priorityName(task.priority)] },
                            ]}
                            numberOfLines={1}>
                            {task.name.slice(0, 8)}
                            {task.name.length > 8 ? '…' : ''}
                          </Text>
                        </Pressable>
                      ))
                    )}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
});

const MONTH_DATA = Array.from({ length: TOTAL_MONTHS }, (_, i) => ({ monthIndex: i }));

export function CalendarView({ tasks, onTaskPress }: CalendarViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<{ monthIndex: number }>>(null);
  const today = useMemo(() => new Date(), []);
  const todayMonthIndex = useMemo(() => dateToMonthIndex(today), [today]);
  const [selectedDate, setSelectedDate] = useState(() => new Date(today));
  const [sheetTask, setSheetTask] = useState<{ task: Task; event: CalendarEvent } | null>(null);
  const [visibleMonthIdx, setVisibleMonthIdx] = useState(todayMonthIndex);
  const [calendarViewMode, setCalendarViewMode] = useState<'month' | 'day'>('month');

  const rangeStart = useMemo(() => new Date(START_YEAR, 0, 1), []);
  const rangeEnd = useMemo(() => endOfMonth(new Date(END_YEAR, 11, 1)), []);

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
        .map((evt) => tasks.find((t) => t.id === evt.taskId))
        .filter((t): t is Task => t != null)
        .map((task) => {
          const evt = events.find((ev) => ev.taskId === task.id)!;
          return { task, event: evt };
        });
    },
    [eventsByDate, events, tasks]
  );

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
      onTaskPress(task);
    } else {
      router.push(
        `/edit-task?id=${task.id}&name=${encodeURIComponent(task.name)}&priority=${task.priority ?? 5}`
      );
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
        onDaySelect={handleDaySelect}
        onTaskPress={handleTaskPress}
      />
    ),
    [todayKey, selectedDate, tasksForDate, handleDaySelect, handleTaskPress]
  );

  return (
    <View style={styles.container}>
      {calendarViewMode === 'month' ? (
        <>
          {/* Top bar: year pill + actions */}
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

          {/* Sticky header: dynamic month + DOW */}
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

          {/* Virtualized month list: 10 years back and forward */}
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
        /* Day view: selected date with task list */
        <>
          <View style={styles.dayViewHeader}>
            <Pressable
              onPress={handleBackToMonth}
              style={({ pressed }) => [styles.dayViewBackBtn, pressed && { opacity: 0.7 }]}
              accessibilityLabel="Back to month view">
              <Ionicons name="chevron-back" size={24} color={Colors.text} />
            </Pressable>
            <Text style={styles.dayViewDate}>{format(selectedDate, 'EEEE, MMMM d, yyyy')}</Text>
          </View>
          <ScrollView
            style={styles.dayViewScroll}
            contentContainerStyle={[
              styles.dayViewContent,
              { paddingBottom: PAGE_BOTTOM_PADDING + 80 },
            ]}
            showsVerticalScrollIndicator={false}>
            {selectedDayTasks.length === 0 ? (
              <View style={styles.dayViewEmpty}>
                <Text style={styles.dayViewEmptyText}>No tasks for this day</Text>
              </View>
            ) : (
              <>
                {selectedDayTasks.map(({ task, event }) => (
                  <Pressable
                    key={task.id}
                    onPress={() => handleTaskPress(task, event)}
                    style={({ pressed }) => [
                      styles.dayViewTaskCard,
                      pressed && styles.dayViewTaskCardPressed,
                    ]}>
                    <View
                      style={[
                        styles.dayViewTaskPbar,
                        { backgroundColor: PRIORITY_COLORS[priorityName(task.priority)] },
                      ]}
                    />
                    <View style={styles.dayViewTaskBody}>
                      <Text style={styles.dayViewTaskName} numberOfLines={2}>
                        {task.name}
                      </Text>
                      <View style={styles.dayViewTaskMeta}>
                        <View
                          style={[
                            styles.dayViewTaskBadge,
                            priorityName(task.priority) === 'high' && styles.dayViewTaskBadgeHigh,
                            priorityName(task.priority) === 'medium' && styles.dayViewTaskBadgeMed,
                            priorityName(task.priority) === 'low' && styles.dayViewTaskBadgeLow,
                          ]}>
                          <Text
                            style={[
                              styles.dayViewTaskBadgeText,
                              priorityName(task.priority) === 'high' &&
                                styles.dayViewTaskBadgeTextHigh,
                              priorityName(task.priority) === 'medium' &&
                                styles.dayViewTaskBadgeTextMed,
                              priorityName(task.priority) === 'low' &&
                                styles.dayViewTaskBadgeTextLow,
                            ]}>
                            {priorityName(task.priority)}
                          </Text>
                        </View>
                        {task.estimated_minutes != null && (
                          <Text style={styles.dayViewTaskTime}>
                            {minutesToDisplay(task.estimated_minutes)}
                          </Text>
                        )}
                      </View>
                    </View>
                  </Pressable>
                ))}
              </>
            )}
          </ScrollView>
        </>
      )}

      {/* Task detail sheet */}
      <Modal
        visible={!!sheetTask}
        transparent
        animationType="slide"
        onRequestClose={handleCloseSheet}>
        <Pressable style={styles.sheetOverlay} onPress={handleCloseSheet}>
          <Pressable
            style={[styles.bottomSheet, { paddingBottom: Math.max(16, insets.bottom + 16) }]}
            onPress={() => {}}>
            {sheetTask && (
              <>
                <View style={styles.sheetHandleRow}>
                  <View style={styles.sheetHandle} />
                </View>
                <ScrollView
                  style={styles.sheetScroll}
                  contentContainerStyle={styles.sheetScrollContent}
                  showsVerticalScrollIndicator={false}>
                  <View
                    style={[
                      styles.sheetPbar,
                      { backgroundColor: PRIORITY_COLORS[priorityName(sheetTask.task.priority)] },
                    ]}
                  />
                  <Text style={styles.sheetTitle} numberOfLines={2}>
                    {sheetTask.task.name}
                  </Text>
                  <View style={styles.sheetBadges}>
                    <View
                      style={[
                        styles.sBadge,
                        priorityName(sheetTask.task.priority) === 'high' && styles.sBadgeHigh,
                        priorityName(sheetTask.task.priority) === 'medium' && styles.sBadgeMedium,
                        priorityName(sheetTask.task.priority) === 'low' && styles.sBadgeLow,
                      ]}>
                      <Text
                        style={[
                          styles.sBadgeText,
                          priorityName(sheetTask.task.priority) === 'high' && styles.sBadgeTextHigh,
                          priorityName(sheetTask.task.priority) === 'medium' &&
                            styles.sBadgeTextMedium,
                          priorityName(sheetTask.task.priority) === 'low' && styles.sBadgeTextLow,
                        ]}>
                        {priorityName(sheetTask.task.priority).charAt(0).toUpperCase()}
                        {priorityName(sheetTask.task.priority).slice(1)} priority
                      </Text>
                    </View>
                    <View style={[styles.sBadge, styles.sBadgeSource]}>
                      <Text style={styles.sBadgeSourceText}>
                        {sourceLabel(sheetTask.event.origin)
                          ? `From ${sourceLabel(sheetTask.event.origin)}`
                          : 'ScopedIn'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.sheetSep} />
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetIcon}>📅</Text>
                    <View>
                      <Text style={styles.sheetFieldLabel}>Date</Text>
                      <Text style={styles.sheetFieldVal}>
                        {sheetTask.task.due_date
                          ? format(
                              new Date(sheetTask.task.due_date + 'T12:00:00'),
                              'EEEE, MMMM d, yyyy'
                            )
                          : '—'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.sheetRow}>
                    <Text style={styles.sheetIcon}>⏱</Text>
                    <View>
                      <Text style={styles.sheetFieldLabel}>Estimated</Text>
                      <Text style={styles.sheetFieldVal}>
                        {sheetTask.task.estimated_minutes
                          ? minutesToDisplay(sheetTask.task.estimated_minutes)
                          : '—'}
                      </Text>
                    </View>
                  </View>
                  {sheetTask.task.completion_notes && (
                    <View style={styles.sheetRow}>
                      <Text style={styles.sheetIcon}>📝</Text>
                      <View>
                        <Text style={styles.sheetFieldLabel}>Notes</Text>
                        <Text style={styles.sheetFieldVal}>{sheetTask.task.completion_notes}</Text>
                      </View>
                    </View>
                  )}
                </ScrollView>
                <View style={styles.sheetFooter}>
                  <Pressable
                    onPress={handleOpenTask}
                    style={({ pressed }) => [styles.sheetBtn, pressed && styles.sheetBtnPressed]}>
                    <Text style={styles.sheetBtnText}>Open Task →</Text>
                  </Pressable>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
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
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  actionBtnPressed: {
    backgroundColor: Colors.backgroundSecondary,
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  monthSection: {
    marginBottom: 24,
  },
  monthSubheading: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textMuted,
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
  weekRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  weekRowLast: {
    borderBottomWidth: 0,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
  },
  dayNum: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumToday: {
    backgroundColor: Colors.primary,
  },
  dayNumSelected: {
    backgroundColor: Colors.backgroundTertiary,
  },
  dayNumText: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.text,
  },
  dayNumTextToday: {
    color: '#fff',
    fontWeight: '600',
  },
  dayNumTextSelected: {
    color: Colors.primaryLight,
    fontWeight: '600',
  },
  eventPills: {
    marginTop: 4,
    gap: 4,
    alignItems: 'center',
  },
  eventPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    maxWidth: '100%',
  },
  eventPillText: {
    fontSize: 10,
    fontWeight: '600',
  },
  eventPillCount: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.backgroundTertiary,
  },
  eventPillCountText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  todayBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: Colors.backgroundSecondary,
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
  dayViewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  dayViewBackBtn: {
    padding: 4,
  },
  dayViewDate: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  dayViewScroll: {
    flex: 1,
  },
  dayViewContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  dayViewEmpty: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  dayViewEmptyText: {
    fontSize: 16,
    color: Colors.textMuted,
  },
  dayViewTaskCard: {
    flexDirection: 'row',
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  dayViewTaskCardPressed: {
    opacity: 0.9,
  },
  dayViewTaskPbar: {
    width: 4,
  },
  dayViewTaskBody: {
    flex: 1,
    padding: 16,
  },
  dayViewTaskName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 8,
  },
  dayViewTaskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dayViewTaskBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  dayViewTaskBadgeHigh: {
    backgroundColor: 'rgba(239,68,68,0.2)',
  },
  dayViewTaskBadgeMed: {
    backgroundColor: 'rgba(245,158,11,0.2)',
  },
  dayViewTaskBadgeLow: {
    backgroundColor: 'rgba(16,185,129,0.2)',
  },
  dayViewTaskBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dayViewTaskBadgeTextHigh: {
    color: Colors.danger,
  },
  dayViewTaskBadgeTextMed: {
    color: Colors.warning,
  },
  dayViewTaskBadgeTextLow: {
    color: Colors.success,
  },
  dayViewTaskTime: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  bottomSheet: {
    backgroundColor: Colors.backgroundSecondary,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.border,
    maxHeight: '78%',
  },
  sheetHandleRow: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  sheetScroll: {
    maxHeight: 400,
  },
  sheetScrollContent: {
    paddingHorizontal: 20,
  },
  sheetPbar: {
    height: 3,
    borderRadius: 2,
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 10,
  },
  sheetBadges: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 18,
  },
  sBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  sBadgeHigh: {
    backgroundColor: 'rgba(239,68,68,0.15)',
  },
  sBadgeMedium: {
    backgroundColor: 'rgba(245,158,11,0.15)',
  },
  sBadgeLow: {
    backgroundColor: 'rgba(16,185,129,0.15)',
  },
  sBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  sBadgeTextHigh: {
    color: '#fca5a5',
  },
  sBadgeTextMedium: {
    color: '#fcd34d',
  },
  sBadgeTextLow: {
    color: '#6ee7b7',
  },
  sBadgeSource: {
    backgroundColor: 'rgba(10,157,174,0.15)',
  },
  sBadgeSourceText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primaryLight,
  },
  sheetSep: {
    height: 1,
    backgroundColor: Colors.border,
    marginBottom: 16,
  },
  sheetRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    alignItems: 'flex-start',
  },
  sheetIcon: {
    fontSize: 16,
    width: 20,
    textAlign: 'center',
    opacity: 0.5,
  },
  sheetFieldLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  sheetFieldVal: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  sheetFooter: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  sheetBtn: {
    width: '100%',
    paddingVertical: 15,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    alignItems: 'center',
  },
  sheetBtnPressed: {
    backgroundColor: Colors.primaryLight,
  },
  sheetBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});
