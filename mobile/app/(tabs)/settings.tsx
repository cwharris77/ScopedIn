import { ExportTasksPanel } from '@/components/ExportTasksPanel';
import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'expo-router';
import { useNotificationsEnabled } from '@/hooks/useNotificationsEnabled';
import {
  TEST_DELAY_SECONDS,
  triggerDueDateTest,
  triggerIdleTest,
  triggerOverrunTest,
} from '@/notifications/testNotifications';
import { posthog } from '@/lib/posthog';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { getSupabaseUrl, supabase } from '@/lib/supabase-client';
import { useGoals } from '@shared/hooks/useGoals';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking as RNLinking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function SettingsTab() {
  const { session, signOut } = useAuth();
  const router = useRouter();
  const { goals, addGoal, deactivateGoal, loading: goalsLoading } = useGoals();
  const { tier, loading: profileLoading } = useProfile();
  const tierLimits = getTierLimits(tier);
  const goalsAtLimit = goals.length >= tierLimits.maxActiveGoals;
  const {
    overrun: overrunEnabled,
    dueDate: dueDateEnabled,
    idle: idleEnabled,
    setOverrun,
    setDueDate,
    setIdle,
    loading: notificationsLoading,
    permissionDenied,
  } = useNotificationsEnabled();
  const [deleting, setDeleting] = useState(false);

  const handleNotificationToggle = useCallback(
    (setter: (v: boolean) => void) => (value: boolean) => {
      if (value && permissionDenied) {
        Alert.alert(
          'Notifications blocked',
          'Enable notifications for ScopedIn in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Go to Settings', onPress: () => RNLinking.openSettings() },
          ]
        );
        return;
      }
      setter(value);
    },
    [permissionDenied]
  );

  const [newGoalType, setNewGoalType] = useState<'accuracy' | 'cadence'>('accuracy');
  const [newGoalValue, setNewGoalValue] = useState('85');
  const [addingGoal, setAddingGoal] = useState(false);

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all your data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: () => confirmDelete(),
        },
      ]
    );
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const token = session?.access_token;
      if (!token) {
        Alert.alert('Error', 'You must be signed in to delete your account.');
        return;
      }

      const supabaseUrl = getSupabaseUrl();
      const response = await fetch(`${supabaseUrl}/functions/v1/delete-account`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete account');
      }

      posthog.capture(POSTHOG_EVENTS.ACCOUNT_DELETED);
      posthog.reset();
      await supabase.auth.signOut();
      Alert.alert('Account Deleted', 'Your account and all data have been permanently deleted.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Something went wrong';
      Alert.alert('Error', msg);
    } finally {
      setDeleting(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        {!profileLoading && tier === 'free' ? (
          <Pressable style={styles.upgradeCard} onPress={() => router.push('/(screens)/upgrade')}>
            <View style={styles.upgradeCardLeft}>
              <Ionicons name="star" size={20} color={Colors.primary} />
              <View>
                <Text style={styles.upgradeTitle}>Upgrade to Pro</Text>
                <Text style={styles.upgradeSubtitle}>Analytics, export, themes & more</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Ionicons name="time-outline" size={20} color={Colors.textSecondary} />
              <View style={styles.notificationRowContent}>
                <Text style={styles.rowText}>Long-running task alert</Text>
                <Text style={styles.notificationHint}>
                  When a task runs past 1.25× its estimate
                </Text>
              </View>
              {!notificationsLoading && (
                <Switch
                  value={overrunEnabled}
                  onValueChange={handleNotificationToggle(setOverrun)}
                  trackColor={{ false: Colors.border, true: Colors.primary + '80' }}
                  thumbColor={overrunEnabled ? Colors.primary : Colors.textMuted}
                  accessibilityLabel="Long-running task alert"
                  accessibilityState={{ checked: overrunEnabled }}
                />
              )}
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <Ionicons name="calendar-outline" size={20} color={Colors.textSecondary} />
              <View style={styles.notificationRowContent}>
                <Text style={styles.rowText}>Due-date reminder</Text>
                <Text style={styles.notificationHint}>9am on the day a task is due</Text>
              </View>
              {!notificationsLoading && (
                <Switch
                  value={dueDateEnabled}
                  onValueChange={handleNotificationToggle(setDueDate)}
                  trackColor={{ false: Colors.border, true: Colors.primary + '80' }}
                  thumbColor={dueDateEnabled ? Colors.primary : Colors.textMuted}
                  accessibilityLabel="Due-date reminder"
                  accessibilityState={{ checked: dueDateEnabled }}
                />
              )}
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <Ionicons name="notifications-outline" size={20} color={Colors.textSecondary} />
              <View style={styles.notificationRowContent}>
                <Text style={styles.rowText}>Idle nudge</Text>
                <Text style={styles.notificationHint}>10am and 2pm if nothing tracked today</Text>
              </View>
              {!notificationsLoading && (
                <Switch
                  value={idleEnabled}
                  onValueChange={handleNotificationToggle(setIdle)}
                  trackColor={{ false: Colors.border, true: Colors.primary + '80' }}
                  thumbColor={idleEnabled ? Colors.primary : Colors.textMuted}
                  accessibilityLabel="Idle nudge"
                  accessibilityState={{ checked: idleEnabled }}
                />
              )}
            </View>
          </View>
          {__DEV__ && (
            <>
              <Text style={styles.testSectionHint}>
                Tap a button to fire that notification in {TEST_DELAY_SECONDS} seconds.
              </Text>
              <View style={styles.testButtons}>
                <Pressable
                  style={styles.testBtn}
                  onPress={triggerOverrunTest}
                  accessibilityRole="button"
                  accessibilityLabel="Test long-running task alert">
                  <Text style={styles.testBtnText}>Test overrun</Text>
                </Pressable>
                <Pressable
                  style={styles.testBtn}
                  onPress={triggerDueDateTest}
                  accessibilityRole="button"
                  accessibilityLabel="Test due-date reminder">
                  <Text style={styles.testBtnText}>Test due-date</Text>
                </Pressable>
                <Pressable
                  style={styles.testBtn}
                  onPress={triggerIdleTest}
                  accessibilityRole="button"
                  accessibilityLabel="Test idle nudge">
                  <Text style={styles.testBtnText}>Test idle</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Goals</Text>
          <Text style={styles.goalsHint}>
            Set scoping goals. The AI will reference them in your insights.
          </Text>
          {!goalsLoading && (
            <View style={styles.goalsCard}>
              <View style={styles.goalsRow}>
                <Pressable
                  style={[styles.goalTypeBtn, newGoalType === 'accuracy' && styles.goalTypeActive]}
                  onPress={() => setNewGoalType('accuracy')}
                  accessibilityRole="button"
                  accessibilityLabel="Goal type: Accuracy percentage"
                  accessibilityState={{ selected: newGoalType === 'accuracy' }}>
                  <Text
                    style={
                      newGoalType === 'accuracy' ? styles.goalTypeTextActive : styles.goalTypeText
                    }>
                    Accuracy %
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.goalTypeBtn, newGoalType === 'cadence' && styles.goalTypeActive]}
                  onPress={() => setNewGoalType('cadence')}
                  accessibilityRole="button"
                  accessibilityLabel="Goal type: Tasks per week"
                  accessibilityState={{ selected: newGoalType === 'cadence' }}>
                  <Text
                    style={
                      newGoalType === 'cadence' ? styles.goalTypeTextActive : styles.goalTypeText
                    }>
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
                  accessibilityLabel={
                    newGoalType === 'accuracy'
                      ? 'Goal value, accuracy percentage'
                      : 'Goal value, tasks per week'
                  }
                />
                <Pressable
                  style={[
                    styles.addGoalBtn,
                    (addingGoal || goals.some((g) => g.type === newGoalType) || goalsAtLimit) &&
                      styles.addGoalBtnDisabled,
                  ]}
                  onPress={async () => {
                    if (goalsAtLimit) {
                      router.push('/(screens)/upgrade');
                      return;
                    }
                    const val = parseInt(newGoalValue, 10);
                    if (isNaN(val) || val < 1) return;
                    if (goals.some((g) => g.type === newGoalType)) return;
                    setAddingGoal(true);
                    await addGoal({
                      type: newGoalType,
                      target_value: val,
                      target_unit: newGoalType === 'accuracy' ? 'percent' : 'tasks_per_week',
                    });
                    posthog.capture(POSTHOG_EVENTS.GOAL_ADDED, {
                      goal_type: newGoalType,
                      target_value: val,
                    });
                    setAddingGoal(false);
                  }}
                  disabled={addingGoal || goals.some((g) => g.type === newGoalType)}
                  accessibilityRole="button"
                  accessibilityLabel={addingGoal ? 'Adding goal…' : 'Add goal'}
                  accessibilityState={{ disabled: addingGoal }}>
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
                  <Pressable
                    onPress={() => {
                      deactivateGoal(g.id);
                      posthog.capture(POSTHOG_EVENTS.GOAL_REMOVED, { goal_type: g.type });
                    }}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove goal: ${g.type === 'accuracy' ? `${g.target_value}% accuracy` : `${g.target_value} tasks per week`}`}>
                    <Text style={styles.removeGoalText}>Remove</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        <ExportTasksPanel />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Ionicons name="mail-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.rowText} selectable>
                {session?.user.email ?? 'Not signed in'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Legal</Text>
          <View style={styles.card}>
            <Pressable
              style={styles.row}
              onPress={() => Linking.openURL('https://scopedin.app/privacy')}
              accessibilityRole="link"
              accessibilityLabel="Privacy Policy">
              <Ionicons name="shield-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.rowText}>Privacy Policy</Text>
              <Ionicons name="open-outline" size={16} color={Colors.textMuted} />
            </Pressable>
            <View style={styles.divider} />
            <Pressable
              style={styles.row}
              onPress={() => Linking.openURL('https://scopedin.app/terms')}
              accessibilityRole="link"
              accessibilityLabel="Terms of Service">
              <Ionicons name="document-text-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.rowText}>Terms of Service</Text>
              <Ionicons name="open-outline" size={16} color={Colors.textMuted} />
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          <View style={styles.card}>
            <Pressable
              style={styles.row}
              onPress={handleSignOut}
              accessibilityRole="button"
              accessibilityLabel="Log out">
              <Ionicons name="log-out-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.rowText}>Log Out</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danger Zone</Text>
          <View style={styles.card}>
            <Pressable
              style={styles.row}
              onPress={handleDeleteAccount}
              disabled={deleting}
              accessibilityRole="button"
              accessibilityLabel={deleting ? 'Deleting account…' : 'Delete account'}
              accessibilityState={{ disabled: deleting }}>
              <Ionicons name="trash-outline" size={20} color={Colors.danger} />
              {deleting ? (
                <ActivityIndicator size="small" color={Colors.danger} style={{ marginLeft: 12 }} />
              ) : (
                <Text style={[styles.rowText, styles.dangerText]}>Delete Account</Text>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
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
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: PAGE_BOTTOM_PADDING,
  },
  upgradeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.primary + '18',
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 20,
  },
  upgradeCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  upgradeTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  upgradeSubtitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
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
  rowText: {
    flex: 1,
    fontSize: 15,
    color: Colors.white,
  },
  dangerText: {
    color: Colors.danger,
  },
  goalsHint: {
    fontSize: 13,
    color: Colors.textMuted,
    marginBottom: 8,
  },
  notificationRowContent: {
    flex: 1,
    marginRight: 12,
  },
  notificationHint: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  testSectionHint: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
    marginBottom: 8,
  },
  testButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  testBtn: {
    backgroundColor: Colors.backgroundTertiary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  testBtnText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  goalsCard: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  goalsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  goalTypeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  goalTypeActive: {
    backgroundColor: Colors.primary + '30',
    borderColor: Colors.primary,
  },
  goalTypeText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  goalTypeTextActive: {
    fontSize: 13,
    color: Colors.primary,
    fontWeight: '600',
  },
  goalsInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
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
  addGoalBtnDisabled: {
    opacity: 0.5,
  },
  addGoalText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },
  goalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  goalItemText: {
    fontSize: 14,
    color: Colors.text,
  },
  removeGoalText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 48,
  },
});
