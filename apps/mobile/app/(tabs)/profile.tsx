import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppleInput,
  Avatar,
  Card,
  PrimaryButton,
  SecondaryButton,
} from '../../src/components/ui/AppleComponents';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/lib/api';
import { clearOfflineCache, getOfflineCacheStats } from '../../src/lib/sqlite';
import { Colors, Spacing } from '../../src/theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user,
    apiBaseUrl,
    isSocketConnected,
    changePassword,
    logout,
    logoutAll,
    setApiUrl,
    refreshProfile,
  } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [serverUrl, setServerUrl] = useState(apiBaseUrl);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [cacheStats, setCacheStats] = useState({
    conversations: 0,
    messages: 0,
    outbox: 0,
  });
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name);
      setBio(user.bio || '');
    }
  }, [user]);

  useEffect(() => {
    setServerUrl(apiBaseUrl);
  }, [apiBaseUrl]);

  const loadStats = async () => {
    const stats = await getOfflineCacheStats();
    setCacheStats(stats);
  };

  useEffect(() => {
    void loadStats();
  }, []);

  const handleSaveProfile = async () => {
    if (name.trim().length < 2) {
      setStatusMsg('Name must be at least 2 characters');
      return;
    }
    setSavingProfile(true);
    setStatusMsg('');
    try {
      await api.updateMe({ name: name.trim(), bio: bio.trim() });
      await refreshProfile();
      setStatusMsg('Profile updated');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 8) {
      setStatusMsg('Enter current password and a new password (min 8 chars)');
      return;
    }
    setChangingPassword(true);
    setStatusMsg('');
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password updated and other sessions signed out');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Password change failed');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSaveServer = async () => {
    try {
      const saved = await setApiUrl(serverUrl);
      const health = await api.checkHealth(saved);
      setStatusMsg(health.ok ? `Connected to ${saved}` : 'Server unhealthy');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Server unreachable');
    }
  };

  const handleClearCache = async () => {
    await clearOfflineCache();
    await loadStats();
    setStatusMsg('Offline SQLite cache cleared');
  };

  const handleLogout = async () => {
    Alert.alert('Sign out', 'Sign out of LoopIn on this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const handleLogoutAll = async () => {
    Alert.alert(
      'Sign out all devices',
      'This revokes all active sessions across every device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out all',
          style: 'destructive',
          onPress: async () => {
            await logoutAll();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  if (!user) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Profile</Text>

        <Card style={styles.identityCard}>
          <Avatar
            name={user.name}
            color={user.avatarColor}
            size={56}
            isOnline={isSocketConnected}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            <Text style={styles.socketText}>
              {isSocketConnected ? 'Real-time Socket.IO active' : 'Reconnecting...'}
            </Text>
          </View>
        </Card>

        {statusMsg ? <Text style={styles.statusMsg}>{statusMsg}</Text> : null}

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Account details</Text>
          <View style={styles.field}>
            <Text style={styles.label}>Display name</Text>
            <AppleInput value={name} onChangeText={setName} />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Bio</Text>
            <AppleInput
              value={bio}
              onChangeText={setBio}
              placeholder="Short status or role"
            />
          </View>
          <PrimaryButton
            title="Save profile"
            loading={savingProfile}
            onPress={handleSaveProfile}
          />
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Security</Text>
          <View style={styles.field}>
            <Text style={styles.label}>Current password</Text>
            <AppleInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              placeholder="Current password"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>New password</Text>
            <AppleInput
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="At least 8 characters"
            />
          </View>
          <SecondaryButton
            title={changingPassword ? 'Updating...' : 'Update password'}
            disabled={changingPassword}
            onPress={handleChangePassword}
          />
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Backend server</Text>
          <AppleInput
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <SecondaryButton title="Save & test connection" onPress={handleSaveServer} />
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Offline SQLite cache</Text>
          <Text style={styles.cacheInfo}>
            {cacheStats.conversations} chats • {cacheStats.messages} messages •{' '}
            {cacheStats.outbox} pending outbox
          </Text>
          <SecondaryButton title="Clear local cache" onPress={handleClearCache} />
        </Card>

        <View style={styles.logoutGroup}>
          <SecondaryButton title="Sign out" destructive onPress={handleLogout} />
          <SecondaryButton
            title="Sign out all devices"
            destructive
            onPress={handleLogoutAll}
          />
        </View>
      </ScrollView>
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
    paddingTop: 12,
    paddingBottom: 40,
    gap: 18,
  },
  title: {
    fontSize: 33,
    fontWeight: '600',
    color: Colors.text,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text,
  },
  userEmail: {
    fontSize: 14,
    color: Colors.muted,
  },
  socketText: {
    fontSize: 12,
    color: Colors.primary,
    marginTop: 2,
  },
  statusMsg: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
  },
  sectionCard: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.muted,
  },
  cacheInfo: {
    fontSize: 14,
    color: Colors.muted,
  },
  logoutGroup: {
    gap: 10,
  },
});
