import { Colors } from '@/constants/colors';
import { getMobileSupportSubmissionUrl } from '@/lib/supportSubmission';
import { SUPPORT_EMAIL } from '@shared/constants/support';
import { contactSubmissionBodySchema } from '@shared/validation/contactSubmission';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Toast from 'react-native-toast-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type SupportInAppVariant = 'support' | 'feedback';

type SupportInAppModalProps = {
  visible: boolean;
  onClose: () => void;
  variant: SupportInAppVariant;
  accessToken: string | undefined | null;
  accountEmail: string | null | undefined;
  onChooseEmailInstead: (variant: SupportInAppVariant) => void;
};

export function SupportInAppModal({
  visible,
  onClose,
  variant,
  accessToken,
  accountEmail,
  onChooseEmailInstead,
}: SupportInAppModalProps) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const title = variant === 'support' ? 'Contact support' : 'Send feedback';
  const hasAccountEmail = Boolean(accountEmail?.trim());

  useEffect(() => {
    if (visible) {
      setMessage('');
      setEmail('');
      setFieldError(null);
    }
  }, [visible]);

  const resetAndClose = useCallback(() => {
    setMessage('');
    setEmail('');
    setFieldError(null);
    onClose();
  }, [onClose]);

  const handleSubmit = useCallback(async () => {
    setFieldError(null);
    const trimmed = message.trim();
    const emailPayload = hasAccountEmail ? '' : email.trim();

    const parsed = contactSubmissionBodySchema.safeParse({
      kind: variant,
      message: trimmed,
      email: emailPayload,
    });

    if (!parsed.success) {
      const first = parsed.error.flatten().fieldErrors;
      const msg = first.message?.[0] ?? first.email?.[0] ?? 'Check your message and try again.';
      setFieldError(msg);
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const res = await fetch(getMobileSupportSubmissionUrl(), {
        method: 'POST',
        headers,
        body: JSON.stringify(parsed.data),
      });

      const body = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        throw new Error(body.error ?? 'Could not send. Try again.');
      }

      Toast.show({
        type: 'success',
        text1: variant === 'support' ? 'Message sent' : 'Thanks for the feedback',
        visibilityTime: 2500,
      });
      resetAndClose();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Something went wrong';
      setFieldError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [accessToken, email, hasAccountEmail, message, resetAndClose, variant]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={resetAndClose}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
          <Pressable
            onPress={resetAndClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close">
            <Ionicons name="close" size={28} color={Colors.textSecondary} />
          </Pressable>
          <Text style={styles.headerTitle}>{title}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.hint}>Your message is saved securely. We read every submission.</Text>

          {!hasAccountEmail && (
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={Colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!submitting}
                accessibilityLabel="Your email address"
              />
            </View>
          )}

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Message</Text>
            <TextInput
              style={[styles.input, styles.messageInput]}
              value={message}
              onChangeText={setMessage}
              placeholder="Write at least a few words…"
              placeholderTextColor={Colors.textMuted}
              multiline
              textAlignVertical="top"
              editable={!submitting}
              accessibilityLabel="Message"
            />
          </View>

          {fieldError ? <Text style={styles.errorText}>{fieldError}</Text> : null}

          <Pressable
            style={[styles.primaryBtn, submitting && styles.primaryBtnDisabled]}
            onPress={() => void handleSubmit()}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Send message">
            {submitting ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Send</Text>
            )}
          </Pressable>

          <Pressable
            style={styles.secondaryBtn}
            onPress={() => {
              const v = variant;
              resetAndClose();
              onChooseEmailInstead(v);
            }}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Use email app instead">
            <Text style={styles.secondaryBtnText}>Use email app instead</Text>
            <Text style={styles.secondaryHint}>{SUPPORT_EMAIL}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.text,
  },
  headerSpacer: {
    width: 28,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  hint: {
    fontSize: 13,
    color: Colors.textMuted,
    marginBottom: 16,
    lineHeight: 18,
  },
  fieldBlock: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.text,
  },
  messageInput: {
    minHeight: 140,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13,
    marginBottom: 12,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnDisabled: {
    opacity: 0.7,
  },
  primaryBtnText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryBtn: {
    marginTop: 20,
    alignItems: 'center',
    paddingVertical: 8,
  },
  secondaryBtnText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '600',
  },
  secondaryHint: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 4,
  },
});
