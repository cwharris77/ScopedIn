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

  const handleAdd = () => {
    const title = newTitle.trim();
    if (!title) return;
    onAdd(title);
    setNewTitle('');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>SUBTASKS</Text>
      {subtasks.map((s) => (
        <View key={s.id} style={styles.row}>
          <Pressable onPress={() => onToggle(s.id, !s.completed)} style={styles.checkbox}>
            <Ionicons
              name={s.completed ? 'checkbox' : 'square-outline'}
              size={20}
              color={s.completed ? Colors.primary : Colors.textMuted}
            />
          </Pressable>
          <Text style={[styles.title, s.completed && styles.titleCompleted]}>{s.title}</Text>
          <Pressable onPress={() => onDelete(s.id)} style={styles.delete}>
            <Ionicons name="close" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>
      ))}
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="Add subtask..."
          placeholderTextColor={Colors.textMuted}
          value={newTitle}
          onChangeText={setNewTitle}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
        />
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
  addRow: { marginTop: 4 },
  input: {
    fontSize: 15,
    color: Colors.text,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 6,
  },
});
