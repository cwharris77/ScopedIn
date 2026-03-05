/**
 * CompletionNotesSheet — bottom sheet for "How did it go?" when finishing a task
 */

import { Colors } from '@/constants/colors';
import type { Task } from '@/lib/supabase';
import { COMPLETION_REASONS } from '@shared/constants/completionReasons';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface CompletionNotesSheetProps {
  task: Task;
  visible: boolean;
  onClose: () => void;
  /** Returns true on success, false on error. Sheet only closes when true. */
  onSubmit: (notes: string | null) => Promise<boolean>;
}

export function CompletionNotesSheet({
  task,
  visible,
  onClose,
  onSubmit,
}: CompletionNotesSheetProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [details, setDetails] = useState('');
  const insets = useSafeAreaInsets();

  const handleToggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDone = async () => {
    const parts: string[] = [];
    if (selected.size > 0) {
      parts.push(Array.from(selected).join(', '));
    }
    if (details.trim()) parts.push(details.trim());
    const notes = parts.length > 0 ? parts.join('. ') : null;
    const ok = await onSubmit(notes);
    if (!ok) return;
    setSelected(new Set());
    setDetails('');
    onClose();
  };

  const handleSkip = async () => {
    const ok = await onSubmit(null);
    if (!ok) return;
    setSelected(new Set());
    setDetails('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={handleSkip}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(24, insets.bottom + 16) }]}
          onPress={() => {}}>
          <View style={styles.handleBar} />
          <View style={styles.header}>
            <Text style={styles.title}>How did it go?</Text>
            <Pressable onPress={handleSkip} hitSlop={12}>
              <Ionicons name="close" size={24} color={Colors.textMuted} />
            </Pressable>
          </View>
          <Text style={styles.taskName} numberOfLines={2}>
            {`"${task.name}"`}
          </Text>
          <ScrollView
            style={styles.chipsScroll}
            contentContainerStyle={styles.chipsContent}
            showsVerticalScrollIndicator={false}>
            {COMPLETION_REASONS.map((r) => (
              <Pressable
                key={r.id}
                style={[styles.chip, selected.has(r.id) && styles.chipSelected]}
                onPress={() => handleToggle(r.id)}>
                <Text style={[styles.chipText, selected.has(r.id) && styles.chipTextSelected]}>
                  {r.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <TextInput
            style={styles.detailsInput}
            placeholder="Add details (optional)"
            placeholderTextColor={Colors.textMuted}
            value={details}
            onChangeText={setDetails}
            multiline
            numberOfLines={2}
          />
          <View style={styles.buttons}>
            <Pressable style={styles.skipButton} onPress={handleSkip}>
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
            <Pressable style={styles.doneButton} onPress={handleDone}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.backgroundCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '80%',
  },
  handleBar: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text,
  },
  taskName: {
    fontSize: 14,
    color: Colors.textMuted,
    marginBottom: 16,
  },
  chipsScroll: {
    maxHeight: 120,
    marginBottom: 16,
  },
  chipsContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  chipTextSelected: {
    color: Colors.white,
    fontWeight: '600',
  },
  detailsInput: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.text,
    minHeight: 64,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
  skipButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  skipText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  doneButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  doneText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
  },
});
