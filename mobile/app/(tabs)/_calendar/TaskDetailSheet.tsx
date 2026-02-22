/**
 * Bottom sheet modal for task details from the calendar.
 */

import { Colors } from '@/constants/colors';
import { minutesToDisplay } from '@shared/utils/time';
import { format } from 'date-fns';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import {
  getPriorityColor,
  getPriorityName,
  getSourceLabel,
} from '@shared/services/calendar/service';

export type TaskDetailSheetProps = {
  task: Task;
  event: CalendarEvent;
  visible: boolean;
  onClose: () => void;
  onOpenTask: () => void;
  bottomInset: number;
};

export function TaskDetailSheet({
  task,
  event,
  visible,
  onClose,
  onOpenTask,
  bottomInset,
}: TaskDetailSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(16, bottomInset + 16) }]}
          onPress={() => {}}>
          <View style={styles.handleRow}>
            <View style={styles.handle} />
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.pbar,
                { backgroundColor: getPriorityColor(task.priority) },
              ]}
            />
            <Text style={styles.title} numberOfLines={2}>
              {task.name}
            </Text>
            <View style={styles.badges}>
              <View
                style={[
                  styles.badge,
                  getPriorityName(task.priority) === 'high' && styles.badgeHigh,
                  getPriorityName(task.priority) === 'medium' && styles.badgeMedium,
                  getPriorityName(task.priority) === 'low' && styles.badgeLow,
                ]}>
                <Text
                  style={[
                    styles.badgeText,
                    getPriorityName(task.priority) === 'high' &&
                      styles.badgeTextHigh,
                    getPriorityName(task.priority) === 'medium' &&
                      styles.badgeTextMedium,
                    getPriorityName(task.priority) === 'low' && styles.badgeTextLow,
                  ]}>
                  {getPriorityName(task.priority).charAt(0).toUpperCase()}
                  {getPriorityName(task.priority).slice(1)} priority
                </Text>
              </View>
              <View style={[styles.badge, styles.badgeSource]}>
                <Text style={styles.badgeSourceText}>
                  {getSourceLabel(event.origin)
                    ? `From ${getSourceLabel(event.origin)}`
                    : 'ScopedIn'}
                </Text>
              </View>
            </View>
            <View style={styles.sep} />
            <View style={styles.row}>
              <Text style={styles.icon}>📅</Text>
              <View>
                <Text style={styles.fieldLabel}>Date</Text>
                <Text style={styles.fieldVal}>
                  {task.due_date
                    ? format(
                        new Date(task.due_date + 'T12:00:00'),
                        'EEEE, MMMM d, yyyy'
                      )
                    : '—'}
                </Text>
              </View>
            </View>
            <View style={styles.row}>
              <Text style={styles.icon}>⏱</Text>
              <View>
                <Text style={styles.fieldLabel}>Estimated</Text>
                <Text style={styles.fieldVal}>
                  {task.estimated_minutes
                    ? minutesToDisplay(task.estimated_minutes)
                    : '—'}
                </Text>
              </View>
            </View>
            {task.completion_notes && (
              <View style={styles.row}>
                <Text style={styles.icon}>📝</Text>
                <View>
                  <Text style={styles.fieldLabel}>Notes</Text>
                  <Text style={styles.fieldVal}>{task.completion_notes}</Text>
                </View>
              </View>
            )}
          </ScrollView>
          <View style={styles.footer}>
            <Pressable
              onPress={onOpenTask}
              style={({ pressed }) => [
                styles.btn,
                pressed && styles.btnPressed,
              ]}>
              <Text style={styles.btnText}>Open Task →</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    backgroundColor: Colors.backgroundSecondary,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.border,
    maxHeight: '78%',
  },
  handleRow: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  scroll: {
    maxHeight: 400,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  pbar: {
    height: 3,
    borderRadius: 2,
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 10,
  },
  badges: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 18,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  badgeHigh: {
    backgroundColor: 'rgba(239,68,68,0.15)',
  },
  badgeMedium: {
    backgroundColor: 'rgba(245,158,11,0.15)',
  },
  badgeLow: {
    backgroundColor: 'rgba(16,185,129,0.15)',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  badgeTextHigh: {
    color: '#fca5a5',
  },
  badgeTextMedium: {
    color: '#fcd34d',
  },
  badgeTextLow: {
    color: '#6ee7b7',
  },
  badgeSource: {
    backgroundColor: 'rgba(10,157,174,0.15)',
  },
  badgeSourceText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primaryLight,
  },
  sep: {
    height: 1,
    backgroundColor: Colors.border,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    alignItems: 'flex-start',
  },
  icon: {
    fontSize: 16,
    width: 20,
    textAlign: 'center',
    opacity: 0.5,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  fieldVal: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  btn: {
    width: '100%',
    paddingVertical: 15,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnPressed: {
    backgroundColor: Colors.primaryLight,
  },
  btnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});
