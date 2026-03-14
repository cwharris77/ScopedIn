/**
 * Add Task Screen - Full screen form for creating new tasks
 * Uses native stack presentation for reliable keyboard handling (no KeyboardAvoidingView)
 */

import { DatePicker } from '@/components/DatePicker';
import { OnboardingTarget } from '@/components/onboarding/OnboardingTarget';
import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';
import { PriorityPicker } from '@/components/PriorityPicker';
import { ProjectPicker } from '@/components/ProjectPicker';
import { RecurrencePicker } from '@/components/RecurrencePicker';
import { TagChipPicker } from '@/components/TagChipPicker';
import { Colors } from '@/constants/colors';
import { TaskPriority, TaskPriorityName, TASK_STATUS } from '@/constants/tasks';
import {
  addTaskFormSchema,
  formStringsToEstimatedMinutes,
  RecurrenceInterval,
} from '@shared/validation/taskForm';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTags } from '@/contexts/TagsContext';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import { useTasks } from '@/contexts/TasksContext';
import { supabase } from '@/lib/supabase';
import { posthog } from '@/lib/posthog';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
import type { SuggestTaskResponse } from '@shared/services/llm/service';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import Popover, { PopoverPlacement } from 'react-native-popover-view';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AddTaskScreen() {
  const router = useRouter();
  const { due_date } = useLocalSearchParams<{ due_date?: string }>();
  const { addTask } = useTasks();
  const { setTaskTags } = useTaskTags();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [priority, setPriority] = useState<TaskPriorityName>('medium');
  const [expectedHours, setExpectedHours] = useState('0');
  const [expectedMins, setExpectedMins] = useState('0');
  const [expectedSecs, setExpectedSecs] = useState('0');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState<string>(due_date ?? '');
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [infoVisible, setInfoVisible] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);
  const categoriesY = useRef(0);
  const estimationY = useRef(0);
  const submitY = useRef(0);

  // Register scroll-into-view callbacks so the onboarding overlay can position
  // the spotlight correctly for form fields that may be off-screen.
  useEffect(() => {
    const scrollTo = (yRef: React.MutableRefObject<number>) => () =>
      new Promise<void>((resolve) => {
        scrollViewRef.current?.scrollTo({ y: Math.max(0, yRef.current - 80), animated: true });
        setTimeout(resolve, 400);
      });

    onboardingTargetRegistry.registerBeforeMeasure('task-categories', scrollTo(categoriesY));
    onboardingTargetRegistry.registerBeforeMeasure('task-estimation', scrollTo(estimationY));
    onboardingTargetRegistry.registerBeforeMeasure('task-submit', scrollTo(submitY));
    return () => {
      onboardingTargetRegistry.unregisterBeforeMeasure('task-categories');
      onboardingTargetRegistry.unregisterBeforeMeasure('task-estimation');
      onboardingTargetRegistry.unregisterBeforeMeasure('task-submit');
    };
  }, []);

  const { projects } = useProjects();
  const { tags } = useTags();

  const handleSuggestion = useCallback(
    (s: SuggestTaskResponse) => {
      const hours = Math.floor(s.estimatedMinutes / 60);
      const mins = s.estimatedMinutes % 60;
      setExpectedHours(String(hours));
      setExpectedMins(String(mins));
      setExpectedSecs('0');

      if (s.suggestedProject) {
        const match = (projects ?? []).find((p) => p.name === s.suggestedProject);
        if (match) setProjectId(match.id);
      }

      if (s.suggestedTags.length) {
        const matchIds = (tags ?? [])
          .filter((t) => s.suggestedTags.includes(t.name))
          .map((t) => t.id);
        setSelectedTagIds(matchIds);
      }
    },
    [tags, projects]
  );

  const {
    suggest,
    isLoading: isSuggesting,
    isRateLimited,
  } = useSuggestTask(supabase, handleSuggestion);

  const handleClose = () => {
    router.back();
  };

  const handleSubmit = async () => {
    const result = addTaskFormSchema.safeParse({
      title: title.trim(),
      description: description.trim() || '',
      hoursStr: expectedHours,
      minutesStr: expectedMins,
      secondsStr: expectedSecs,
      recurrence_interval: recurrenceInterval,
    });

    if (!result.success) {
      const msg = result.error.issues[0]?.message ?? 'Please fix the form errors.';
      Alert.alert('Error', msg);
      return;
    }

    const totalMinutes = formStringsToEstimatedMinutes(
      expectedHours,
      expectedMins,
      expectedSecs,
      0
    );

    setIsSubmitting(true);
    const { data, error } = await addTask({
      name: title.trim(),
      description: description.trim() || null,
      priority: TaskPriority[priority],
      estimated_minutes: totalMinutes,
      status: TASK_STATUS.PENDING,
      project_id: projectId,
      due_date: dueDate || null,
      recurrence_interval: recurrenceInterval,
    });

    if (error) {
      setIsSubmitting(false);
      Alert.alert('Error', 'Failed to create task');
      return;
    }

    if (data && selectedTagIds.length > 0) {
      await setTaskTags(data.id, selectedTagIds);
    }

    posthog.capture(POSTHOG_EVENTS.TASK_CREATED, {
      priority,
      estimated_minutes: totalMinutes,
      has_project: Boolean(projectId),
      has_tags: selectedTagIds.length > 0,
      has_due_date: Boolean(dueDate),
    });

    setIsSubmitting(false);
    handleClose();
  };

  const isDisabled = isSuggesting || title.trim().length < 3 || isRateLimited;

  useEffect(() => {
    if (isSuggesting) setInfoVisible(false);
  }, [isSuggesting]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={handleClose}
          style={styles.closeButton}
          accessibilityRole="button"
          accessibilityLabel="Close">
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>New Task</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content - ScrollView only; native keyboard handling works on full screens */}
      <View style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          {/* Title Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>TITLE</Text>
            <OnboardingTarget step="task-title-input">
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Design System Sync"
                placeholderTextColor={Colors.textMuted}
                style={styles.textInput}
                accessibilityLabel="Task title"
              />
            </OnboardingTarget>
            <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                onPress={() => !isDisabled && suggest(title.trim())}
                disabled={isDisabled}
                accessibilityState={{ disabled: isDisabled }}
                style={({ pressed }) => ({
                  borderRadius: 999,
                  paddingVertical: 7,
                  paddingHorizontal: 18,
                  borderWidth: 1,
                  borderColor: isDisabled ? Colors.border : Colors.primary + '4D',
                  backgroundColor: isDisabled ? Colors.background : Colors.primary + '1A',
                  opacity: isDisabled ? 0.5 : pressed ? 0.7 : 1,
                })}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {isSuggesting ? (
                    <ActivityIndicator
                      size="small"
                      color={Colors.primary}
                      style={{ width: 14, height: 14 }}
                    />
                  ) : (
                    <Text
                      style={{
                        color: isDisabled ? Colors.textMuted : Colors.primary,
                        fontSize: 13,
                      }}>
                      ✦
                    </Text>
                  )}
                  <Text
                    style={{ color: isDisabled ? Colors.textMuted : Colors.primary, fontSize: 13 }}>
                    {isSuggesting ? 'Suggesting…' : 'AI Suggest'}
                  </Text>
                </View>
              </Pressable>

              {!isSuggesting && (
                <Popover
                  isVisible={infoVisible}
                  onRequestClose={() => setInfoVisible(false)}
                  placement={PopoverPlacement.BOTTOM}
                  popoverStyle={{
                    backgroundColor: Colors.backgroundTertiary,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: Colors.border,
                    padding: 12,
                    width: 220,
                  }}
                  backgroundStyle={{ backgroundColor: 'transparent' }}
                  from={
                    <Pressable
                      onPress={() => setInfoVisible(true)}
                      accessibilityRole="button"
                      accessibilityLabel="About AI Suggest"
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        borderWidth: 1.5,
                        borderColor: Colors.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Text
                        style={{
                          color: Colors.textMuted,
                          fontSize: 13,
                          fontStyle: 'italic',
                          lineHeight: 16,
                        }}>
                        i
                      </Text>
                    </Pressable>
                  }>
                  <Text style={{ color: Colors.textSecondary, fontSize: 12, lineHeight: 18 }}>
                    Uses your task history to suggest an estimate, tags, and project. Fields are
                    editable after.
                  </Text>
                  {(isRateLimited || title.trim().length < 3) && (
                    <>
                      <View
                        style={{ height: 1, backgroundColor: Colors.border, marginVertical: 8 }}
                      />
                      <Text style={{ color: Colors.textMuted, fontSize: 11, lineHeight: 16 }}>
                        {isRateLimited
                          ? "You've hit the hourly limit. Try again later."
                          : 'Enter at least 3 characters to enable.'}
                      </Text>
                    </>
                  )}
                </Popover>
              )}
            </View>
          </View>

          {/* Description Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>DESCRIPTION</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Add details about your task…"
              placeholderTextColor={Colors.textMuted}
              style={[styles.textInput, styles.textArea]}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              accessibilityLabel="Task description"
            />
          </View>

          {/* Tags + Project Selection */}
          <OnboardingTarget
            step="task-categories"
            onLayout={(e) => {
              categoriesY.current = e.nativeEvent.layout.y;
            }}>
            <View>
              <View style={styles.inputGroup}>
                <TagChipPicker value={selectedTagIds} onChange={setSelectedTagIds} label="TAGS" />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>PROJECT</Text>
                <ProjectPicker value={projectId} onChange={setProjectId} />
              </View>
            </View>
          </OnboardingTarget>

          {/* Priority Selection */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>PRIORITY</Text>
            <PriorityPicker value={priority} onChange={setPriority} />
          </View>

          {/* Due Date */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>DUE DATE (OPTIONAL)</Text>
            <DatePicker value={dueDate} onChange={setDueDate} />
          </View>

          {/* Recurrence */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>REPEATS</Text>
            <RecurrencePicker value={recurrenceInterval} onChange={setRecurrenceInterval} />
            {recurrenceInterval && (
              <Text style={styles.helperText}>
                Completing this task will create a new one with the same details and next due date.
              </Text>
            )}
          </View>

          {/* Duration Input */}
          <OnboardingTarget
            step="task-estimation"
            onLayout={(e) => {
              estimationY.current = e.nativeEvent.layout.y;
            }}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>ESTIMATION</Text>
              <View style={styles.durationContainer}>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={expectedHours === '0' ? '' : expectedHours}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(v) => setExpectedHours(v.replace(/\D/g, ''))}
                    onBlur={() =>
                      setExpectedHours(
                        String(Math.min(10, Math.max(0, parseInt(expectedHours) || 0)))
                      )
                    }
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Estimated hours"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>HRS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={expectedMins === '0' ? '' : expectedMins}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(text) => {
                      const v = text.replace(/\D/g, '');
                      if (v === '' || parseInt(v) <= 59) setExpectedMins(v);
                    }}
                    onBlur={() => setExpectedMins(String(parseInt(expectedMins) || 0))}
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Estimated minutes"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>MINS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={expectedSecs === '0' ? '' : expectedSecs}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(text) => {
                      const v = text.replace(/\D/g, '');
                      if (v === '' || parseInt(v) <= 59) setExpectedSecs(v);
                    }}
                    onBlur={() => setExpectedSecs(String(parseInt(expectedSecs) || 0))}
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Estimated seconds"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>SECS</Text>
                </View>
              </View>
            </View>
          </OnboardingTarget>
          {(() => {
            const h = parseInt(expectedHours) || 0;
            const m = parseInt(expectedMins) || 0;
            const s = parseInt(expectedSecs) || 0;
            const totalHours = h + m / 60 + s / 3600;
            return totalHours > 10 ? (
              <Text style={[styles.warningText, { color: Colors.danger }]}>
                10 is the max value. Consider breaking this into smaller tasks.
              </Text>
            ) : null;
          })()}

          {/* Submit Button */}
          <OnboardingTarget
            step="task-submit"
            onLayout={(e) => {
              submitY.current = e.nativeEvent.layout.y;
            }}>
            {(() => {
              const h = parseInt(expectedHours) || 0;
              const m = parseInt(expectedMins) || 0;
              const s = parseInt(expectedSecs) || 0;
              const totalH = h + m / 60 + s / 3600;
              const isDurationInvalid = totalH > 10;
              return (
                <Pressable
                  onPress={handleSubmit}
                  disabled={isSubmitting || isDurationInvalid}
                  style={[
                    styles.submitButton,
                    (isSubmitting || isDurationInvalid) && styles.submitButtonDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={isSubmitting ? 'Creating task…' : 'Initialize Task'}
                  accessibilityState={{
                    disabled: isSubmitting || isDurationInvalid,
                  }}>
                  <Ionicons name="checkmark-circle" size={24} color={Colors.white} />
                  <Text style={styles.submitButtonText}>
                    {isSubmitting ? 'Creating…' : 'Initialize Task'}
                  </Text>
                </Pressable>
              );
            })()}
          </OnboardingTarget>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeButton: {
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
  headerSpacer: {
    width: 44,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundSecondary,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginHorizontal: 12,
    overflow: 'hidden',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  warningText: {
    fontSize: 12,
    marginTop: 8,
    marginLeft: 4,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.textMuted,
    letterSpacing: 2,
    marginBottom: 12,
    marginLeft: 4,
  },
  textInput: {
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  textArea: {
    minHeight: 100,
    paddingTop: 16,
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  durationColumn: {
    flex: 1,
    alignItems: 'center',
  },
  durationInput: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    padding: 12,
    fontSize: 24,
    fontWeight: '900',
    color: Colors.primary,
    textAlign: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  durationLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.textMuted,
    marginTop: 8,
    letterSpacing: 1,
  },
  helperText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 8,
    lineHeight: 18,
  },
  durationSeparator: {
    fontSize: 24,
    fontWeight: '900',
    color: Colors.textMuted,
    marginHorizontal: 8,
    marginBottom: 20,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 8,
    boxShadow: '0 8px 16px rgba(8, 127, 140, 0.3)',
  },
  submitButtonDisabled: {
    backgroundColor: Colors.textMuted,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.white,
  },
});
