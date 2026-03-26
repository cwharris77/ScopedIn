/**
 * Add Task Screen - Full screen form for creating new tasks
 * Uses native stack presentation for reliable keyboard handling (no KeyboardAvoidingView)
 */

import { DatePicker } from '@/components/DatePicker';
import { PriorityPicker } from '@/components/PriorityPicker';
import { ProjectPicker } from '@/components/ProjectPicker';
import { RecurrencePicker } from '@/components/RecurrencePicker';
import { TagChipPicker } from '@/components/TagChipPicker';
import { TaskFormErrorSummary } from '@/components/TaskFormErrorSummary';
import { Colors } from '@/constants/colors';
import { TASK_STATUS, TaskPriority, TaskPriorityName } from '@/constants/tasks';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTags } from '@/contexts/TagsContext';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import { useTasks } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { TASK_FORM_MOBILE, TASK_FORM_WEB } from '@shared/constants';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { useProfile } from '@shared/hooks/useProfile';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
import type { SuggestTaskResponse } from '@shared/services/llm/service';
import type { TaskFormErrorKey } from '@shared/utils/taskFormErrors';
import {
  addTaskFormSchema,
  formStringsToEstimatedMinutes,
  type RecurrenceInterval,
  type RecurrencePattern,
} from '@shared/validation/taskForm';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Alert,
  InteractionManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { OnboardingTarget } from '@/components/onboarding/OnboardingTarget';
import Popover, { PopoverPlacement } from 'react-native-popover-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { z } from 'zod';

type AddTaskFormValues = z.infer<typeof addTaskFormSchema>;

export default function AddTaskScreen() {
  const router = useRouter();
  const { due_date } = useLocalSearchParams<{ due_date?: string }>();
  const { addTask } = useTasks();
  const { tier } = useProfile();
  const { setTaskTags } = useTaskTags();
  const { projects } = useProjects();
  const { tags } = useTags();

  // priority stays as local state — mobile uses TaskPriorityName (string), schema uses number
  const [priority, setPriority] = useState<TaskPriorityName>('medium');
  const [infoVisible, setInfoVisible] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const sectionYs = useRef({ title: 0, dueDate: 0, duration: 0 });
  const titleInputRef = useRef<TextInput>(null);
  const hoursInputRef = useRef<TextInput>(null);

  const scrollToTaskFormField = useCallback((key: TaskFormErrorKey) => {
    const y =
      key === 'hoursStr'
        ? sectionYs.current.duration
        : key === 'dueDate'
          ? sectionYs.current.dueDate
          : sectionYs.current.title;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
    InteractionManager.runAfterInteractions(() => {
      if (key === 'title') titleInputRef.current?.focus();
      if (key === 'hoursStr') hoursInputRef.current?.focus();
    });
  }, []);

  const { control, handleSubmit, formState, setValue, watch } = useForm<AddTaskFormValues>({
    resolver: zodResolver(addTaskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      hoursStr: '0',
      minutesStr: '0',
      secondsStr: '0',
      projectId: null,
      dueDate: due_date ?? '',
      selectedTagIds: [],
      recurrence_interval: null,
      recurrence_pattern: null,
    },
  });

  const titleValue = watch('title') ?? '';
  const hoursStr = watch('hoursStr') ?? '0';
  const minutesStr = watch('minutesStr') ?? '0';
  const secondsStr = watch('secondsStr') ?? '0';
  const recurrenceInterval = watch('recurrence_interval');
  const recurrencePattern = watch('recurrence_pattern') as RecurrencePattern | null | undefined;
  const dueDate = watch('dueDate') ?? '';
  const dueDateReady = Boolean(dueDate.trim());

  const handleSuggestion = useCallback(
    (s: SuggestTaskResponse) => {
      const hours = Math.floor(s.estimatedMinutes / 60);
      const mins = s.estimatedMinutes % 60;
      setValue('hoursStr', String(hours));
      setValue('minutesStr', String(mins));
      setValue('secondsStr', '0');

      if (s.suggestedProject) {
        const match = (projects ?? []).find((p) => p.name === s.suggestedProject);
        if (match) setValue('projectId', match.id);
      }

      if (s.suggestedTags.length) {
        const matchIds = (tags ?? [])
          .filter((t) => s.suggestedTags.includes(t.name))
          .map((t) => t.id);
        setValue('selectedTagIds', matchIds);
      }
    },
    [setValue, tags, projects]
  );

  const {
    suggest,
    suggestOnTitle,
    isLoading: isSuggesting,
    isRateLimited,
    lastConfidence,
  } = useSuggestTask(supabase, handleSuggestion);

  const handleClose = () => {
    router.back();
  };

  const onSubmit = handleSubmit(async (data) => {
    const totalMinutes = formStringsToEstimatedMinutes(
      data.hoursStr,
      data.minutesStr,
      data.secondsStr ?? '0',
      0
    );

    const { data: taskData, error } = await addTask({
      name: data.title,
      description: data.description?.trim() || null,
      priority: TaskPriority[priority],
      estimated_minutes: totalMinutes,
      status: TASK_STATUS.PENDING,
      project_id: data.projectId ?? null,
      due_date: data.dueDate || null,
      recurrence_interval: data.recurrence_interval ?? null,
      recurrence_pattern: (data.recurrence_pattern as RecurrencePattern | null | undefined) ?? null,
    });

    if (error) {
      Alert.alert('Error', 'Failed to create task');
      return;
    }

    if (taskData && (data.selectedTagIds ?? []).length > 0) {
      await setTaskTags(taskData.id, data.selectedTagIds ?? []);
    }

    posthog.capture(POSTHOG_EVENTS.TASK_CREATED, {
      priority,
      estimated_minutes: totalMinutes,
      has_project: Boolean(data.projectId),
      has_tags: (data.selectedTagIds ?? []).length > 0,
      has_due_date: Boolean(data.dueDate),
    });

    handleClose();
  });

  const isDisabled = isSuggesting || titleValue.trim().length < 3 || isRateLimited;
  const isSubmitting = formState.isSubmitting;

  const h = parseInt(hoursStr) || 0;
  const m = parseInt(minutesStr) || 0;
  const s = parseInt(secondsStr) || 0;
  const isDurationInvalid = h + m / 60 + s / 3600 > 10;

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
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <Text style={styles.requiredLegend}>
            <Text style={styles.requiredLegendMark}>{TASK_FORM_WEB.titleRequiredSuffix}</Text>
            <Text style={styles.requiredLegendRest}> {TASK_FORM_MOBILE.requiredLegendRest}</Text>
          </Text>
          {/* Title Input */}
          <View
            style={styles.inputGroup}
            collapsable={false}
            onLayout={(e) => {
              sectionYs.current.title = e.nativeEvent.layout.y;
            }}>
            <Text style={styles.label}>
              {TASK_FORM_MOBILE.title}{' '}
              <Text style={styles.labelRequiredMark}>{TASK_FORM_WEB.titleRequiredSuffix}</Text>
            </Text>
            <Controller
              control={control}
              name="title"
              render={({ field }) => (
                <OnboardingTarget step="task-title-input">
                  <TextInput
                    ref={(el) => {
                      field.ref(el);
                      titleInputRef.current = el;
                    }}
                    value={field.value}
                    onChangeText={(val) => {
                      field.onChange(val);
                      suggestOnTitle(val);
                    }}
                    placeholder="e.g. Design System Sync"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.textInput}
                    accessibilityLabel="Task title, required"
                  />
                </OnboardingTarget>
              )}
            />
            {formState.errors.title && (
              <Text style={{ color: Colors.danger, fontSize: 12, marginTop: 4 }}>
                {formState.errors.title.message}
              </Text>
            )}
            <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                onPress={() => {
                  if (!isDisabled) {
                    setInfoVisible(false);
                    suggest(titleValue.trim());
                  }
                }}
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
                    {isSuggesting ? 'Suggesting…' : lastConfidence ? 'Re-suggest' : 'AI Suggest'}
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
                  {(isRateLimited || titleValue.trim().length < 3) && (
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
            {lastConfidence && !isSuggesting && (
              <Text style={styles.suggestionHint}>AI suggested · {lastConfidence} confidence</Text>
            )}
            {isSuggesting && <Text style={styles.suggestionHint}>AI suggesting…</Text>}
          </View>

          {/* Description Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{TASK_FORM_MOBILE.description}</Text>
            <Controller
              control={control}
              name="description"
              render={({ field }) => (
                <TextInput
                  value={field.value ?? ''}
                  onChangeText={field.onChange}
                  placeholder={TASK_FORM_MOBILE.descriptionPlaceholder}
                  placeholderTextColor={Colors.textMuted}
                  style={[styles.textInput, styles.textArea]}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  accessibilityLabel="Task description, optional"
                />
              )}
            />
          </View>

          {/* Tags Selection */}
          <View style={styles.inputGroup}>
            <Controller
              control={control}
              name="selectedTagIds"
              render={({ field }) => (
                <TagChipPicker value={field.value ?? []} onChange={field.onChange} label="TAGS" />
              )}
            />
          </View>

          {/* Project Selection */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>PROJECT</Text>
            <Controller
              control={control}
              name="projectId"
              render={({ field }) => (
                <ProjectPicker value={field.value ?? null} onChange={field.onChange} />
              )}
            />
          </View>

          {/* Priority Selection */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>PRIORITY</Text>
            <PriorityPicker value={priority} onChange={setPriority} />
          </View>

          {/* Due Date */}
          <View
            style={styles.inputGroup}
            collapsable={false}
            onLayout={(e) => {
              sectionYs.current.dueDate = e.nativeEvent.layout.y;
            }}>
            <Text style={styles.label}>
              {recurrenceInterval || recurrencePattern
                ? TASK_FORM_MOBILE.dueDate
                : TASK_FORM_MOBILE.dueDateOptional}
            </Text>
            <Controller
              control={control}
              name="dueDate"
              render={({ field }) => (
                <DatePicker
                  value={field.value ?? ''}
                  onChange={(v) => {
                    field.onChange(v);
                    if (!String(v ?? '').trim()) {
                      setValue('recurrence_interval', null);
                      setValue('recurrence_pattern', null);
                    }
                  }}
                />
              )}
            />
            {formState.errors.dueDate && (
              <Text style={{ color: Colors.danger, fontSize: 12, marginTop: 8, marginLeft: 4 }}>
                {formState.errors.dueDate.message}
              </Text>
            )}
          </View>

          {/* Recurrence */}
          <View style={styles.inputGroup}>
            <RecurrencePicker
              value={recurrenceInterval as RecurrenceInterval | null}
              onChange={(v) => setValue('recurrence_interval', v)}
              pattern={recurrencePattern ?? null}
              onPatternChange={(p) => setValue('recurrence_pattern', p as RecurrencePattern | null)}
              tier={tier}
              dueDateReady={dueDateReady}
              onUpgradePress={() =>
                router.push({ pathname: '/(screens)/upgrade', params: { feature: 'recurrence' } })
              }
            />
          </View>

          {/* Duration Input */}
          <View
            style={styles.inputGroup}
            collapsable={false}
            onLayout={(e) => {
              sectionYs.current.duration = e.nativeEvent.layout.y;
            }}>
            <Text style={styles.label}>ESTIMATION</Text>
            <View style={styles.durationContainer}>
              <View style={styles.durationColumn}>
                <Controller
                  control={control}
                  name="hoursStr"
                  render={({ field }) => (
                    <TextInput
                      ref={(el) => {
                        field.ref(el);
                        hoursInputRef.current = el;
                      }}
                      value={field.value === '0' ? '' : field.value}
                      placeholder="0"
                      placeholderTextColor={Colors.textMuted}
                      onChangeText={(v) => field.onChange(v.replace(/\D/g, ''))}
                      onBlur={() =>
                        field.onChange(
                          String(Math.min(10, Math.max(0, parseInt(field.value) || 0)))
                        )
                      }
                      keyboardType="number-pad"
                      style={styles.durationInput}
                      maxLength={2}
                      accessibilityLabel="Estimated hours"
                      underlineColorAndroid="transparent"
                    />
                  )}
                />
                <Text style={styles.durationLabel}>HRS</Text>
              </View>
              <Text style={styles.durationSeparator}>:</Text>
              <View style={styles.durationColumn}>
                <Controller
                  control={control}
                  name="minutesStr"
                  render={({ field }) => (
                    <TextInput
                      value={field.value === '0' ? '' : field.value}
                      placeholder="0"
                      placeholderTextColor={Colors.textMuted}
                      onChangeText={(text) => {
                        const v = text.replace(/\D/g, '');
                        if (v === '' || parseInt(v) <= 59) field.onChange(v);
                      }}
                      onBlur={() => field.onChange(String(parseInt(field.value) || 0))}
                      keyboardType="number-pad"
                      style={styles.durationInput}
                      maxLength={2}
                      accessibilityLabel="Estimated minutes"
                      underlineColorAndroid="transparent"
                    />
                  )}
                />
                <Text style={styles.durationLabel}>MINS</Text>
              </View>
              <Text style={styles.durationSeparator}>:</Text>
              <View style={styles.durationColumn}>
                <Controller
                  control={control}
                  name="secondsStr"
                  render={({ field }) => (
                    <TextInput
                      value={(field.value ?? '0') === '0' ? '' : (field.value ?? '0')}
                      placeholder="0"
                      placeholderTextColor={Colors.textMuted}
                      onChangeText={(text) => {
                        const v = text.replace(/\D/g, '');
                        if (v === '' || parseInt(v) <= 59) field.onChange(v);
                      }}
                      onBlur={() => field.onChange(String(parseInt(field.value ?? '0') || 0))}
                      keyboardType="number-pad"
                      style={styles.durationInput}
                      maxLength={2}
                      accessibilityLabel="Estimated seconds"
                      underlineColorAndroid="transparent"
                    />
                  )}
                />
                <Text style={styles.durationLabel}>SECS</Text>
              </View>
            </View>
          </View>
          {isDurationInvalid && (
            <Text style={[styles.warningText, { color: Colors.danger }]}>
              10 is the max value. Consider breaking this into smaller tasks.
            </Text>
          )}

          <TaskFormErrorSummary
            errors={formState.errors}
            isSubmitted={formState.isSubmitted}
            onGoToField={scrollToTaskFormField}
          />

          {/* Submit Button */}
          <Pressable
            onPress={onSubmit}
            disabled={isSubmitting || isDurationInvalid}
            style={[
              styles.submitButton,
              (isSubmitting || isDurationInvalid) && styles.submitButtonDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={isSubmitting ? 'Creating task…' : 'Create Task'}
            accessibilityState={{
              disabled: isSubmitting || isDurationInvalid,
            }}>
            <Ionicons name="checkmark-circle" size={24} color={Colors.white} />
            <Text style={styles.submitButtonText}>
              {isSubmitting ? 'Creating…' : 'Create Task'}
            </Text>
          </Pressable>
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
  requiredLegend: {
    marginLeft: 4,
    marginBottom: 20,
    letterSpacing: 0.5,
  },
  requiredLegendMark: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.danger,
  },
  requiredLegendRest: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  suggestionHint: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 6,
    marginLeft: 4,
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
  labelRequiredMark: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.danger,
    letterSpacing: 2,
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
