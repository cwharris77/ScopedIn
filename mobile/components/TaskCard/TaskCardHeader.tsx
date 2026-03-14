/**
 * TaskCard header: title + overflow menu (View / Edit / Reopen / Delete)
 */

import { Colors } from '@/constants/colors';
import { Task } from '@shared/types';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Popover, { PopoverPlacement } from 'react-native-popover-view';

interface TaskCardHeaderProps {
  task: Task;
  isCompleted: boolean;
  onReopen: () => void;
  onDelete: (id: string) => void;
}

function TaskCardHeaderInner({ task, isCompleted, onReopen, onDelete }: TaskCardHeaderProps) {
  const router = useRouter();
  const [overflowOpen, setOverflowOpen] = useState(false);
  const pendingDeleteRef = useRef<string | null>(null);

  const handleView = () => {
    router.push(`/view-task?id=${task.id}`);
  };

  const handleEdit = () => {
    router.push(`/edit-task?id=${task.id}&name=${task.name}&priority=${task.priority}`);
  };

  return (
    <View style={styles.headerRow}>
      <View style={styles.titleWrap}>
        <Text
          style={[styles.title, isCompleted && styles.titleCompleted]}
          numberOfLines={1}
          ellipsizeMode="tail">
          {task.name}
        </Text>
        {task.subtask_count > 0 && (
          <View style={styles.subtaskBadge}>
            <Ionicons name="checkmark-done-outline" size={12} color={Colors.textMuted} />
            <Text style={styles.subtaskText}>
              {task.subtask_completed_count}/{task.subtask_count}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.overflowWrap}>
        <Popover
          isVisible={overflowOpen}
          onRequestClose={() => {
            pendingDeleteRef.current = null;
            setOverflowOpen(false);
          }}
          onCloseComplete={() => {
            const id = pendingDeleteRef.current;
            pendingDeleteRef.current = null;
            if (id) onDelete(id);
          }}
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
              handleView();
            }}
            style={styles.overflowItem}
            accessibilityLabel="View task">
            <Ionicons name="eye-outline" size={18} color={Colors.text} />
            <Text style={styles.overflowItemText}>View</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              pendingDeleteRef.current = null;
              setOverflowOpen(false);
              handleEdit();
            }}
            style={[styles.overflowItem, styles.overflowItemBordered]}
            accessibilityLabel="Edit task">
            <Ionicons name="pencil-outline" size={18} color={Colors.text} />
            <Text style={styles.overflowItemText}>Edit</Text>
          </Pressable>
          {isCompleted && (
            <Pressable
              onPress={() => {
                pendingDeleteRef.current = null;
                setOverflowOpen(false);
                onReopen();
              }}
              style={[styles.overflowItem, styles.overflowItemBordered]}
              accessibilityLabel="Reopen task">
              <Ionicons name="refresh-outline" size={18} color={Colors.primary} />
              <Text style={[styles.overflowItemText, { color: Colors.primary }]}>Reopen</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              pendingDeleteRef.current = task.id;
              setOverflowOpen(false);
            }}
            style={[styles.overflowItem, styles.overflowItemDanger]}
            accessibilityLabel="Delete task">
            <Ionicons name="trash-outline" size={18} color={Colors.danger} />
            <Text style={[styles.overflowItemText, { color: Colors.danger }]}>Delete</Text>
          </Pressable>
        </Popover>
      </View>
    </View>
  );
}

export const TaskCardHeader = React.memo(TaskCardHeaderInner);

const styles = StyleSheet.create({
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
  overflowItemBordered: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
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
  titleCompleted: {
    textDecorationLine: 'line-through',
    color: Colors.textMuted,
  },
  subtaskBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  subtaskText: { fontSize: 12, color: Colors.textMuted },
});
