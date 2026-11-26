import { Ionicons } from '@expo/vector-icons';
import type { ConversationSummaryDTO } from '@loopin/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppleInput, Avatar } from '../../src/components/ui/AppleComponents';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/lib/api';
import { cacheConversations, getCachedConversations } from '../../src/lib/sqlite';
import { Colors, Radii, Spacing } from '../../src/theme/tokens';

function getConversationDisplay(
  conv: ConversationSummaryDTO,
  myId: string
): { title: string; color: string; isOnline: boolean } {
  if (conv.type === 'GROUP') {
    return {
      title: conv.title || 'Group chat',
      color: Colors.primary,
      isOnline: false,
    };
  }
  const peer = conv.members.find((m) => m.userId !== myId)?.user;
  return {
    title: peer?.name || 'Direct chat',
    color: peer?.avatarColor || Colors.primary,
    isOnline: Boolean(peer?.isOnline),
  };
}

function getPreviewText(conv: ConversationSummaryDTO): string {
  const m = conv.lastMessage;
  if (!m) return 'No messages yet';
  if (m.deletedAt) return 'Message deleted';
  switch (m.type) {
    case 'IMAGE':
      return `${m.sender.name.split(' ')[0]}: Photo`;
    case 'AUDIO':
      return `${m.sender.name.split(' ')[0]}: Voice note`;
    case 'POLL':
      return `Poll: ${m.poll?.question || m.body}`;
    case 'TASK':
      return `Task: ${m.task?.title || m.body}`;
    default:
      return `${m.sender.name.split(' ')[0]}: ${m.body}`;
  }
}

function formatRelative(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function ChatsScreen() {
  const router = useRouter();
  const { user, isOnline, isSocketConnected, socket } = useAuth();

  const [conversations, setConversations] = useState<ConversationSummaryDTO[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadConversations = useCallback(async () => {
    const cached = await getCachedConversations();
    if (cached.length > 0) {
      setConversations((prev) => (prev.length === 0 ? cached : prev));
    }

    try {
      const res = await api.listConversations();
      setConversations(res.conversations);
      await cacheConversations(res.conversations);
    } catch {
      // Stay on cached SQLite data cleanly when offline
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadConversations();
    }, [loadConversations])
  );

  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = () => {
      void loadConversations();
    };
    const handleNewConv = (conv: ConversationSummaryDTO) => {
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
    };
    const handlePresence = (payload: {
      userId: string;
      isOnline: boolean;
      lastSeenAt: string;
    }) => {
      setConversations((prev) =>
        prev.map((c) => ({
          ...c,
          members: c.members.map((m) =>
            m.userId === payload.userId
              ? {
                  ...m,
                  user: {
                    ...m.user,
                    isOnline: payload.isOnline,
                    lastSeenAt: payload.lastSeenAt,
                  },
                }
              : m
          ),
        }))
      );
    };

    socket.on('message:new', handleNewMessage);
    socket.on('conversation:new', handleNewConv);
    socket.on('presence:update', handlePresence);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('conversation:new', handleNewConv);
      socket.off('presence:update', handlePresence);
    };
  }, [socket, loadConversations]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadConversations();
    setRefreshing(false);
  };

  const filtered = useMemo(() => {
    if (!user) return [];
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const { title } = getConversationDisplay(c, user.id);
      return title.toLowerCase().includes(q);
    });
  }, [conversations, search, user]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Chats</Text>
          <Text style={styles.statusSub}>
            {!isOnline
              ? 'Offline — showing cached chats'
              : isSocketConnected
                ? 'Live connected'
                : 'Connecting...'}
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/new-chat')}
          style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.75 }]}
          testID="new-chat-btn"
        >
          <Ionicons name="add" size={22} color={Colors.neutral} />
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <AppleInput
          placeholder="Search conversations"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={
          filtered.length === 0 ? styles.emptyContainer : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="chatbubble-outline" size={36} color={Colors.muted} />
            <Text style={styles.emptyTitle}>No conversations yet</Text>
            <Text style={styles.emptySubtitle}>
              Tap + to start a direct message or group chat.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          if (!user) return null;
          const display = getConversationDisplay(item, user.id);
          return (
            <Pressable
              onPress={() => router.push(`/chat/${item.id}`)}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: Colors.surfaceSubtle },
              ]}
            >
              <Avatar
                name={display.title}
                color={display.color}
                size={48}
                isOnline={display.isOnline}
              />

              <View style={styles.rowCenter}>
                <View style={styles.rowTop}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {display.title}
                  </Text>
                  <Text style={styles.rowTime}>
                    {formatRelative(item.lastMessage?.createdAt || item.updatedAt)}
                  </Text>
                </View>

                <View style={styles.rowBottom}>
                  <Text style={styles.rowPreview} numberOfLines={1}>
                    {getPreviewText(item)}
                  </Text>
                  {item.unreadCount > 0 ? (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>
                        {item.unreadCount > 99 ? '99+' : item.unreadCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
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
    paddingTop: 12,
    paddingBottom: 12,
  },
  title: {
    fontSize: 33,
    fontWeight: '600',
    color: Colors.text,
  },
  statusSub: {
    fontSize: 12,
    color: Colors.muted,
    marginTop: 2,
  },
  newBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: Spacing.gutter,
    paddingBottom: 12,
  },
  separator: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: Spacing.gutter + 60,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingVertical: 14,
    gap: 12,
  },
  rowCenter: {
    flex: 1,
    gap: 4,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
  },
  rowTime: {
    fontSize: 12,
    color: Colors.muted,
  },
  rowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rowPreview: {
    fontSize: 14,
    color: Colors.muted,
    flex: 1,
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: Radii.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadText: {
    color: Colors.neutral,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: Spacing.gutter,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.muted,
    textAlign: 'center',
  },
});
