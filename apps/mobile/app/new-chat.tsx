import { Ionicons } from '@expo/vector-icons';
import type { UserDTO } from '@loopin/shared';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppleInput,
  Avatar,
  Chip,
  PrimaryButton,
} from '../src/components/ui/AppleComponents';
import { api } from '../src/lib/api';
import { Colors, Radii, Spacing } from '../src/theme/tokens';

export default function NewChatScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<'DIRECT' | 'GROUP'>('DIRECT');
  const [groupTitle, setGroupTitle] = useState('');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchUsers(query);
        setUsers(res.users);
      } catch {
        // Ignore
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  const handleUserPress = async (target: UserDTO) => {
    if (mode === 'DIRECT') {
      setCreating(true);
      setError('');
      try {
        const res = await api.createConversation({
          type: 'DIRECT',
          memberIds: [target.id],
        });
        router.replace(`/chat/${res.conversation.id}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to start chat');
        setCreating(false);
      }
      return;
    }

    setSelectedIds((prev) =>
      prev.includes(target.id)
        ? prev.filter((id) => id !== target.id)
        : [...prev, target.id]
    );
  };

  const handleCreateGroup = async () => {
    if (groupTitle.trim().length < 2) {
      setError('Group name must be at least 2 characters');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Select at least one member');
      return;
    }

    setCreating(true);
    setError('');
    try {
      const res = await api.createConversation({
        type: 'GROUP',
        title: groupTitle.trim(),
        memberIds: selectedIds,
      });
      router.replace(`/chat/${res.conversation.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create group');
      setCreating(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={24} color={Colors.secondary} />
        </Pressable>
        <Text style={styles.title}>New conversation</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.controls}>
        <View style={styles.modeRow}>
          <Chip
            label="Direct message"
            selected={mode === 'DIRECT'}
            onPress={() => {
              setMode('DIRECT');
              setSelectedIds([]);
              setError('');
            }}
          />
          <Chip
            label="Group chat"
            selected={mode === 'GROUP'}
            onPress={() => {
              setMode('GROUP');
              setError('');
            }}
          />
        </View>

        {mode === 'GROUP' ? (
          <AppleInput
            placeholder="Group name (e.g. Design Review)"
            value={groupTitle}
            onChangeText={setGroupTitle}
          />
        ) : null}

        <AppleInput
          placeholder="Search people by name or email"
          value={query}
          onChangeText={setQuery}
        />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>

      <FlatList
        data={users}
        keyExtractor={(u) => u.id}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        renderItem={({ item }) => {
          const isSelected = selectedIds.includes(item.id);
          return (
            <Pressable
              onPress={() => handleUserPress(item)}
              disabled={creating}
              style={({ pressed }) => [
                styles.userRow,
                pressed && { backgroundColor: Colors.surfaceSubtle },
              ]}
            >
              <Avatar
                name={item.name}
                color={item.avatarColor}
                size={44}
                isOnline={item.isOnline}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{item.name}</Text>
                <Text style={styles.userEmail}>{item.email}</Text>
              </View>
              {mode === 'GROUP' ? (
                <Ionicons
                  name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={isSelected ? Colors.primary : Colors.muted}
                />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
              )}
            </Pressable>
          );
        }}
      />

      {mode === 'GROUP' ? (
        <View style={styles.footer}>
          <PrimaryButton
            title={`Create group (${selectedIds.length} selected)`}
            loading={creating}
            onPress={handleCreateGroup}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.gutter,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text,
  },
  controls: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: 14,
    gap: 12,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
  },
  sep: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: Spacing.gutter + 56,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingVertical: 12,
    gap: 12,
  },
  userName: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.text,
  },
  userEmail: {
    fontSize: 13,
    color: Colors.muted,
  },
  footer: {
    padding: Spacing.gutter,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
});
