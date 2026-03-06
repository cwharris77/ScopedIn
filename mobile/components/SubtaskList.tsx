import { Colors } from '@/constants/colors';
import { Subtask } from '@shared/hooks/useSubtasks';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useState } from 'react';

type Props = {
  subtasks: Subtask[];
  onToggle: (id: string, completed: boolean) => void;
  onDelete: (id: string) => void;
  onAdd: (title: string) => void;
};

export function SubtaskList({ subtasks, onToggle, onDelete, onAdd }: Props) {
  const [newTitle, setNewTitle] = useState('');
  const [focused, setFocused] = useState(false);

  const handleAdd = () => {
    const title = newTitle.trim();
    if (!title) return;
    onAdd(title);
    setNewTitle('');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>CHECK LIST</Text>
      {subtasks.map((s) => (
        <View key={s.id} style={styles.row}>
          <Pressable
            onPress={() => onToggle(s.id, !s.completed)}
            style={styles.checkbox}
            accessibilityRole="button"
            accessibilityLabel={`Toggle subtask: ${s.title}`}
            accessibilityState={{ checked: s.completed }}>
            <Ionicons
              name={s.completed ? 'checkbox' : 'square-outline'}
              size={20}
              color={s.completed ? Colors.primary : Colors.textMuted}
            />
          </Pressable>
          <Text style={[styles.title, s.completed && styles.titleCompleted]}>{s.title}</Text>
          <Pressable
            onPress={() => onDelete(s.id)}
            style={styles.delete}
            accessibilityRole="button"
            accessibilityLabel={`Delete subtask: ${s.title}`}>
            <Ionicons name="close" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>
      ))}
      <View style={[styles.addCard, focused && styles.addCardFocused]}>
        <TextInput
          style={styles.input}
          placeholder="Add item..."
          placeholderTextColor={Colors.textMuted}
          value={newTitle}
          onChangeText={setNewTitle}
          onSubmitEditing={handleAdd}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          returnKeyType="done"
        />
        <Pressable onPress={handleAdd} style={styles.addButton}>
          <Ionicons
            name="checkmark-circle-outline"
            size={20}
            color={newTitle.trim() ? Colors.primary : Colors.textMuted}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  sectionLabel: { fontSize: 11, fontWeight: '600', color: Colors.textMuted, letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: { padding: 2 },
  title: { flex: 1, fontSize: 15, color: Colors.text },
  titleCompleted: { textDecorationLine: 'line-through', color: Colors.textMuted },
  delete: { padding: 4 },
  addCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    padding: 12,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  addCardFocused: {
    borderColor: Colors.primary,
  },
  addButton: { padding: 2 },
  input: {
    flex: 1,
    fontSize: 15,
    color: Colors.text,
    paddingVertical: 4,
  },
});
