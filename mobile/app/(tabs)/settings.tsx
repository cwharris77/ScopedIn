import { CollapsibleExportPanel } from '@/components/CollapsibleExportPanel';
import { SupportInAppModal } from '@/components/SupportInAppModal';
import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'expo-router';
import { useNotificationsEnabled } from '@/hooks/useNotificationsEnabled';
import {
  TEST_DELAY_SECONDS,
  triggerDueDateTest,
  triggerIdleTest,
  triggerMorningTest,
  triggerOverrunTest,
} from '@/notifications/testNotifications';
import { formatMorningTime } from '@/notifications/morningReminder';
import DateTimePicker from '@react-native-community/datetimepicker';
import { posthog } from '@/lib/posthog';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { getSupportMailtoUrl, SUPPORT_EMAIL } from '@shared/constants/support';
import { getSupabaseUrl, supabase } from '@/lib/supabase-client';
import { useProfile } from '@shared/hooks/useProfile';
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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function SettingsTab() {
  const { session, signOut } = useAuth();
  const router = useRouter();
  const { tier, loading: profileLoading } = useProfile();
  const {
    overrun: overrunEnabled,
    dueDate: dueDateEnabled,
    idle: idleEnabled,
    morning: morningEnabled,
    morningHour,
    morningMinute,
    setOverrun,
    setDueDate,
    setIdle,
    setMorning,
    setMorningTime,
    loading: notificationsLoading,
    permissionDenied,
  } = useNotificationsEnabled();
  const [deleting, setDeleting] = useState(false);
  const [supportModal, setSupportModal] = useState<'support' | 'feedback' | null>(null);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const handleTimePickerChange = useCallback(
    (_event: unknown, selectedDate?: Date) => {
      setShowTimePicker(false);
      if (selectedDate) {
        setMorningTime(selectedDate.getHours(), selectedDate.getMinutes());
      }
    },
    [setMorningTime]
  );

  const handleNotificationToggle = useCallback(
    (setter: (v: boolean) => Promise<void> | void) => (value: boolean) => {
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

  const openSupportEmail = useCallback(async (subject: string, alertTitle: string) => {
    const url = getSupportMailtoUrl({ subject });
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
        return;
      }
    } catch {
      // Fall through to alert with address
    }
    Alert.alert(alertTitle, `Email us at ${SUPPORT_EMAIL}`);
  }, []);

  const handleContactSupport = useCallback(() => {
    setSupportModal('support');
  }, []);

  const handleSendFeedback = useCallback(() => {
    setSupportModal('feedback');
  }, []);

  const handleSupportEmailInstead = useCallback(
    (variant: 'support' | 'feedback') => {
      if (variant === 'feedback') {
        void openSupportEmail('Feedback', 'Send feedback');
      } else {
        void openSupportEmail('ScopedIn support', 'Contact support');
      }
    },
    [openSupportEmail]
  );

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
            <View style={styles.divider} />
            <View style={styles.row}>
              <Ionicons name="sunny-outline" size={20} color={Colors.textSecondary} />
              <View style={styles.notificationRowContent}>
                <Text style={styles.rowText}>Morning kickoff</Text>
                <Text style={styles.notificationHint}>Daily prompt to start your first task</Text>
              </View>
              {!notificationsLoading && (
                <Switch
                  value={morningEnabled}
                  onValueChange={handleNotificationToggle(setMorning)}
                  trackColor={{ false: Colors.border, true: Colors.primary + '80' }}
                  thumbColor={morningEnabled ? Colors.primary : Colors.textMuted}
                  accessibilityLabel="Morning kickoff reminder"
                  accessibilityState={{ checked: morningEnabled }}
                />
              )}
            </View>
            {morningEnabled && (
              <>
                <View style={styles.divider} />
                <Pressable
                  style={styles.row}
                  onPress={() => setShowTimePicker(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`Reminder time: ${formatMorningTime(morningHour, morningMinute)}. Tap to change.`}>
                  <Ionicons name="time-outline" size={20} color={Colors.textMuted} />
                  <Text style={[styles.rowText, styles.timePickerLabel]}>
                    {formatMorningTime(morningHour, morningMinute)}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                </Pressable>
                {showTimePicker && (
                  <DateTimePicker
                    value={new Date(2000, 0, 1, morningHour, morningMinute)}
                    mode="time"
                    is24Hour={false}
                    display="spinner"
                    onChange={handleTimePickerChange}
                  />
                )}
              </>
            )}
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
                <Pressable
                  style={styles.testBtn}
                  onPress={triggerMorningTest}
                  accessibilityRole="button"
                  accessibilityLabel="Test morning kickoff reminder">
                  <Text style={styles.testBtnText}>Test morning</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>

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
          <Text style={styles.sectionTitle}>Help</Text>
          <View style={styles.card}>
            <Pressable
              style={styles.row}
              onPress={handleContactSupport}
              accessibilityRole="button"
              accessibilityLabel="Contact support"
              accessibilityHint="Choose form or email to message support">
              <Ionicons name="help-circle-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.rowText}>Contact support</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
            </Pressable>
            <View style={styles.divider} />
            <Pressable
              style={styles.row}
              onPress={handleSendFeedback}
              accessibilityRole="button"
              accessibilityLabel="Send feedback"
              accessibilityHint="Choose form or email to send product feedback">
              <Ionicons name="chatbubble-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.rowText}>Send feedback</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
            </Pressable>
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
          <View style={styles.exportBelowActions}>
            <CollapsibleExportPanel />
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

      <SupportInAppModal
        visible={supportModal !== null}
        onClose={() => setSupportModal(null)}
        variant={supportModal ?? 'support'}
        accessToken={session?.access_token}
        accountEmail={session?.user?.email}
        onChooseEmailInstead={handleSupportEmailInstead}
      />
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
  notificationRowContent: {
    flex: 1,
    marginRight: 12,
  },
  notificationHint: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  timePickerLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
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
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 48,
  },
  exportBelowActions: {
    marginTop: 12,
  },
});
