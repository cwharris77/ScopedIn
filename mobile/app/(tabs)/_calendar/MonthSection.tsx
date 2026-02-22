/**
 * One month's grid in the calendar - week rows with day cells and event pills.
 */

import { Colors } from '@/constants/colors';
import { eachDayOfInterval, endOfMonth, format, startOfMonth } from 'date-fns';
import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import {
  monthIndexToDate,
  PRIORITY_COLORS,
  priorityName,
  toDateKey,
} from './utils';

export type MonthSectionProps = {
  monthIndex: number;
  todayKey: string;
  selectedDateKey: string;
  tasksForDate: (d: Date) => { task: Task; event: CalendarEvent }[];
  onDaySelect: (d: Date) => void;
  onTaskPress: (task: Task, event: CalendarEvent) => void;
};

export const MonthSection = memo(function MonthSection({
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
  const cells: (Date | null)[] = [
    ...Array.from({ length: startDow }, () => null),
    ...daysInMonth,
  ];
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
              return (
                <View key={`empty-${rowIdx}-${cellIdx}`} style={styles.dayCell} />
              );
            }
            const key = toDateKey(d);
            const isTodayCell = key === todayKey;
            const isSelected = key === selectedDateKey;
            const dayTasks = tasksForDate(d);

            return (
              <Pressable
                key={key}
                onPress={() => onDaySelect(d)}
                style={styles.dayCell}>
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
                      isSelected &&
                        !isTodayCell &&
                        styles.dayNumTextSelected,
                    ]}>
                    {d.getDate()}
                  </Text>
                </View>
                {dayTasks.length > 0 && (
                  <View style={styles.eventPills}>
                    {dayTasks.length > 2 ? (
                      <View style={styles.eventPillCount}>
                        <Text style={styles.eventPillCountText}>
                          {dayTasks.length} Tasks
                        </Text>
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
                              {
                                color: PRIORITY_COLORS[
                                  priorityName(task.priority)
                                ],
                              },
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

const styles = StyleSheet.create({
  monthSection: {
    marginBottom: 24,
  },
  monthSubheading: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textMuted,
    marginBottom: 8,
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
});
