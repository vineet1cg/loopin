import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppleInput,
  Card,
  LinkButton,
  PrimaryButton,
  SecondaryButton,
} from '../../src/components/ui/AppleComponents';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/lib/api';
import { Colors, Radii, Spacing } from '../../src/theme/tokens';

export default function LoginScreen() {
  const router = useRouter();
  const { login, apiBaseUrl, setApiUrl, resetApiUrl } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [showServerPanel, setShowServerPanel] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(apiBaseUrl);
  const [healthStatus, setHealthStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setServerUrlInput(apiBaseUrl);
  }, [apiBaseUrl]);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login(email.trim(), password);
      router.replace('/(tabs)/chats');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleTestServer = async () => {
    setHealthStatus(null);
    try {
      const saved = await setApiUrl(serverUrlInput);
      setServerUrlInput(saved);
      const res = await api.checkHealth(saved);
      setHealthStatus({
        ok: res.ok,
        message: `Connected (${res.db})`,
      });
    } catch (err) {
      setHealthStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Cannot reach server',
      });
    }
  };

  const handleResetServer = async () => {
    const def = await resetApiUrl();
    setServerUrlInput(def);
    setHealthStatus({ ok: true, message: `Reset to ${def}` });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <View style={styles.brandMark}>
              <Ionicons name="chatbubble-ellipses" size={24} color={Colors.neutral} />
            </View>
            <Text style={styles.title}>LoopIn</Text>
            <Text style={styles.subtitle}>
              Quiet, real-time group chat with tasks, live polls, and instant catch-up.
            </Text>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <AppleInput
                placeholder="you@example.com"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <AppleInput
                placeholder="Enter password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>

            <PrimaryButton
              title="Sign in"
              onPress={handleLogin}
              loading={loading}
              testID="login-submit-btn"
            />

            <View style={styles.registerRow}>
              <Text style={styles.mutedText}>New to LoopIn?</Text>
              <Link href="/(auth)/register" asChild>
                <Pressable>
                  <Text style={styles.linkText}>Create account</Text>
                </Pressable>
              </Link>
            </View>
          </View>

          <View style={styles.serverToggle}>
            <LinkButton
              title={
                showServerPanel
                  ? 'Hide server connection'
                  : 'Server connection settings'
              }
              onPress={() => setShowServerPanel((v) => !v)}
            />
          </View>

          {showServerPanel ? (
            <Card style={styles.serverCard}>
              <Text style={styles.label}>Backend API URL</Text>
              <AppleInput
                value={serverUrlInput}
                onChangeText={setServerUrlInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="https://loopin-api.onrender.com"
              />
              <View style={styles.serverActions}>
                <SecondaryButton
                  title="Save & test"
                  onPress={handleTestServer}
                  style={{ flex: 1 }}
                />
                <SecondaryButton title="Reset" onPress={handleResetServer} />
              </View>
              {healthStatus ? (
                <Text
                  style={[
                    styles.healthText,
                    { color: healthStatus.ok ? Colors.success : Colors.error },
                  ]}
                >
                  {healthStatus.message}
                </Text>
              ) : null}
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: 48,
    paddingBottom: 40,
    gap: 28,
  },
  hero: {
    gap: 10,
  },
  brandMark: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 33,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 40,
  },
  subtitle: {
    fontSize: 16,
    color: Colors.muted,
    lineHeight: 23,
  },
  errorBanner: {
    backgroundColor: Colors.errorSoft,
    borderColor: Colors.error,
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: 12,
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
  },
  form: {
    gap: 16,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.text,
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  mutedText: {
    color: Colors.muted,
    fontSize: 15,
  },
  linkText: {
    color: Colors.secondary,
    fontSize: 15,
    fontWeight: '500',
  },
  serverToggle: {
    alignItems: 'center',
    marginTop: 12,
  },
  serverCard: {
    gap: 12,
  },
  serverActions: {
    flexDirection: 'row',
    gap: 10,
  },
  healthText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
