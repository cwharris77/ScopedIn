/**
 * Enhanced TaskCard component
 * Ported from web app with mobile brand colors
 */

import { Colors } from '@/constants/colors';
import { TASK_STATUS, TaskStatus } from '@/constants/tasks';
import { Project, Tag, Task } from '@/lib/supabase';
import {
  formatTime,
  getElapsedSeconds,
  minutesToDisplay,
  secondsToDisplay,
} from '@shared/utils/time';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Popover, { PopoverPlacement } from 'react-native-popover-view';

interface TaskCardProps {
  task: Task;
  project?: Project | null;
  tags?: Tag[];
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onComplete: (id: string) => void;
  onReopen: (id: string) => void;
  onDelete: (id: string) => void;
}

export function TaskCard({
  task,
  project,
  tags,
  onStart,
  onPause,
  onComplete,
  onReopen,
  onDelete,
}: TaskCardProps) {
  const router = useRouter();
  const [, setTick] = useState(0);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const status = (task.status as TaskStatus) || TASK_STATUS.PENDING;
  const isRunning = status === TASK_STATUS.RUNNING;
  const isCompleted = status === TASK_STATUS.COMPLETED;
  const isPaused = status === TASK_STATUS.PAUSED;

  // Live timer update - triggers re-render so getElapsedSeconds shows current time
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  // Pulse animation for the play icon only when running
  useEffect(() => {
    if (isRunning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRunning, pulseAnim]);

  const elapsedSeconds = getElapsedSeconds(task);
  const expectedSeconds = (task.estimated_minutes || 0) * 60;
  const variance = elapsedSeconds - expectedSeconds;
  const isOver = variance > 0;

  const handleEdit = () => {
    router.push(`/edit-task?id=${task.id}&name=${task.name}&priority=${task.priority}`);
  };

  function getVarianceColor() {
    if (!isCompleted) return Colors.textMuted;
    return isOver ? Colors.danger : Colors.success;
  }

  return (
    <View style={[styles.container, isCompleted && styles.containerCompleted]}>
      {/* Project color indicator */}
      {project && (
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 16,
            bottom: 16,
            width: 3,
            borderRadius: 2,
            backgroundColor: project.color || Colors.primary,
          }}
        />
      )}

      {/* Header row: Title (tap to edit) + Overflow menu (fixed trailing) — Apple-style */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={handleEdit}
          style={({ pressed }) => [styles.titleWrap, pressed && styles.titlePressed]}
          accessibilityRole="button"
          accessibilityLabel={`Edit task: ${task.name}`}>
          <Text style={[styles.title, isCompleted && styles.titleCompleted]} numberOfLines={2}>
            {task.name}
          </Text>
        </Pressable>
        <View style={styles.overflowWrap}>
          <Popover
            isVisible={overflowOpen}
          onRequestClose={() => setOverflowOpen(false)}
          from={
            <Pressable
              onPress={() => setOverflowOpen(!overflowOpen)}
              style={styles.overflowTrigger}
              accessibilityLabel="Task options"
              accessibilityRole="button"
              accessibilityState={{ expanded: overflowOpen }}>
              <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textMuted} />
            </Pressable>
          }
          placement={PopoverPlacement.BOTTOM}
          popoverStyle={styles.overflowPopover}
          backgroundStyle={styles.overflowBackdrop}>
          <Pressable
            onPress={() => {
              setOverflowOpen(false);
              handleEdit();
            }}
            style={styles.overflowItem}
            accessibilityLabel="Edit task">
            <Ionicons name="pencil-outline" size={18} color={Colors.text} />
            <Text style={styles.overflowItemText}>Edit</Text>
          </Pressable>
          {isCompleted && (
            <Pressable
              onPress={() => {
                setOverflowOpen(false);
                onReopen(task.id);
              }}
              style={styles.overflowItem}
              accessibilityLabel="Reopen task">
              <Ionicons name="refresh-outline" size={18} color={Colors.primary} />
              <Text style={[styles.overflowItemText, { color: Colors.primary }]}>Reopen</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              setOverflowOpen(false);
              onDelete(task.id);
            }}
            style={[styles.overflowItem, styles.overflowItemDanger]}
            accessibilityLabel="Delete task">
            <Ionicons name="trash-outline" size={18} color={Colors.danger} />
            <Text style={[styles.overflowItemText, { color: Colors.danger }]}>Delete</Text>
          </Pressable>
          </Popover>
        </View>
      </View>

      {/* Tags — below title, rounded pill (aligned with web) */}
      {tags && tags.length > 0 && (
        <View style={styles.tagRow}>
          {tags.slice(0, 3).map((tag) => (
            <View
              key={tag.id}
              style={[styles.tagBadge, { backgroundColor: `${tag.color || Colors.textMuted}20` }]}>
              <Text style={[styles.tagText, { color: tag.color || Colors.textMuted }]}>
                {tag.name}
              </Text>
            </View>
          ))}
          {tags.length > 3 && (
            <View style={styles.tagOverflow}>
              <Text style={styles.tagOverflowText}>+{tags.length - 3}</Text>
            </View>
          )}
        </View>
      )}

      {/* Meta row: due date, LIVE/Paused — only when content exists */}
      {(task.due_date || isRunning || isPaused) && (
        <View style={styles.metaRow}>
          {task.due_date && (
            <Text style={styles.dueDate}>
              Due{' '}
              {new Date(task.due_date).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })}
            </Text>
          )}
          {isRunning && (
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          )}
          {isPaused && (
            <View style={styles.pausedBadge}>
              <Text style={styles.pausedText}>Paused</Text>
            </View>
          )}
        </View>
      )}

      {/* Time info grid */}
      <View style={[styles.timeGrid, isRunning && styles.timeGridRunning]}>
        <View style={styles.timeColumn}>
          <Text style={styles.timeLabel}>TARGET</Text>
          <View style={styles.timeRow}>
            <Ionicons name="time-outline" size={14} color={Colors.textSecondary} />
            <Text style={styles.timeValue}>{minutesToDisplay(task.estimated_minutes || 0)}</Text>
          </View>
        </View>
        <View style={styles.timeColumn}>
          <Text style={styles.timeLabel}>ELAPSED</Text>
          <View style={styles.timeRow}>
            {/* Animated play icon - pulses when running */}
            <Animated.View style={isRunning ? { transform: [{ scale: pulseAnim }] } : undefined}>
              <Ionicons
                name={isRunning ? 'play' : 'play-outline'}
                size={isRunning ? 18 : 14}
                color={
                  isRunning ? Colors.primary : isCompleted ? getVarianceColor() : Colors.textMuted
                }
              />
            </Animated.View>
            <Text
              style={[
                styles.elapsedValue,
                isRunning && styles.elapsedRunning,
                isCompleted && { color: getVarianceColor() },
              ]}>
              {secondsToDisplay(elapsedSeconds)}
            </Text>
          </View>
        </View>
      </View>

      {/* Action buttons */}
      {!isCompleted && (
        <View style={styles.buttonRow}>
          {isRunning ? (
            <Pressable
              onPress={() => onPause(task.id)}
              style={[styles.primaryButton, styles.pauseButton]}>
              <Ionicons name="pause" size={20} color={Colors.white} />
              <Text style={styles.buttonText}>Pause</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => onStart(task.id)}
              style={[styles.primaryButton, styles.startButton]}>
              <Ionicons name="play" size={20} color={Colors.white} />
              <Text style={styles.buttonText}>Start</Text>
            </Pressable>
          )}
          <View style={{ flex: 1 }}>
            <Pressable onPress={() => onComplete(task.id)}>
              {({ pressed }) => (
                <View style={[styles.completeButton, pressed && styles.completeButtonPressed]}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={20}
                    color={pressed ? Colors.success : Colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.completeButtonText,
                      pressed && styles.completeButtonTextPressed,
                    ]}>
                    Finish
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
      )}

      {/* Completed variance and Reopen */}
      {isCompleted && (
        <View style={styles.completedFooter}>
          <View style={styles.varianceRow}>
            <View style={[styles.varianceDot, { backgroundColor: getVarianceColor() }]} />
            <Text style={[styles.varianceText, { color: getVarianceColor() }]}>
              {isOver
                ? `Over by ${formatTime(variance * 1000)}`
                : `Efficient: Ahead by ${formatTime(Math.abs(variance) * 1000)}`}
            </Text>
          </View>
          <Pressable
            onPress={() => onReopen(task.id)}
            style={styles.reopenButton}
            accessibilityLabel="Reopen task">
            <Ionicons name="refresh-outline" size={18} color={Colors.primary} />
            <Text style={styles.reopenText}>Reopen</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 24,
    padding: 20,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  containerCompleted: {
    opacity: 0.7,
    borderColor: Colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  overflowWrap: {
    flexShrink: 0,
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.white,
  },
  liveText: {
    color: Colors.white,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  pausedBadge: {
    backgroundColor: `${Colors.warning}20`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pausedText: {
    color: Colors.warning,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  overflowTrigger: {
    padding: 12,
    borderRadius: 12,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overflowPopover: {
    minWidth: 160,
    borderRadius: 12,
    backgroundColor: Colors.backgroundTertiary,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  overflowBackdrop: {
    backgroundColor: 'transparent',
  },
  overflowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  overflowItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  overflowItemDanger: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.5,
  },
  titlePressed: {
    opacity: 0.7,
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
    color: Colors.textMuted,
  },
  dueDate: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  timeGrid: {
    flexDirection: 'row',
    backgroundColor: `${Colors.backgroundSecondary}80`,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  timeGridRunning: {
    backgroundColor: `${Colors.primary}15`,
  },
  timeColumn: {
    flex: 1,
  },
  timeLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.textMuted,
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  elapsedValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  elapsedRunning: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.primary,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
  },
  startButton: {
    backgroundColor: Colors.primary,
  },
  pauseButton: {
    backgroundColor: Colors.warning,
  },
  buttonText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  completeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.border,
    gap: 8,
  },
  completeButtonPressed: {
    opacity: 0.7,
    borderColor: Colors.success,
  },
  completeButtonText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '800',
  },
  completeButtonTextPressed: {
    color: Colors.success,
  },
  completedFooter: {
    marginTop: 8,
    gap: 12,
  },
  varianceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reopenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
    borderRadius: 12,
    backgroundColor: `${Colors.primary}20`,
  },
  reopenText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primary,
  },
  varianceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  varianceText: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  tagBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  tagOverflow: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: `${Colors.textMuted}20`,
  },
  tagOverflowText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
  },
});

export default TaskCard;
