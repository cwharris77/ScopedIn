# Projects Feature Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Let users create colored projects and assign tasks to them, with filtering and visual indicators on task cards.

**Architecture:** New `useProjects` hook + `ProjectsContext` (mirrors existing `useTasks` pattern). Project picker dropdown in task forms. Project filter chips in FilterBar. Colored left border on TaskCards.

**Tech Stack:** React Native, Expo Router, Supabase (projects table already exists), TypeScript

---

### Task 1: Add Project type exports to `lib/supabase.ts`

**Files:**
- Modify: `lib/supabase.ts:40-45`

**Step 1: Add Project type exports**

Add these lines after the existing Task type exports:

```typescript
export type Project = Tables<'projects'>;
export type ProjectInsert = Database['public']['Tables']['projects']['Insert'];
export type ProjectUpdate = Database['public']['Tables']['projects']['Update'];
```

**Step 2: Verify types compile**

Run: `npm run typecheck`
Expected: PASS (no errors)

**Step 3: Commit**

```bash
git add lib/supabase.ts
git commit -m "feat(projects): add Project type exports"
```

---

### Task 2: Add project color presets to `shared/constants/colors.ts`

**Files:**
- Modify: `shared/constants/colors.ts`

**Step 1: Add project color presets array**

Add after the `Colors` object export:

```typescript
export const PROJECT_COLORS = [
  '#087f8c', // teal (primary)
  '#10b981', // green
  '#f59e0b', // amber
  '#EF4444', // red
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#6b7280', // gray
] as const;
```

**Step 2: Verify types compile**

Run: `npm run typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add shared/constants/colors.ts
git commit -m "feat(projects): add project color presets"
```

---

### Task 3: Create `useProjects` hook

**Files:**
- Create: `hooks/useProjects.tsx`

**Step 1: Create the hook**

```typescript
import { useAuth } from '@/contexts/AuthContext';
import { Project, ProjectInsert, supabase } from '@/lib/supabase';
import { PostgrestError } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';

export function useProjects() {
  const { session } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PostgrestError | null>(null);

  const fetchProjects = useCallback(async () => {
    if (!session?.user.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('user_id', session.user.id)
      .eq('archived', false)
      .order('created_at', { ascending: false });

    if (error) {
      setError(error);
    } else {
      setProjects(data || []);
    }
    setLoading(false);
  }, [session?.user.id]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const addProject = useCallback(
    async (projectData: Omit<ProjectInsert, 'user_id'>) => {
      if (!session?.user.id) return { data: null, error: 'No user' };

      const { data, error } = await supabase
        .from('projects')
        .insert({
          ...projectData,
          user_id: session.user.id,
        })
        .select()
        .single();

      if (!error && data) {
        setProjects((prev) => [data, ...prev]);
      }

      return { data, error };
    },
    [session?.user.id]
  );

  const updateProject = useCallback(async (id: string, updates: Partial<Project>) => {
    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (!error && data) {
      if (data.archived) {
        // Remove archived projects from the list
        setProjects((prev) => prev.filter((p) => p.id !== id));
      } else {
        setProjects((prev) => prev.map((p) => (p.id === id ? data : p)));
      }
    }

    return { data, error };
  }, []);

  const deleteProject = useCallback(async (id: string) => {
    const { error } = await supabase.from('projects').delete().eq('id', id);

    if (!error) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }

    return { error };
  }, []);

  return {
    projects,
    loading,
    error,
    addProject,
    updateProject,
    deleteProject,
    refetch: fetchProjects,
  };
}
```

**Step 2: Verify types compile**

Run: `npm run typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add hooks/useProjects.tsx
git commit -m "feat(projects): create useProjects hook with CRUD"
```

---

### Task 4: Create `ProjectsContext`

**Files:**
- Create: `contexts/ProjectsContext.tsx`
- Modify: `app/_layout.tsx:1-2,50-58`

**Step 1: Create the context**

```typescript
import { useProjects as useProjectsHook } from '@/hooks/useProjects';
import { createContext, ReactNode, useContext } from 'react';

const ProjectsContext = createContext<ReturnType<typeof useProjectsHook> | null>(null);

export function ProjectsProvider({ children }: { children: ReactNode }) {
  const projectsValue = useProjectsHook();
  return <ProjectsContext.Provider value={projectsValue}>{children}</ProjectsContext.Provider>;
}

export function useProjects() {
  const context = useContext(ProjectsContext);
  if (!context) {
    throw new Error('useProjects must be used within ProjectsProvider');
  }
  return context;
}
```

**Step 2: Add ProjectsProvider to root layout**

In `app/_layout.tsx`, add the import:

```typescript
import { ProjectsProvider } from '@/contexts/ProjectsContext';
```

Wrap inside `TasksProvider`:

```tsx
<TasksProvider>
  <ProjectsProvider>
    <RootLayoutNav />
  </ProjectsProvider>
</TasksProvider>
```

**Step 3: Verify types compile**

Run: `npm run typecheck`
Expected: PASS

**Step 4: Commit**

```bash
git add contexts/ProjectsContext.tsx app/_layout.tsx
git commit -m "feat(projects): add ProjectsContext provider to app"
```

---

### Task 5: Create `ProjectPicker` component

**Files:**
- Create: `components/ProjectPicker.tsx`

**Step 1: Create the component**

This is a dropdown-style picker that shows the user's projects. It follows the same visual style as PriorityPicker (dark background, rounded, label styling).

```typescript
import { Colors } from '@/constants/colors';
import { useProjects } from '@/contexts/ProjectsContext';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

interface ProjectPickerProps {
  value: string | null;
  onChange: (projectId: string | null) => void;
}

export function ProjectPicker({ value, onChange }: ProjectPickerProps) {
  const { projects } = useProjects();
  const [visible, setVisible] = useState(false);

  const selectedProject = projects.find((p) => p.id === value);

  return (
    <>
      <Pressable style={styles.trigger} onPress={() => setVisible(true)}>
        {selectedProject ? (
          <View style={styles.selectedRow}>
            <View style={[styles.colorDot, { backgroundColor: selectedProject.color }]} />
            <Text style={styles.selectedText}>{selectedProject.name}</Text>
          </View>
        ) : (
          <Text style={styles.placeholderText}>No project</Text>
        )}
        <Ionicons name="chevron-down" size={18} color={Colors.textMuted} />
      </Pressable>

      <Modal visible={visible} transparent animationType="fade">
        <Pressable style={styles.overlay} onPress={() => setVisible(false)}>
          <View style={styles.dropdown}>
            <Text style={styles.dropdownTitle}>Select Project</Text>
            <ScrollView style={styles.optionsList}>
              {/* None option */}
              <Pressable
                style={[styles.option, !value && styles.optionActive]}
                onPress={() => {
                  onChange(null);
                  setVisible(false);
                }}>
                <Text style={[styles.optionText, !value && styles.optionTextActive]}>
                  No project
                </Text>
              </Pressable>

              {projects.map((project) => (
                <Pressable
                  key={project.id}
                  style={[styles.option, value === project.id && styles.optionActive]}
                  onPress={() => {
                    onChange(project.id);
                    setVisible(false);
                  }}>
                  <View style={[styles.colorDot, { backgroundColor: project.color }]} />
                  <Text
                    style={[styles.optionText, value === project.id && styles.optionTextActive]}>
                    {project.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  selectedText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  placeholderText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  dropdown: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 24,
    padding: 20,
    width: '100%',
    maxHeight: 400,
  },
  dropdownTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 16,
    textAlign: 'center',
  },
  optionsList: {
    maxHeight: 300,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  optionActive: {
    backgroundColor: `${Colors.primary}20`,
  },
  optionText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  optionTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
});
```

**Step 2: Verify types compile**

Run: `npm run typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add components/ProjectPicker.tsx
git commit -m "feat(projects): create ProjectPicker dropdown component"
```

---

### Task 6: Add ProjectPicker to add-task modal and edit-task screen

**Files:**
- Modify: `app/(modals)/add-task.tsx`
- Modify: `app/(screens)/edit-task.tsx`

**Step 1: Update add-task modal**

In `app/(modals)/add-task.tsx`:

1. Add imports:
```typescript
import { ProjectPicker } from '@/components/ProjectPicker';
```

2. Add state (after the other `useState` calls):
```typescript
const [projectId, setProjectId] = useState<string | null>(null);
```

3. Add `project_id` to the `addTask` call:
```typescript
const { error } = await addTask({
  name: title.trim(),
  category: category,
  priority: TaskPriority[priority],
  estimated_minutes: totalMinutes,
  status: TASK_STATUS.PENDING,
  project_id: projectId,
});
```

4. Add the PROJECT input group (after CATEGORY section, before PRIORITY):
```tsx
{/* Project Selection */}
<View style={styles.inputGroup}>
  <Text style={styles.label}>PROJECT</Text>
  <ProjectPicker value={projectId} onChange={setProjectId} />
</View>
```

**Step 2: Update edit-task screen**

In `app/(screens)/edit-task.tsx`:

1. Add imports:
```typescript
import { ProjectPicker } from '@/components/ProjectPicker';
```

2. Add state:
```typescript
const [projectId, setProjectId] = useState<string | null>(null);
```

3. In the `useEffect` that loads task data, add:
```typescript
setProjectId(task.project_id || null);
```

4. In `handleSave`, add `project_id` to the update:
```typescript
const { error } = await updateTask(id as string, {
  name: title.trim(),
  description: description.trim() || null,
  category: category,
  priority: TaskPriority[priority],
  estimated_minutes: totalMinutes,
  project_id: projectId,
});
```

5. Add the PROJECT input group in the JSX (after CATEGORY, before PRIORITY):
```tsx
{/* Project Selection */}
<View style={styles.inputGroup}>
  <Text style={styles.label}>PROJECT</Text>
  <ProjectPicker value={projectId} onChange={setProjectId} />
</View>
```

**Step 3: Verify types compile**

Run: `npm run typecheck`
Expected: PASS

**Step 4: Commit**

```bash
git add app/(modals)/add-task.tsx app/(screens)/edit-task.tsx
git commit -m "feat(projects): add ProjectPicker to task forms"
```

---

### Task 7: Add project color indicator to TaskCard

**Files:**
- Modify: `components/TaskCard.tsx`

**Step 1: Add project color prop and left border**

In `components/TaskCard.tsx`:

1. Add to imports:
```typescript
import { Project } from '@/lib/supabase';
```

2. Update the props interface:
```typescript
interface TaskCardProps {
  task: Task;
  project?: Project | null;
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
}
```

3. Destructure `project` in the component:
```typescript
export function TaskCard({ task, project, onStart, onPause, onComplete, onDelete }: TaskCardProps) {
```

4. Add a left border indicator inside the container `<View>`, right before the `{/* Flowing top border */}` comment:
```tsx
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
      backgroundColor: project.color,
    }}
  />
)}
```

**Step 2: Verify types compile**

Run: `npm run typecheck`
Expected: FAIL — the TaskCard callers don't pass `project` yet (that's fine, it's optional)

Actually this should PASS since `project` is optional (`?`).

Run: `npm run typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add components/TaskCard.tsx
git commit -m "feat(projects): add project color left border to TaskCard"
```

---

### Task 8: Wire project data into Tasks tab (FilterBar + TaskCard)

**Files:**
- Modify: `app/(tabs)/index.tsx`
- Modify: `components/FilterBar.tsx`

**Step 1: Update FilterBar to accept project filters**

In `components/FilterBar.tsx`:

1. Add to imports:
```typescript
import { Project } from '@/lib/supabase';
```

2. Update the props interface to add project filtering:
```typescript
interface FilterBarProps {
  selectedCategories: Set<string>;
  onCategoryToggle: (category: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  itemCount: number;
  projects: Project[];
  selectedProjectId: string | null;
  onProjectChange: (projectId: string | null) => void;
}
```

3. Destructure the new props.

4. Add a project filter row ABOVE the category filter row:
```tsx
{/* Project Filter Pills */}
{projects.length > 0 && (
  <View style={styles.filterRow}>
    <Ionicons name="folder-outline" size={14} color={Colors.textMuted} />
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.pillsContainer}>
      <Pressable
        onPress={() => onProjectChange(null)}
        style={[styles.pill, !selectedProjectId && styles.pillActive]}>
        <Text style={[styles.pillText, !selectedProjectId && styles.pillTextActive]}>All</Text>
      </Pressable>
      {projects.map((project) => {
        const isActive = selectedProjectId === project.id;
        return (
          <Pressable
            key={project.id}
            onPress={() => onProjectChange(isActive ? null : project.id)}
            style={[
              styles.pill,
              isActive && { backgroundColor: project.color, borderColor: project.color },
            ]}>
            <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
              {project.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  </View>
)}
```

**Step 2: Update Tasks tab to pass projects and filter by project**

In `app/(tabs)/index.tsx`:

1. Add imports:
```typescript
import { useProjects } from '@/contexts/ProjectsContext';
```

2. Inside `HomeScreen`, add:
```typescript
const { projects } = useProjects();
const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
```

3. Update `processedTasks` to filter by project:
```typescript
const processedTasks = useMemo(() => {
  let result = [...tasks];

  // Filter by selected project
  if (selectedProjectId) {
    result = result.filter((t) => t.project_id === selectedProjectId);
  }

  // Filter by selected categories
  if (selectedCategories.size > 0) {
    result = result.filter((t) => selectedCategories.has(t.category));
  }

  // Sort tasks
  result.sort((a, b) => {
    if (sortBy === 'newest') {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
    if (sortBy === 'oldest') {
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    }
    if (sortBy === 'duration') {
      return (b.estimated_minutes || 0) - (a.estimated_minutes || 0);
    }
    return 0;
  });

  return result;
}, [tasks, selectedCategories, selectedProjectId, sortBy]);
```

4. Create a project lookup map for TaskCard:
```typescript
const projectMap = useMemo(() => {
  const map = new Map<string, Project>();
  projects.forEach((p) => map.set(p.id, p));
  return map;
}, [projects]);
```

(Import `Project` from `@/lib/supabase`.)

5. Update FilterBar usage to pass new props:
```tsx
<FilterBar
  selectedCategories={selectedCategories}
  onCategoryToggle={handleCategoryToggle}
  sortBy={sortBy}
  onSortChange={setSortBy}
  itemCount={processedTasks.length}
  projects={projects}
  selectedProjectId={selectedProjectId}
  onProjectChange={setSelectedProjectId}
/>
```

6. Update every `<TaskCard>` usage to pass project:
```tsx
<TaskCard
  task={item}
  project={item.project_id ? projectMap.get(item.project_id) : null}
  onStart={handleStartTask}
  onPause={handlePauseTask}
  onComplete={handleCompleteTask}
  onDelete={handleDeleteTask}
/>
```

(Update both the FlatList renderItem and the completedTasks map.)

**Step 3: Verify types compile**

Run: `npm run typecheck`
Expected: PASS

**Step 4: Commit**

```bash
git add app/(tabs)/index.tsx components/FilterBar.tsx
git commit -m "feat(projects): add project filtering and color indicators to task list"
```

---

### Task 9: Create Projects management screen

**Files:**
- Create: `app/(screens)/projects.tsx`
- Modify: `app/(screens)/_layout.tsx`

**Step 1: Register the route in the screens layout**

In `app/(screens)/_layout.tsx`, add:
```tsx
<Stack.Screen name="projects" />
```

**Step 2: Create the projects screen**

Create `app/(screens)/projects.tsx`:

```typescript
import { Colors } from '@/constants/colors';
import { PROJECT_COLORS } from '@/constants/colors';
import { useProjects } from '@/contexts/ProjectsContext';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ProjectsScreen() {
  const router = useRouter();
  const { projects, addProject, updateProject, deleteProject } = useProjects();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PROJECT_COLORS[0]);

  const resetForm = () => {
    setName('');
    setSelectedColor(PROJECT_COLORS[0]);
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a project name');
      return;
    }

    if (editingId) {
      const { error } = await updateProject(editingId, {
        name: name.trim(),
        color: selectedColor,
      });
      if (error) {
        Alert.alert('Error', 'Failed to update project');
        return;
      }
    } else {
      const { error } = await addProject({
        name: name.trim(),
        color: selectedColor,
      });
      if (error) {
        Alert.alert('Error', 'Failed to create project');
        return;
      }
    }
    resetForm();
  };

  const handleEdit = (project: (typeof projects)[0]) => {
    setEditingId(project.id);
    setName(project.name);
    setSelectedColor(project.color);
    setShowForm(true);
  };

  const handleArchive = (id: string) => {
    Alert.alert('Archive Project', 'Tasks will keep their project assignment.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        onPress: () => updateProject(id, { archived: true }),
      },
    ]);
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Project', 'This will remove the project. Tasks will be unassigned.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteProject(id),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Projects</Text>
        <Pressable
          onPress={() => {
            resetForm();
            setShowForm(true);
          }}
          style={styles.addButton}>
          <Ionicons name="add" size={24} color={Colors.white} />
        </Pressable>
      </View>

      {/* Inline Form */}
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
            {PROJECT_COLORS.map((color) => (
              <Pressable
                key={color}
                onPress={() => setSelectedColor(color)}
                style={[
                  styles.colorSwatch,
                  { backgroundColor: color },
                  selectedColor === color && styles.colorSwatchActive,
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

      {/* Projects List */}
      <FlatList
        data={projects}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.projectCard}>
            <View style={[styles.projectColorBar, { backgroundColor: item.color }]} />
            <View style={styles.projectInfo}>
              <Text style={styles.projectName}>{item.name}</Text>
            </View>
            <View style={styles.projectActions}>
              <Pressable onPress={() => handleEdit(item)} style={styles.iconButton}>
                <Ionicons name="pencil" size={18} color={Colors.textMuted} />
              </Pressable>
              <Pressable onPress={() => handleArchive(item.id)} style={styles.iconButton}>
                <Ionicons name="archive-outline" size={18} color={Colors.textMuted} />
              </Pressable>
              <Pressable onPress={() => handleDelete(item.id)} style={styles.iconButton}>
                <Ionicons name="trash-outline" size={18} color={Colors.danger} />
              </Pressable>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No projects yet</Text>
            <Text style={styles.emptySubtext}>Create one to organize your tasks</Text>
          </View>
        }
      />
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
  backButton: {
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
  addButton: {
    width: 44,
    height: 44,
    backgroundColor: Colors.primary,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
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
  colorRow: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
  },
  colorSwatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorSwatchActive: {
    borderColor: Colors.white,
    borderWidth: 3,
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  saveButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  projectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  projectColorBar: {
    width: 4,
    height: 32,
    borderRadius: 2,
  },
  projectInfo: {
    flex: 1,
  },
  projectName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  projectActions: {
    flexDirection: 'row',
    gap: 4,
  },
  iconButton: {
    padding: 8,
    borderRadius: 10,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  emptySubtext: {
    fontSize: 14,
    color: Colors.textMuted,
  },
});
```

**Step 3: Verify types compile**

Run: `npm run typecheck`
Expected: PASS

**Step 4: Commit**

```bash
git add app/(screens)/projects.tsx app/(screens)/_layout.tsx
git commit -m "feat(projects): create projects management screen"
```

---

### Task 10: Add navigation to Projects screen from Tasks tab header

**Files:**
- Modify: `app/(tabs)/index.tsx`

**Step 1: Add a Projects button next to ProfileButton in the header**

In `app/(tabs)/index.tsx`, inside the `ListHeader` component, update the `headerActions` view:

```tsx
<View style={styles.headerActions}>
  <Pressable onPress={() => router.push('/projects')} style={styles.projectsButton}>
    <Ionicons name="folder-outline" size={22} color={Colors.text} />
  </Pressable>
  <ProfileButton />
</View>
```

Add the `router` import (it's already from expo-router, just need to use it):
```typescript
const router = useRouter();
```

Add style for the button:
```typescript
projectsButton: {
  width: 44,
  height: 44,
  backgroundColor: Colors.backgroundSecondary,
  borderRadius: 22,
  justifyContent: 'center',
  alignItems: 'center',
},
```

**Step 2: Verify types compile**

Run: `npm run typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add app/(tabs)/index.tsx
git commit -m "feat(projects): add projects navigation button to task list header"
```

---

### Task 11: Run lint and fix any issues

**Step 1: Run lint**

Run: `npm run lint`
Expected: Check for and fix any lint/formatting issues

**Step 2: Run format**

Run: `npm run format`
Expected: Auto-fix formatting

**Step 3: Final typecheck**

Run: `npm run typecheck`
Expected: PASS

**Step 4: Commit any fixes**

```bash
git add -A
git commit -m "chore: fix lint and formatting"
```

---

### Summary

After all 11 tasks, the projects feature will include:
1. **Type exports** for Project
2. **Color presets** for project selection
3. **useProjects hook** with full CRUD + optimistic updates
4. **ProjectsContext** wired into the app
5. **ProjectPicker** dropdown component for task forms
6. **Task forms** (add + edit) with project assignment
7. **TaskCard** with colored left border for project
8. **FilterBar** with project filter chips + task list integration
9. **Projects screen** for CRUD management
10. **Navigation** from task list header to projects screen
