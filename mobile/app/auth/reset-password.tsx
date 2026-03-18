import { Colors } from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase-client';
import { friendlyAuthError } from '@/utils/authErrors';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const MIN_PASSWORD_LENGTH = 6;

function PasswordCheck({ met, label }: { met: boolean; label: string }) {
  return (
    <View style={styles.checkRow}>
      <Ionicons
        name={met ? 'checkmark-circle' : 'ellipse-outline'}
        size={16}
        color={met ? Colors.success : Colors.textSecondary}
      />
      <Text style={[styles.checkLabel, met && styles.checkLabelMet]}>{label}</Text>
    </View>
  );
}

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [success, setSuccess] = useState(false);
  const [noSession, setNoSession] = useState(false);
  const { updatePassword, signOut } = useAuth();
  const router = useRouter();

  useMountEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) setNoSession(true);
    });
  });

  const hasMinLength = password.length >= MIN_PASSWORD_LENGTH;
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const canSubmit = hasMinLength && passwordsMatch && !loading;

  const handleReset = async () => {
    if (!canSubmit) return;

    setLoading(true);
    try {
      await updatePassword(password);
      await signOut();
      setSuccess(true);
    } catch (error: any) {
      Alert.alert('Reset Failed', friendlyAuthError(error));
      setLoading(false);
    }
  };

  if (noSession) {
    return (
      <View style={styles.container}>
        <View style={styles.iconContainer}>
          <Ionicons name="lock-closed-outline" size={48} color={Colors.textSecondary} />
        </View>
        <Text style={styles.title}>Link Expired</Text>
        <Text style={[styles.subtitle, styles.expiredSubtitle]}>
          This link has expired or has already been used. Request a new password reset.
        </Text>
        <TouchableOpacity
          onPress={() => router.replace('/auth/forgot-password')}
          style={styles.button}>
          <Text style={styles.buttonText}>Request new reset link</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.replace('/auth/password')}
          style={styles.backToLogin}>
          <Text style={styles.backToLoginText}>Back to sign in</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (success) {
    return (
      <View style={styles.container}>
        <View style={styles.iconContainer}>
          <Ionicons name="checkmark-circle" size={64} color={Colors.success} />
        </View>
        <Text style={styles.successTitle}>Password Successfully Reset</Text>
        <Text style={styles.subtitle}>
          {'You can close this page now. Sign in with your new password on the login page.'}
        </Text>
        <TouchableOpacity
          onPress={() => router.replace('/auth/password')}
          style={styles.backToLogin}>
          <Text style={styles.backToLoginText}>Go to login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Ionicons name="lock-open-outline" size={48} color={Colors.primary} />
      </View>

      <Text style={styles.title}>Set New Password</Text>
      <Text style={styles.subtitle}>
        {
          "Choose a strong password to secure your account. You'll sign in with it on the next page."
        }
      </Text>

      <View style={styles.form}>
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.input}
            placeholder="New password"
            placeholderTextColor={Colors.textSecondary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoComplete="new-password"
            autoFocus
            accessibilityLabel="New password"
          />
          <Pressable
            style={styles.eyeButton}
            onPress={() => setShowPassword(!showPassword)}
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={Colors.textSecondary}
            />
          </Pressable>
        </View>

        <TextInput
          style={styles.input}
          placeholder="Confirm password"
          placeholderTextColor={Colors.textSecondary}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showPassword}
          autoComplete="new-password"
          accessibilityLabel="Confirm password"
        />

        <View style={styles.checks}>
          <PasswordCheck met={hasMinLength} label={`At least ${MIN_PASSWORD_LENGTH} characters`} />
          <PasswordCheck met={passwordsMatch} label="Passwords match" />
        </View>

        <TouchableOpacity
          style={[styles.button, !canSubmit && styles.buttonDisabled]}
          onPress={handleReset}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel={loading ? 'Updating password…' : 'Update Password'}
          accessibilityState={{ disabled: !canSubmit }}>
          <Text style={styles.buttonText}>{loading ? 'Updating…' : 'Update Password'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: Colors.background,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
    color: Colors.primary,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
    paddingHorizontal: 10,
  },
  expiredSubtitle: {
    marginBottom: 24,
  },
  form: {
    gap: 14,
  },
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
    color: Colors.text,
    padding: 15,
    borderRadius: 10,
    fontSize: 16,
  },
  eyeButton: {
    position: 'absolute',
    right: 14,
    padding: 4,
  },
  checks: {
    gap: 8,
    marginTop: 4,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  checkLabelMet: {
    color: Colors.success,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
    color: Colors.success,
  },
  backToLogin: {
    marginTop: 24,
    paddingVertical: 12,
  },
  backToLoginText: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  button: {
    backgroundColor: Colors.primary,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: 'bold',
  },
});
