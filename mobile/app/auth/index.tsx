import { Colors } from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { friendlyAuthError } from '@/utils/authErrors';

export default function AuthEmail() {
  const [email, setEmail] = useState('');
  const [anonLoading, setAnonLoading] = useState(false);
  const { signInWithProvider, signInAnonymously } = useAuth();
  const router = useRouter();

  const handleOAuthSignIn = async (provider: 'google' | 'github') => {
    try {
      await signInWithProvider(provider);
    } catch (error: any) {
      Alert.alert('Sign In Failed', friendlyAuthError(error));
    }
  };

  const handleTryAnonymously = async () => {
    setAnonLoading(true);
    try {
      await signInAnonymously();
    } catch (error: any) {
      Alert.alert('Error', friendlyAuthError(error));
    } finally {
      setAnonLoading(false);
    }
  };

  const handleContinue = async () => {
    if (!email) {
      Alert.alert('Error', 'Please enter your email');
      return;
    }

    router.push(`/auth/password?email=${encodeURIComponent(email)}`);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>ScopedIn</Text>

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={Colors.textSecondary}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          accessibilityLabel="Email"
        />

        <TouchableOpacity
          style={[styles.button]}
          onPress={handleContinue}
          accessibilityRole="button"
          accessibilityLabel="Continue">
          <Text style={styles.buttonText}>Continue</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.dividerText}>or continue with</Text>
        <View style={styles.line} />
      </View>

      <View style={styles.oauthContainer}>
        <TouchableOpacity
          style={styles.oauthButton}
          onPress={() => handleOAuthSignIn('google')}
          accessibilityRole="button"
          accessibilityLabel="Continue with Google">
          <Ionicons name="logo-google" size={24} color={Colors.text} />
          <Text style={styles.oauthButtonText}>Google</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.oauthButton}
          onPress={() => handleOAuthSignIn('github')}
          accessibilityRole="button"
          accessibilityLabel="Continue with GitHub">
          <FontAwesome name="github" size={24} color={Colors.text} />
          <Text style={styles.oauthButtonText}>GitHub</Text>
        </TouchableOpacity>
      </View>

      <Link href="/auth/sign-up" asChild>
        <TouchableOpacity
          style={styles.linkButton}
          accessibilityRole="link"
          accessibilityLabel="Don't have an account? Sign Up">
          <Text style={styles.linkText}>Don&apos;t have an account? Sign Up</Text>
        </TouchableOpacity>
      </Link>

      <TouchableOpacity
        style={styles.privacyLink}
        onPress={() => Linking.openURL('https://scopedin.app/privacy')}
        accessibilityRole="link"
        accessibilityLabel="Privacy Policy">
        <Text style={styles.privacyLinkText}>Privacy Policy</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.anonButton}
        onPress={handleTryAnonymously}
        disabled={anonLoading}
        accessibilityRole="button"
        accessibilityLabel="Try without signing in">
        <Text style={styles.anonButtonText}>
          {anonLoading ? 'Loading...' : 'Try without signing in'}
        </Text>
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
  title: {
    fontSize: 40,
    fontWeight: 'bold',
    marginBottom: 40,
    textAlign: 'center',
    color: Colors.primary,
  },
  form: {
    gap: 15,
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
  button: {
    backgroundColor: Colors.primary,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: 'bold',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 30,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    marginHorizontal: 10,
    color: Colors.textSecondary,
  },
  oauthContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  oauthButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  oauthButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  linkButton: {
    marginTop: 30,
    alignItems: 'center',
  },
  linkText: {
    color: Colors.primary,
    fontSize: 16,
  },
  privacyLink: {
    marginTop: 16,
    alignItems: 'center',
  },
  privacyLinkText: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  anonButton: {
    marginTop: 24,
    alignItems: 'center',
    paddingVertical: 12,
  },
  anonButtonText: {
    color: Colors.textSecondary,
    fontSize: 15,
    textDecorationLine: 'underline',
  },
});
