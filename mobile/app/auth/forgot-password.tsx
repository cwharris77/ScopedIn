import { Colors } from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';
import { friendlyAuthError } from '@/utils/authErrors';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const RESEND_COOLDOWN_SEC = 60;
let passwordResetCooldownEndsAt: number | null = null;
let passwordResetSentEmail: string | null = null;

function getRemainingCooldown(): number {
  if (!passwordResetCooldownEndsAt) return 0;
  const remaining = Math.ceil((passwordResetCooldownEndsAt - Date.now()) / 1000);
  if (remaining <= 0) {
    passwordResetCooldownEndsAt = null;
    passwordResetSentEmail = null;
    return 0;
  }
  return remaining;
}

function setGlobalCooldown(email: string) {
  passwordResetCooldownEndsAt = Date.now() + RESEND_COOLDOWN_SEC * 1000;
  passwordResetSentEmail = email;
}

export default function ForgotPassword() {
  const params = useLocalSearchParams();
  const initialEmail = (params.email as string) ?? '';
  const remainingOnMount = getRemainingCooldown();
  const [email, setEmail] = useState(initialEmail || passwordResetSentEmail || '');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(remainingOnMount > 0);
  const [resendCooldown, setResendCooldown] = useState(remainingOnMount);
  const [error, setError] = useState<string | null>(null);
  const { resetPassword } = useAuth();
  const router = useRouter();

  /* eslint-disable-next-line no-restricted-syntax -- setInterval for cooldown countdown */
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => {
      setResendCooldown((prev) => {
        const next = Math.max(0, prev - 1);
        if (next === 0) {
          passwordResetCooldownEndsAt = null;
          passwordResetSentEmail = null;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  const handleSend = async () => {
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await resetPassword(email.trim());
      setSent(true);
      setGlobalCooldown(email.trim());
      setResendCooldown(RESEND_COOLDOWN_SEC);
    } catch (e: any) {
      setError(friendlyAuthError(e));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setError(null);
    setLoading(true);
    try {
      await resetPassword(email.trim());
      setGlobalCooldown(email.trim());
      setResendCooldown(RESEND_COOLDOWN_SEC);
    } catch (e: any) {
      setError(friendlyAuthError(e));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEmailApp = () => {
    if (Platform.OS === 'ios') {
      Linking.openURL('message://');
    } else {
      Linking.openURL('mailto:');
    }
  };

  if (sent) {
    return (
      <View style={styles.container}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={28} color={Colors.text} />
        </Pressable>

        <View style={styles.sentIcon}>
          <Ionicons name="mail-outline" size={56} color={Colors.primary} />
        </View>

        <Text style={styles.title}>Check Your Email</Text>
        <Text style={styles.description}>
          We sent a password reset link to{'\n'}
          <Text style={styles.emailHighlight}>{email}</Text>.
        </Text>
        <Text style={styles.hint}>
          {"The link will expire in 1 hour. If you don't see it, check your spam folder."}
        </Text>

        <TouchableOpacity style={styles.button} onPress={handleOpenEmailApp}>
          <Ionicons name="open-outline" size={18} color={Colors.white} style={styles.buttonIcon} />
          <Text style={styles.buttonText}>Open Email App</Text>
        </TouchableOpacity>

        {error && <Text style={styles.errorText}>{error}</Text>}
        <TouchableOpacity
          onPress={handleResend}
          disabled={loading || resendCooldown > 0}
          style={styles.resendButton}
          accessibilityRole="button"
          accessibilityLabel={
            resendCooldown > 0 ? `Resend available in ${resendCooldown}s` : 'Resend reset email'
          }>
          <Text
            style={[styles.linkText, (loading || resendCooldown > 0) && styles.linkTextDisabled]}>
            {loading
              ? 'Sending…'
              : resendCooldown > 0
                ? `Resend in ${resendCooldown}s`
                : "Didn't get it? Resend"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.back()} style={styles.backToLogin}>
          <Text style={styles.backToLoginText}>Back to sign in</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.backButton}
        onPress={() => router.back()}
        accessibilityLabel="Go back">
        <Ionicons name="chevron-back" size={28} color={Colors.text} />
      </Pressable>

      <Text style={styles.title}>Reset Password</Text>
      <Text style={styles.description}>
        {
          "Enter the email address associated with your account and we'll send you a link to reset your password."
        }
      </Text>

      <View style={styles.form}>
        <TextInput
          style={[styles.input, error && styles.inputError]}
          placeholder="Email"
          placeholderTextColor={Colors.textSecondary}
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            if (error) setError(null);
          }}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          autoFocus={!initialEmail}
          accessibilityLabel="Email"
        />

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleSend}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={loading ? 'Sending reset link…' : 'Send Reset Link'}
          accessibilityState={{ disabled: loading }}>
          <Text style={styles.buttonText}>{loading ? 'Sending…' : 'Send Reset Link'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={() => router.back()} style={styles.backToLogin}>
        <Text style={styles.backToLoginText}>Back to sign in</Text>
      </TouchableOpacity>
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
  backButton: {
    position: 'absolute',
    top: 60,
    left: 16,
    padding: 8,
  },
  sentIcon: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
    color: Colors.primary,
  },
  description: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
    paddingHorizontal: 10,
  },
  emailHighlight: {
    color: Colors.text,
    fontWeight: '600',
  },
  hint: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 28,
    paddingHorizontal: 20,
  },
  form: {
    gap: 12,
    marginTop: 24,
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
  inputError: {
    borderColor: Colors.danger,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13,
    marginTop: -4,
    marginLeft: 4,
  },
  button: {
    backgroundColor: Colors.primary,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonIcon: {
    marginRight: 8,
  },
  buttonText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: 'bold',
  },
  resendButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  linkText: {
    color: Colors.primary,
    fontSize: 15,
  },
  linkTextDisabled: {
    color: Colors.textSecondary,
  },
  backToLogin: {
    marginTop: 20,
    alignItems: 'center',
  },
  backToLoginText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
});
