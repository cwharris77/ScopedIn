/**
 * View Task Screen — read-only task detail with start/pause/complete actions
 */

import { CompletionNotesSheet } from '@/components/CompletionNotesSheet';
import { SubtaskList } from '@/components/SubtaskList';
import { TaskTimerFloatingBar } from '@/components/TaskTimerFloatingBar';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { TimeEfficiencyBar } from '@/components/TimeEfficiencyBar';
import { Colors } from '@/constants/colors';
import {
  TASK_STATUS,
  TaskPriorityValueName,
  type TaskPriorityValue,
  type TaskStatus,
} from '@/constants/tasks';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import { useTasks } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { Ionicons } from '@expo/vector-icons';
import { DUE_STATUS_COLORS_HEX } from '@shared/constants/colors';
import { PRIORITY_COLORS_HEX } from '@shared/constants/calendar';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import {
  formatDateShort,
  formatDueUrgency,
  formatSessionForDisplay,
  getCompletionQualityLabel,
  getElapsedSecondsWithNow,
  getTimeToCompletionStory,
} from '@shared/utils/time';
import { useNow } from '@/hooks/useNow';
import { useProfile } from '@shared/hooks/useProfile';
import { useSubtasks } from '@shared/hooks/useSubtasks';
import { useTaskSessions } from '@shared/hooks/useTaskSessions';
import { getTierLimits } from '@shared/utils/tierGating';
import { supabase } from '@/lib/supabase-client';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function EnsureTaskLoaded({
  id,
  ensureTaskLoaded,
}: {
  id: string;
  ensureTaskLoaded: (id: string) => Promise<void>;
}) {
  useMountEffect(() => {
    ensureTaskLoaded(id);
  });
  return (
    <SafeAreaView style={styles.safeArea}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </SafeAreaView>
  );
}

/**
 * Render the read-only task detail screen with controls to start, pause, or complete a task.
 *
 * Displays task metadata (title, project, priority, category, tags, description), time-related
 * information (elapsed time, efficiency bar, completion story/quality), dates, work sessions,
 * and other tasks in the same project. Handles on-demand task loading when an id is provided but
 * the task is not yet available, and exposes actions to start, pause, and complete the task
 * (completion opens a notes sheet). Shows a loading indicator while tasks are loading and a
 * "Task not found" message when no matching task exists.
 *
 * @returns The React element for the task detail screen.
 */
export default function ViewTaskScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    tasks,
    loading: tasksLoading,
    startTask,
    pauseTask,
    completeTask,
    ensureTaskLoaded,
    refetch: refetchTasks,
  } = useTasks();
  const { getTagsForTask } = useTaskTags();
  const { projects } = useProjects();
  const { tier } = useProfile();
  const canFocusMode = getTierLimits(tier).canFocusMode;

  const [showCompletion, setShowCompletion] = useState(false);

  const task = tasks.find((t) => t.id === id);
  const isRunning = task?.status === TASK_STATUS.RUNNING;
  const status = task ? (task.status as TaskStatus) || TASK_STATUS.PENDING : null;
  const isCompleted = status === TASK_STATUS.COMPLETED;

  const now = useNow(isRunning ?? false);
  const elapsedSeconds = task ? getElapsedSecondsWithNow(task, now) : 0;
  const dueUrgency = useMemo(
    () =>
      task
        ? formatDueUrgency(task.due_date, isCompleted ? task.completed_at : null)
        : { text: '—', status: 'none' as const },
    [task, isCompleted]
  );
  const completionStory = useMemo(
    () =>
      task && isRunning
        ? getTimeToCompletionStory(elapsedSeconds, task.estimated_minutes, task.started_at)
        : null,
    [task, isRunning, elapsedSeconds]
  );
  const completionQuality = useMemo(
    () =>
      task && isCompleted
        ? getCompletionQualityLabel(task.actual_seconds || 0, task.estimated_minutes)
        : null,
    [task, isCompleted]
  );
  const siblingTasks = useMemo(
    () =>
      task?.project_id
        ? tasks.filter((t) => t.project_id === task.project_id && t.id !== task.id).slice(0, 8)
        : [],
    [tasks, task?.project_id, task?.id]
  );
  const { sessions } = useTaskSessions(supabase, task?.id ?? null);
  const { subtasks, addSubtask, toggleSubtask, deleteSubtask } = useSubtasks(id ?? null);

  const handleAddSubtask = useCallback(
    async (title: string) => {
      const result = await addSubtask(title);
      if (!result?.error) refetchTasks(true);
    },
    [addSubtask, refetchTasks]
  );
  const handleToggleSubtask = useCallback(
    async (subtaskId: string, completed: boolean) => {
      const { error } = await toggleSubtask(subtaskId, completed);
      if (!error) refetchTasks(true);
    },
    [toggleSubtask, refetchTasks]
  );
  const handleDeleteSubtask = useCallback(
    async (subtaskId: string) => {
      const { error } = await deleteSubtask(subtaskId);
      if (!error) refetchTasks(true);
    },
    [deleteSubtask, refetchTasks]
  );

  const handleStart = useCallback(async () => {
    if (!id || typeof id !== 'string') return;
    const { data } = await startTask(id);
    if (data) {
      posthog.capture(POSTHOG_EVENTS.TASK_STARTED, {
        priority: data.priority ?? null,
        has_project: Boolean(data.project_id),
      });
    }
  }, [startTask, id]);

  const handlePause = useCallback(async () => {
    if (!id || typeof id !== 'string') return;
    const { data } = await pauseTask(id);
    if (data) {
      posthog.capture(POSTHOG_EVENTS.TASK_PAUSED);
    }
  }, [pauseTask, id]);

  const handleCompletionSubmit = useCallback(
    async (notes: string | null): Promise<boolean> => {
      if (!task || !id || typeof id !== 'string') return false;
      const { data, error } = await completeTask(id, {
        completion_notes: notes ?? undefined,
      });
      if (error || !data) {
        Alert.alert('Error', 'Failed to complete task. Please try again.');
        return false;
      }
      posthog.capture(POSTHOG_EVENTS.TASK_COMPLETED, {
        priority: task.priority,
        has_project: Boolean(task.project_id),
        has_completion_notes: Boolean(notes),
      });
      setShowCompletion(false);
      router.back();
      return true;
    },
    [completeTask, id, task, router]
  );

  // When id is set but task not in list and tasks loaded, trigger load on mount (key prevents re-running)
  if (id && typeof id === 'string' && !task && !tasksLoading) {
    return <EnsureTaskLoaded key={id} id={id} ensureTaskLoaded={ensureTaskLoaded} />;
  }

  if (tasksLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  if (!task) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.notFoundContainer}>
          <Text style={styles.notFoundText}>Task not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const tags = getTagsForTask(task.id);
  const project = task.project_id ? projects.find((p) => p.id === task.project_id) : null;
  const priorityName = TaskPriorityValueName[task.priority as TaskPriorityValue] || 'medium';
  const priorityColor = PRIORITY_COLORS_HEX[priorityName as keyof typeof PRIORITY_COLORS_HEX];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Task</Text>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/edit-task',
              params: { id: task.id, name: task.name, priority: task.priority },
            })
          }
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Edit task">
          <Ionicons name="pencil-outline" size={20} color={Colors.text} />
        </Pressable>
      </View>

      {/* Content */}
      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            !isCompleted && { paddingBottom: PAGE_BOTTOM_PADDING },
          ]}>
          {/* Title + priority inline */}
          <View style={styles.titleRow}>
            <Text style={[styles.title, isCompleted && styles.titleCompleted]}>{task.name}</Text>
            <View
              style={[
                styles.priorityBadge,
                { backgroundColor: `${priorityColor}20`, borderColor: `${priorityColor}50` },
              ]}>
              <Text style={[styles.priorityBadgeText, { color: priorityColor }]}>
                {priorityName.charAt(0).toUpperCase() + priorityName.slice(1)} Priority
              </Text>
            </View>
          </View>

          {/* Due date pill — top left under title, always shown */}
          <View style={styles.duePillRow}>
            <View
              style={[
                styles.duePill,
                task.due_date
                  ? {
                      backgroundColor: `${DUE_STATUS_COLORS_HEX[dueUrgency.status] || Colors.textSecondary}20`,
                    }
                  : styles.duePillEmpty,
              ]}>
              <Ionicons
                name="calendar-outline"
                size={14}
                color={
                  task.due_date
                    ? DUE_STATUS_COLORS_HEX[dueUrgency.status] || Colors.textSecondary
                    : Colors.textMuted
                }
              />
              <Text
                style={[
                  styles.duePillText,
                  task.due_date
                    ? { color: DUE_STATUS_COLORS_HEX[dueUrgency.status] || Colors.textSecondary }
                    : styles.duePillTextEmpty,
                ]}
                numberOfLines={1}>
                {task.due_date ? dueUrgency.text : 'No due date'}
              </Text>
            </View>
          </View>

          <View style={styles.headerDivider} />

          {/* Project + Tags — compact single row */}
          {(project || isRunning || tags.length > 0) && (
            <View style={styles.metaSection}>
              <View style={styles.metaRow}>
                {project && (
                  <View
                    style={[
                      styles.metaChip,
                      { backgroundColor: `${project.color || Colors.primary}20` },
                    ]}>
                    <View
                      style={[
                        styles.badgeDot,
                        { backgroundColor: project.color || Colors.primary },
                      ]}
                    />
                    <Text
                      style={[styles.metaChipText, { color: project.color || Colors.primary }]}
                      numberOfLines={1}>
                      {project.name}
                    </Text>
                  </View>
                )}
                {isRunning && (
                  <View style={[styles.metaChip, { backgroundColor: `${Colors.primary}20` }]}>
                    <View style={styles.runningDot} />
                    <Text style={[styles.metaChipText, { color: Colors.primary }]}>Running</Text>
                  </View>
                )}
                {tags.map((tag) => {
                  const color = tag.color || Colors.primary;
                  return (
                    <View
                      key={tag.id}
                      style={[
                        styles.metaChip,
                        { backgroundColor: `${color}20`, borderColor: `${color}50` },
                      ]}>
                      <Text style={[styles.metaChipText, { color }]} numberOfLines={1}>
                        {tag.name}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* Description */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>DESCRIPTION</Text>
            <Text style={[styles.description, !task.description && styles.descriptionPlaceholder]}>
              {task.description || 'No description'}
            </Text>
          </View>

          {/* Time efficiency */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>TIME</Text>
            <View style={styles.timeCard}>
              <TimeEfficiencyBar
                actualSeconds={elapsedSeconds}
                estimatedMinutes={task.estimated_minutes}
                isRunning={isRunning}
              />
              {completionStory ? <Text style={styles.storyText}>{completionStory}</Text> : null}
              {completionQuality ? (
                <Text style={styles.qualityText}>{completionQuality}</Text>
              ) : null}
              {!isCompleted ? (
                <Pressable
                  onPress={() =>
                    canFocusMode
                      ? router.push({ pathname: '/focus-session', params: { id: task.id } })
                      : router.push({ pathname: '/(screens)/upgrade', params: { feature: 'focus' } })
                  }
                  style={styles.focusCta}
                  accessibilityRole="button"
                  accessibilityLabel={
                    canFocusMode ? 'Open focus mode' : 'Upgrade to use focus mode'
                  }>
                  <Ionicons
                    name="timer-outline"
                    size={18}
                    color={canFocusMode ? Colors.primary : Colors.textMuted}
                  />
                  <Text style={[styles.focusCtaText, !canFocusMode && styles.focusCtaTextMuted]}>
                    {canFocusMode ? 'Focus mode' : 'Focus mode · Pro'}
                  </Text>
                  {!canFocusMode ? (
                    <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                  ) : null}
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Check List */}
          <View style={styles.section}>
            <SubtaskList
              subtasks={subtasks}
              onToggle={handleToggleSubtask}
              onDelete={handleDeleteSubtask}
              onAdd={handleAddSubtask}
            />
          </View>

          {/* Dates */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>DATES</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>CREATED</Text>
                <Text style={styles.statValue}>{formatDateShort(task.created_at)}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>LAST UPDATED</Text>
                <Text style={styles.statValue}>{formatDateShort(task.updated_at)}</Text>
              </View>
            </View>
            {isCompleted && task.completed_at && (
              <View style={[styles.statsGrid, { marginTop: 6 }]}>
                <View style={[styles.statCard, { flex: 1 }]}>
                  <Text style={styles.statLabel}>COMPLETED</Text>
                  <Text style={[styles.statValue, { color: Colors.success }]}>
                    {formatDateShort(task.completed_at)}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Completion notes */}
          {isCompleted && task.completion_notes ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>NOTES</Text>
              <View style={styles.descriptionBlock}>
                <Text style={styles.description}>{task.completion_notes}</Text>
              </View>
            </View>
          ) : null}

          {/* Work log */}
          {sessions.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>WORK LOG</Text>
              <View style={styles.siblingsCard}>
                {sessions.map((session, index) => {
                  const isOpen = session.ended_at === null;
                  const { duration, label } = formatSessionForDisplay(
                    session.started_at,
                    session.ended_at,
                    now
                  );
                  const isLast = index === sessions.length - 1;
                  return (
                    <View
                      key={session.id}
                      style={[styles.siblingRow, !isLast && styles.siblingRowBorder]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.siblingName}>{label}</Text>
                        {isOpen && (
                          <Text
                            style={[
                              styles.siblingStatusText,
                              { color: Colors.primary, marginTop: 2 },
                            ]}>
                            In progress
                          </Text>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.siblingStatusText,
                          {
                            color: isOpen ? Colors.primary : Colors.textSecondary,
                            fontVariant: ['tabular-nums'],
                          },
                        ]}>
                        {duration}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* Project siblings */}
          {siblingTasks.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>OTHER TASKS IN PROJECT</Text>
              <View style={styles.siblingsCard}>
                {siblingTasks.map((sibling, index) => {
                  const siblingStatus = sibling.status as TaskStatus;
                  const isLast = index === siblingTasks.length - 1;
                  const statusColor =
                    siblingStatus === TASK_STATUS.COMPLETED
                      ? Colors.success
                      : siblingStatus === TASK_STATUS.RUNNING
                        ? Colors.primary
                        : Colors.textMuted;
                  const statusLabel =
                    siblingStatus === TASK_STATUS.COMPLETED
                      ? 'Done'
                      : siblingStatus === TASK_STATUS.RUNNING
                        ? 'Running'
                        : siblingStatus === TASK_STATUS.PAUSED
                          ? 'Paused'
                          : 'Pending';
                  return (
                    <Pressable
                      key={sibling.id}
                      onPress={() =>
                        router.push({ pathname: '/view-task', params: { id: sibling.id } })
                      }
                      style={[styles.siblingRow, !isLast && styles.siblingRowBorder]}>
                      <Text style={styles.siblingName} numberOfLines={1}>
                        {sibling.name}
                      </Text>
                      <View
                        style={[styles.siblingStatusChip, { backgroundColor: `${statusColor}20` }]}>
                        <Text style={[styles.siblingStatusText, { color: statusColor }]}>
                          {statusLabel}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>
      </View>

      {/* Floating timer bar */}
      {!isCompleted && (
        <TaskTimerFloatingBar
          elapsedSeconds={elapsedSeconds}
          estimatedMinutes={task.estimated_minutes}
          isRunning={isRunning}
          onStart={handleStart}
          onPause={handlePause}
        />
      )}

      <CompletionNotesSheet
        task={task}
        visible={showCompletion}
        onClose={() => setShowCompletion(false)}
        onSubmit={handleCompletionSubmit}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  notFoundContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  notFoundText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iconButton: {
    width: 44,
    height: 44,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 32,
    marginHorizontal: 12,
    overflow: 'hidden',
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 32,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  title: {
    flex: 1,
    fontSize: 28,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.5,
    lineHeight: 34,
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
    color: Colors.textMuted,
  },
  priorityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  priorityBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metaSection: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    maxWidth: 140,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  badgeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  runningDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.primary,
  },
  section: {
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.textMuted,
    letterSpacing: 2,
    marginBottom: 10,
  },
  timeCard: {
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  storyText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
    letterSpacing: 0.2,
  },
  qualityText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  focusCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  focusCtaText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primary,
  },
  focusCtaTextMuted: {
    color: Colors.textSecondary,
  },
  descriptionBlock: {
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  description: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  descriptionPlaceholder: {
    color: Colors.textMuted,
  },
  duePillRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginTop: 8,
    marginBottom: 14,
  },
  duePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  duePillEmpty: {
    backgroundColor: `${Colors.textMuted}20`,
  },
  duePillText: {
    fontSize: 14,
    fontWeight: '700',
  },
  duePillTextEmpty: {
    color: Colors.textMuted,
  },
  headerDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginBottom: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  statCard: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: Colors.border,
  },
  statLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 1,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  siblingsCard: {
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  siblingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  siblingRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  siblingName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  siblingStatusChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  siblingStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
