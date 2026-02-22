/**
 * Admin tab - consolidated Manage (Projects, Tags) + Settings (Account, Goals, Legal, Danger Zone).
 */

import { Colors, PROJECT_COLORS } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { useAuth } from '@/contexts/AuthContext';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTags } from '@/contexts/TagsContext';
import { getSupabaseUrl } from '@/lib/supabase';
import { useGoals } from '@shared/hooks/useGoals';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useState } from 'react';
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

type Segment = 'account' | 'projects' | 'tags' | 'goals' | 'legal' | 'danger';

const SEGMENTS: { key: Segment; label: string }[] = [
  { key: 'account', label: 'Account' },
  { key: 'projects', label: 'Projects' },
  { key: 'tags', label: 'Tags' },
  { key: 'goals', label: 'Goals' },
  { key: 'legal', label: 'Legal' },
  { key: 'danger', label: 'Danger' },
];

export default function AdminTab() {
  const [segment, setSegment] = useState<Segment>('account');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Admin</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.segmentScroll}
        style={styles.segmentScrollView}>
        {SEGMENTS.map((s) => (
          <Pressable
            key={s.key}
            onPress={() => setSegment(s.key)}
            style={[styles.segmentChip, segment === s.key && styles.segmentChipActive]}>
            <Text
              style={[styles.segmentChipText, segment === s.key && styles.segmentChipTextActive]}>
              {s.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.contentInner, { paddingBottom: PAGE_BOTTOM_PADDING + 80 }]}
        showsVerticalScrollIndicator={false}>
        {segment === 'account' && <AccountSegment />}
        {segment === 'projects' && <ProjectsSegment />}
        {segment === 'tags' && <TagsSegment />}
        {segment === 'goals' && <GoalsSegment />}
        {segment === 'legal' && <LegalSegment />}
        {segment === 'danger' && <DangerSegment />}
      </ScrollView>
    </SafeAreaView>
  );
}

function AccountSegment() {
  const { session } = useAuth();
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Ionicons name="mail-outline" size={20} color={Colors.textSecondary} />
        <Text style={styles.rowText}>{session?.user.email ?? 'Not signed in'}</Text>
      </View>
    </View>
  );
}

function GoalsSegment() {
  const { goals, addGoal, deactivateGoal, loading } = useGoals();
  const [newGoalType, setNewGoalType] = useState<'accuracy' | 'cadence'>('accuracy');
  const [newGoalValue, setNewGoalValue] = useState('85');
  const [addingGoal, setAddingGoal] = useState(false);

  if (loading) return <Text style={styles.mutedText}>Loading…</Text>;

  return (
    <View style={styles.section}>
      <Text style={styles.hint}>Set scoping goals. The AI references them in insights.</Text>
      <View style={styles.goalsCard}>
        <View style={styles.goalsRow}>
          <Pressable
            style={[styles.goalTypeBtn, newGoalType === 'accuracy' && styles.goalTypeActive]}
            onPress={() => setNewGoalType('accuracy')}>
            <Text
              style={newGoalType === 'accuracy' ? styles.goalTypeTextActive : styles.goalTypeText}>
              Accuracy %
            </Text>
          </Pressable>
          <Pressable
            style={[styles.goalTypeBtn, newGoalType === 'cadence' && styles.goalTypeActive]}
            onPress={() => setNewGoalType('cadence')}>
            <Text
              style={newGoalType === 'cadence' ? styles.goalTypeTextActive : styles.goalTypeText}>
              Tasks/week
            </Text>
          </Pressable>
        </View>
        <View style={styles.goalsInputRow}>
          <TextInput
            value={newGoalValue}
            onChangeText={setNewGoalValue}
            keyboardType="numeric"
            placeholder={newGoalType === 'accuracy' ? '85' : '5'}
            placeholderTextColor={Colors.textMuted}
            style={styles.goalInput}
          />
          <Pressable
            style={[styles.addGoalBtn, addingGoal && styles.addGoalBtnDisabled]}
            onPress={async () => {
              const val = parseInt(newGoalValue, 10);
              if (isNaN(val) || val < 1) return;
              setAddingGoal(true);
              await addGoal({
                type: newGoalType,
                target_value: val,
                target_unit: newGoalType === 'accuracy' ? 'percent' : 'tasks_per_week',
              });
              setAddingGoal(false);
            }}
            disabled={addingGoal}>
            <Text style={styles.addGoalText}>{addingGoal ? 'Adding…' : 'Add goal'}</Text>
          </Pressable>
        </View>
        {goals.map((g) => (
          <View key={g.id} style={styles.goalItem}>
            <Text style={styles.goalItemText}>
              {g.type === 'accuracy'
                ? `${g.target_value}% accuracy`
                : `${g.target_value} tasks/week`}
            </Text>
            <Pressable onPress={() => deactivateGoal(g.id)}>
              <Text style={styles.removeGoalText}>Remove</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

function LegalSegment() {
  return (
    <View style={styles.card}>
      <Pressable style={styles.row} onPress={() => Linking.openURL('https://scopedin.app/privacy')}>
        <Ionicons name="shield-outline" size={20} color={Colors.textSecondary} />
        <Text style={styles.rowText}>Privacy Policy</Text>
        <Ionicons name="open-outline" size={16} color={Colors.textMuted} />
      </Pressable>
      <View style={styles.divider} />
      <Pressable style={styles.row} onPress={() => Linking.openURL('https://scopedin.app/terms')}>
        <Ionicons name="document-text-outline" size={20} color={Colors.textSecondary} />
        <Text style={styles.rowText}>Terms of Service</Text>
        <Ionicons name="open-outline" size={16} color={Colors.textMuted} />
      </Pressable>
    </View>
  );
}

function DangerSegment() {
  const { session, signOut } = useAuth();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = () => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all your data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete Account', style: 'destructive', onPress: confirmDelete },
      ]
    );
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      if (!session?.access_token) {
        Alert.alert('Error', 'You must be signed in to delete your account.');
        return;
      }
      const res = await fetch(`${getSupabaseUrl()}/functions/v1/delete-account`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      });
      if (!res.ok) throw new Error('Failed');
      await signOut();
      Alert.alert('Account Deleted', 'Your account and data have been permanently deleted.');
    } catch {
      Alert.alert('Error', 'Failed to delete account');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={styles.card}>
      <Pressable
        style={styles.row}
        onPress={handleDelete}
        disabled={deleting}
        accessibilityLabel={deleting ? 'Deleting…' : 'Delete account'}>
        <Ionicons name="trash-outline" size={20} color={Colors.danger} />
        {deleting ? (
          <ActivityIndicator size="small" color={Colors.danger} style={{ marginLeft: 12 }} />
        ) : (
          <Text style={[styles.rowText, styles.dangerText]}>Delete Account</Text>
        )}
      </Pressable>
    </View>
  );
}

/* Projects + Tags segments - inline from projects.tsx */
function ProjectsSegment() {
  const { projects, addProject, updateProject, deleteProject } = useProjects();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(PROJECT_COLORS[0]);

  const resetForm = () => {
    setName('');
    setSelectedColor(PROJECT_COLORS[0]);
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!name.trim()) return Alert.alert('Error', 'Please enter a project name');
    if (editingId) {
      const { error } = await updateProject(editingId, { name: name.trim(), color: selectedColor });
      if (error) Alert.alert('Error', 'Failed to update');
    } else {
      const { error } = await addProject({ name: name.trim(), color: selectedColor });
      if (error) Alert.alert('Error', 'Failed to create');
    }
    resetForm();
  };

  return (
    <View style={styles.section}>
      <Pressable
        style={styles.addButton}
        onPress={() => {
          resetForm();
          setShowForm(true);
        }}>
        <Ionicons name="add" size={20} color={Colors.white} />
        <Text style={styles.addButtonText}>New Project</Text>
      </Pressable>
      {showForm && (
        <View style={styles.formContainer}>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            placeholder="Project name"
            placeholderTextColor={Colors.textMuted}
            style={styles.nameInput}
          />
          <View style={styles.colorRow}>
            {PROJECT_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setSelectedColor(c)}
                style={[
                  styles.colorSwatch,
                  { backgroundColor: c },
                  selectedColor === c && styles.colorSwatchActive,
                ]}
              />
            ))}
          </View>
          <View style={styles.formActions}>
            <Pressable onPress={resetForm} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSave} style={styles.saveButton}>
              <Text style={styles.saveText}>{editingId ? 'Save' : 'Create'}</Text>
            </Pressable>
          </View>
        </View>
      )}
      {projects.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="folder-open-outline" size={48} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No projects yet</Text>
        </View>
      ) : (
        projects.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={[styles.colorBar, { backgroundColor: item.color ?? Colors.primary }]} />
            <View style={styles.cardInfo}>
              <Text style={styles.cardName}>{item.name}</Text>
            </View>
            <View style={styles.cardActions}>
              <Pressable
                onPress={() => {
                  setEditingId(item.id);
                  setName(item.name);
                  setSelectedColor(item.color ?? PROJECT_COLORS[0]);
                  setShowForm(true);
                }}
                style={styles.iconButton}>
                <Ionicons name="pencil" size={18} color={Colors.textMuted} />
              </Pressable>
              <Pressable
                onPress={() => updateProject(item.id, { archived: true })}
                style={styles.iconButton}>
                <Ionicons name="archive-outline" size={18} color={Colors.textMuted} />
              </Pressable>
              <Pressable
                onPress={() =>
                  Alert.alert('Delete', 'Remove project?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteProject(item.id) },
                  ])
                }
                style={styles.iconButton}>
                <Ionicons name="trash-outline" size={18} color={Colors.danger} />
              </Pressable>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

function TagsSegment() {
  const { tags, addTag, updateTag, deleteTag } = useTags();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(PROJECT_COLORS[0]);

  const resetForm = () => {
    setName('');
    setSelectedColor(PROJECT_COLORS[0]);
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!name.trim()) return Alert.alert('Error', 'Please enter a tag name');
    if (editingId) {
      const { error } = await updateTag(editingId, { name: name.trim(), color: selectedColor });
      if (error) Alert.alert('Error', 'Failed to update');
    } else {
      const { error } = await addTag({ name: name.trim(), color: selectedColor });
      if (error) Alert.alert('Error', 'A tag with this name already exists');
    }
    resetForm();
  };

  return (
    <View style={styles.section}>
      <Pressable
        style={styles.addButton}
        onPress={() => {
          resetForm();
          setShowForm(true);
        }}>
        <Ionicons name="add" size={20} color={Colors.white} />
        <Text style={styles.addButtonText}>New Tag</Text>
      </Pressable>
      {showForm && (
        <View style={styles.formContainer}>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            placeholder="Tag name"
            placeholderTextColor={Colors.textMuted}
            style={styles.nameInput}
          />
          <View style={styles.colorRow}>
            {PROJECT_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setSelectedColor(c)}
                style={[
                  styles.colorSwatch,
                  { backgroundColor: c },
                  selectedColor === c && styles.colorSwatchActive,
                ]}
              />
            ))}
          </View>
          <View style={styles.formActions}>
            <Pressable onPress={resetForm} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSave} style={styles.saveButton}>
              <Text style={styles.saveText}>{editingId ? 'Save' : 'Create'}</Text>
            </Pressable>
          </View>
        </View>
      )}
      {tags.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="pricetag-outline" size={48} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No tags yet</Text>
        </View>
      ) : (
        tags.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={[styles.colorBar, { backgroundColor: item.color ?? Colors.primary }]} />
            <View style={styles.cardInfo}>
              <Text style={styles.cardName}>{item.name}</Text>
            </View>
            <View style={styles.cardActions}>
              <Pressable
                onPress={() => {
                  setEditingId(item.id);
                  setName(item.name);
                  setSelectedColor(item.color || PROJECT_COLORS[0]);
                  setShowForm(true);
                }}
                style={styles.iconButton}>
                <Ionicons name="pencil" size={18} color={Colors.textMuted} />
              </Pressable>
              <Pressable
                onPress={() =>
                  Alert.alert('Delete', 'Remove tag from all tasks?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteTag(item.id) },
                  ])
                }
                style={styles.iconButton}>
                <Ionicons name="trash-outline" size={18} color={Colors.danger} />
              </Pressable>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 16, paddingVertical: 12 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.text },
  segmentScroll: { paddingHorizontal: 16, gap: 8, marginBottom: 12 },
  segmentScrollView: { maxHeight: 48 },
  segmentChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: Colors.backgroundSecondary,
  },
  segmentChipActive: { backgroundColor: Colors.primary },
  segmentChipText: { fontSize: 14, fontWeight: '700', color: Colors.textMuted },
  segmentChipTextActive: { color: Colors.white },
  content: { flex: 1 },
  contentInner: { padding: 16, gap: 16 },
  section: { gap: 12 },
  card: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  rowText: { flex: 1, fontSize: 15, color: Colors.text },
  dangerText: { color: Colors.danger },
  divider: { height: 1, backgroundColor: Colors.border, marginLeft: 48 },
  hint: { fontSize: 13, color: Colors.textMuted, marginBottom: 8 },
  mutedText: { fontSize: 14, color: Colors.textMuted, padding: 16 },
  goalsCard: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  goalsRow: { flexDirection: 'row', gap: 8 },
  goalTypeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  goalTypeActive: { backgroundColor: Colors.primary + '30', borderColor: Colors.primary },
  goalTypeText: { fontSize: 13, color: Colors.textSecondary },
  goalTypeTextActive: { fontSize: 13, color: Colors.primary, fontWeight: '600' },
  goalsInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  goalInput: {
    flex: 1,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.text,
  },
  addGoalBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  addGoalBtnDisabled: { opacity: 0.5 },
  addGoalText: { fontSize: 14, fontWeight: '600', color: Colors.white },
  goalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  goalItemText: { fontSize: 14, color: Colors.text },
  removeGoalText: { fontSize: 12, color: Colors.textMuted },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  addButtonText: { fontSize: 14, fontWeight: '700', color: Colors.white },
  formContainer: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 20,
    padding: 20,
    gap: 16,
  },
  nameInput: {
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  colorRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  colorSwatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorSwatchActive: { borderColor: Colors.white, borderWidth: 3 },
  formActions: { flexDirection: 'row', gap: 12 },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  cancelText: { fontSize: 14, fontWeight: '700', color: Colors.textSecondary },
  saveButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  saveText: { fontSize: 14, fontWeight: '700', color: Colors.white },
  colorBar: { width: 4, height: 32, borderRadius: 2 },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 16, fontWeight: '700', color: Colors.text },
  cardActions: { flexDirection: 'row', gap: 4 },
  iconButton: { padding: 8, borderRadius: 10 },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyText: { fontSize: 16, fontWeight: '600', color: Colors.text },
});
