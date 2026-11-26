import { Ionicons } from '@expo/vector-icons';
import type {
  CatchUpSummaryDTO,
  ConversationSummaryDTO,
  MessageDTO,
  PollDTO,
  ReactionSummaryDTO,
  SendMessageInput,
  TaskDTO,
  TaskStatus,
} from '@loopin/shared';
import { QUICK_REACTION_EMOJIS } from '@loopin/shared';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CatchUpModal } from '../../src/components/chat/CatchUpModal';
import { MessageBubble } from '../../src/components/chat/MessageBubble';
import {
  ConversationTasksModal,
  CreatePollModal,
  CreateTaskModal,
  ImagePreviewModal,
} from '../../src/components/chat/Modals';
import { AppleInput, Avatar } from '../../src/components/ui/AppleComponents';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/lib/api';
import {
  cacheConversations,
  cacheMessages,
  enqueueOutboxMessage,
  getCachedConversations,
  getCachedMessages,
  listOutboxMessages,
} from '../../src/lib/sqlite';
import { Colors, Radii, Spacing } from '../../src/theme/tokens';

function makeTempId(): string {
  return `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = String(id || '');
  const router = useRouter();
  const { user, apiBaseUrl, isOnline, socket } = useAuth();

  const [conversation, setConversation] = useState<ConversationSummaryDTO | null>(null);
  const [messages, setMessages] = useState<MessageDTO[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<MessageDTO | null>(null);
  const [editingMsg, setEditingMsg] = useState<MessageDTO | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<MessageDTO | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});

  // Modals
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskInitialTitle, setTaskInitialTitle] = useState<string | undefined>(undefined);
  const [taskSourceMsgId, setTaskSourceMsgId] = useState<string | null>(null);
  const [tasksDrawerOpen, setTasksDrawerOpen] = useState(false);
  const [conversationTasks, setConversationTasks] = useState<TaskDTO[]>([]);
  const [catchUpOpen, setCatchUpOpen] = useState(false);
  const [catchUpLoading, setCatchUpLoading] = useState(false);
  const [catchUpData, setCatchUpData] = useState<CatchUpSummaryDTO | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const mergePendingOutbox = useCallback(
    async (serverMsgs: MessageDTO[]): Promise<MessageDTO[]> => {
      if (!user) return serverMsgs;
      const outbox = await listOutboxMessages(conversationId);
      const serverTempIds = new Set(
        serverMsgs.map((m) => m.clientTempId).filter(Boolean)
      );
      const pendingDtos: MessageDTO[] = outbox
        .filter((o) => !serverTempIds.has(o.clientTempId))
        .map((o) => ({
          id: o.clientTempId,
          conversationId,
          senderId: user.id,
          sender: user,
          clientTempId: o.clientTempId,
          type: o.payload.type || 'TEXT',
          body: o.payload.body || '',
          mediaUrl: o.payload.mediaUrl || null,
          mediaMimeType: o.payload.mediaMimeType || null,
          mediaDurationMs: o.payload.mediaDurationMs || null,
          replyToId: o.payload.replyToId || null,
          replyTo: null,
          reactions: [],
          poll: null,
          task: null,
          editedAt: null,
          deletedAt: null,
          createdAt: o.createdAt,
          localStatus: 'PENDING',
        }));

      return [...pendingDtos.reverse(), ...serverMsgs];
    },
    [conversationId, user]
  );

  const loadInitial = useCallback(async () => {
    if (!conversationId) return;

    const [cachedConvs, cached] = await Promise.all([
      getCachedConversations(),
      getCachedMessages(conversationId, 50),
    ]);

    const cachedConv = cachedConvs.find((c) => c.id === conversationId);
    if (cachedConv) {
      setConversation((prev) => prev ?? cachedConv);
    }

    if (cached.length > 0) {
      const mergedCached = await mergePendingOutbox(cached);
      setMessages((prev) => (prev.length === 0 ? mergedCached : prev));
    }

    try {
      const [convRes, msgRes] = await Promise.all([
        api.getConversation(conversationId),
        api.listMessages(conversationId),
      ]);
      setConversation(convRes.conversation);
      setNextCursor(msgRes.nextCursor);
      await Promise.all([
        cacheConversations([convRes.conversation]),
        cacheMessages(conversationId, msgRes.messages),
      ]);
      const merged = await mergePendingOutbox(msgRes.messages);
      setMessages(merged);

      await api.markRead(conversationId).catch(() => {});
      socket?.emit('message:read', { conversationId });
    } catch {
      // Remain on SQLite cached view if offline
    }
  }, [conversationId, mergePendingOutbox, socket]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const wasSearchOpenRef = useRef(false);

  // Search filter query & restore when search closes
  useEffect(() => {
    if (!searchOpen) {
      if (wasSearchOpenRef.current) {
        wasSearchOpenRef.current = false;
        void loadInitial();
      }
      return;
    }
    wasSearchOpenRef.current = true;
    const timer = setTimeout(async () => {
      const q = searchQuery.trim();
      if (!q) {
        await loadInitial();
        return;
      }
      try {
        const res = await api.listMessages(conversationId, { q });
        setMessages(res.messages);
        setNextCursor(res.nextCursor);
      } catch {
        // Ignore offline search error
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchOpen, searchQuery, conversationId, loadInitial]);

  // Socket.IO room & live event subscriptions
  useEffect(() => {
    if (!socket || !conversationId) return;

    socket.emit('conversation:join', { conversationId });

    const onNewMessage = (msg: MessageDTO) => {
      if (msg.conversationId !== conversationId) return;
      setMessages((prev) => {
        const filtered = prev.filter(
          (m) =>
            m.id !== msg.id &&
            (!msg.clientTempId || m.clientTempId !== msg.clientTempId)
        );
        return [msg, ...filtered];
      });
      void cacheMessages(conversationId, [msg]);
      if (msg.senderId !== user?.id) {
        socket.emit('message:read', { conversationId });
      }
    };

    const onUpdatedMessage = (msg: MessageDTO) => {
      if (msg.conversationId !== conversationId) return;
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
      void cacheMessages(conversationId, [msg]);
    };

    const onDeletedMessage = (payload: {
      id: string;
      conversationId: string;
      deletedAt: string;
    }) => {
      if (payload.conversationId !== conversationId) return;
      setMessages((prev) => {
        const updatedList = prev.map((m) =>
          m.id === payload.id
            ? {
                ...m,
                deletedAt: payload.deletedAt,
                body: 'This message was deleted',
                mediaUrl: null,
                poll: null,
                task: null,
                reactions: [],
              }
            : m
        );
        const target = updatedList.find((m) => m.id === payload.id);
        if (target) void cacheMessages(conversationId, [target]);
        return updatedList;
      });
    };

    const onReaction = (payload: {
      messageId: string;
      conversationId: string;
      reactions: ReactionSummaryDTO[];
    }) => {
      if (payload.conversationId !== conversationId) return;
      const myId = user?.id ?? '';
      const normalizedReactions = payload.reactions.map((r) => ({
        ...r,
        reactedByMe: r.userIds ? r.userIds.includes(myId) : r.reactedByMe,
      }));
      setMessages((prev) => {
        const updatedList = prev.map((m) =>
          m.id === payload.messageId ? { ...m, reactions: normalizedReactions } : m
        );
        const target = updatedList.find((m) => m.id === payload.messageId);
        if (target) void cacheMessages(conversationId, [target]);
        return updatedList;
      });
    };

    const onCardUpdated = (payload: {
      conversationId: string;
      type: 'POLL' | 'TASK';
      messageId?: string | null;
      poll?: PollDTO;
      task?: TaskDTO;
    }) => {
      if (payload.conversationId !== conversationId) return;
      if (payload.type === 'POLL' && payload.poll && payload.messageId) {
        const myId = user?.id ?? '';
        const normalizedPoll: PollDTO = {
          ...payload.poll,
          options: payload.poll.options.map((opt) => ({
            ...opt,
            votedByMe: opt.voterIds ? opt.voterIds.includes(myId) : opt.votedByMe,
          })),
        };
        setMessages((prev) => {
          const updatedList = prev.map((m) =>
            m.id === payload.messageId ? { ...m, poll: normalizedPoll } : m
          );
          const target = updatedList.find((m) => m.id === payload.messageId);
          if (target) void cacheMessages(conversationId, [target]);
          return updatedList;
        });
      }
      if (payload.type === 'TASK' && payload.task) {
        setMessages((prev) => {
          const updatedList = prev.map((m) =>
            m.id === payload.messageId || m.task?.id === payload.task!.id
              ? { ...m, task: payload.task! }
              : m
          );
          const target = updatedList.find(
            (m) => m.id === payload.messageId || m.task?.id === payload.task!.id
          );
          if (target) void cacheMessages(conversationId, [target]);
          return updatedList;
        });
        setConversationTasks((prev) =>
          prev.map((t) => (t.id === payload.task!.id ? payload.task! : t))
        );
      }
    };

    const onTyping = (payload: {
      conversationId: string;
      userId: string;
      userName: string;
      isTyping: boolean;
    }) => {
      if (payload.conversationId !== conversationId || payload.userId === user?.id) {
        return;
      }
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (payload.isTyping) {
          next[payload.userId] = payload.userName.split(' ')[0];
        } else {
          delete next[payload.userId];
        }
        return next;
      });
    };

    const onRead = (payload: {
      conversationId: string;
      userId: string;
      lastReadAt: string;
    }) => {
      if (payload.conversationId !== conversationId) return;
      setConversation((prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((m) =>
                m.userId === payload.userId
                  ? { ...m, lastReadAt: payload.lastReadAt }
                  : m
              ),
            }
          : prev
      );
    };

    socket.on('message:new', onNewMessage);
    socket.on('message:updated', onUpdatedMessage);
    socket.on('message:deleted', onDeletedMessage);
    socket.on('message:reaction', onReaction);
    socket.on('card:updated', onCardUpdated);
    socket.on('typing:update', onTyping);
    socket.on('message:read', onRead);

    return () => {
      socket.emit('conversation:leave', { conversationId });
      socket.off('message:new', onNewMessage);
      socket.off('message:updated', onUpdatedMessage);
      socket.off('message:deleted', onDeletedMessage);
      socket.off('message:reaction', onReaction);
      socket.off('card:updated', onCardUpdated);
      socket.off('typing:update', onTyping);
      socket.off('message:read', onRead);
    };
  }, [socket, conversationId, user?.id]);

  const headerInfo = useMemo(() => {
    if (!conversation || !user) {
      return { title: 'Chat', subtitle: '', avatarColor: Colors.primary, isOnline: false };
    }
    const typingList = Object.values(typingUsers);
    if (typingList.length > 0) {
      return {
        title:
          conversation.type === 'GROUP'
            ? conversation.title || 'Group'
            : conversation.members.find((m) => m.userId !== user.id)?.user.name || 'Chat',
        subtitle: `${typingList[0]} is typing...`,
        avatarColor: Colors.primary,
        isOnline: true,
        isTyping: true,
      };
    }

    if (conversation.type === 'GROUP') {
      return {
        title: conversation.title || 'Group chat',
        subtitle: `${conversation.members.length} members`,
        avatarColor: Colors.primary,
        isOnline: false,
        isTyping: false,
      };
    }
    const peer = conversation.members.find((m) => m.userId !== user.id)?.user;
    return {
      title: peer?.name || 'Direct chat',
      subtitle: peer?.isOnline ? 'Online' : 'Offline',
      avatarColor: peer?.avatarColor || Colors.primary,
      isOnline: Boolean(peer?.isOnline),
      isTyping: false,
    };
  }, [conversation, typingUsers, user]);

  const otherMaxReadAt = useMemo(() => {
    if (!conversation || !user) return 0;
    const times = conversation.members
      .filter((m) => m.userId !== user.id)
      .map((m) => new Date(m.lastReadAt).getTime());
    return times.length > 0 ? Math.max(...times) : 0;
  }, [conversation, user]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await api.listMessages(conversationId, {
        cursor: nextCursor,
        q: searchOpen && searchQuery.trim() ? searchQuery.trim() : undefined,
      });
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        const extra = res.messages.filter((m) => !ids.has(m.id));
        return [...prev, ...extra];
      });
      setNextCursor(res.nextCursor);
    } catch {
      // Ignore
    } finally {
      setLoadingMore(false);
    }
  };

  const handleTextChange = (txt: string) => {
    setInputText(txt);
    if (!socket || !conversationId) return;

    if (txt.trim().length > 0 && !isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('typing:start', { conversationId });
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        socket.emit('typing:stop', { conversationId });
      }
    }, 1500);
  };

  const dispatchMessage = async (payload: SendMessageInput) => {
    if (!user) return;
    const clientTempId = payload.clientTempId || makeTempId();
    const fullPayload: SendMessageInput = { ...payload, clientTempId };

    // Optimistic bubble for TEXT / IMAGE / AUDIO
    const optimistic: MessageDTO = {
      id: clientTempId,
      conversationId,
      senderId: user.id,
      sender: user,
      clientTempId,
      type: fullPayload.type || 'TEXT',
      body: fullPayload.body || '',
      mediaUrl: fullPayload.mediaUrl || null,
      mediaMimeType: fullPayload.mediaMimeType || null,
      mediaDurationMs: fullPayload.mediaDurationMs || null,
      replyToId: fullPayload.replyToId || null,
      replyTo: replyTo
        ? {
            id: replyTo.id,
            senderId: replyTo.senderId,
            senderName: replyTo.sender.name,
            type: replyTo.type,
            body: replyTo.body,
            deletedAt: replyTo.deletedAt,
          }
        : null,
      reactions: [],
      poll: null,
      task: null,
      editedAt: null,
      deletedAt: null,
      createdAt: new Date().toISOString(),
      localStatus: 'PENDING',
    };

    if (fullPayload.type !== 'POLL') {
      setMessages((prev) => [optimistic, ...prev]);
    }

    if (!isOnline) {
      await enqueueOutboxMessage({
        clientTempId,
        conversationId,
        payload: fullPayload,
        status: 'PENDING',
        createdAt: optimistic.createdAt,
      });
      return;
    }

    try {
      const res = await api.sendMessage(conversationId, fullPayload);
      setMessages((prev) => {
        const cleaned = prev.filter(
          (m) => m.id !== res.message.id && m.clientTempId !== clientTempId
        );
        return [res.message, ...cleaned];
      });
      await cacheMessages(conversationId, [res.message]);
    } catch {
      // Queue in SQLite sync_outbox for automatic retry on reconnect
      await enqueueOutboxMessage({
        clientTempId,
        conversationId,
        payload: fullPayload,
        status: 'PENDING',
        createdAt: optimistic.createdAt,
      });
    }
  };

  const handleSendText = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;

    if (editingMsg) {
      const targetId = editingMsg.id;
      try {
        const res = await api.editMessage(targetId, trimmed);
        setEditingMsg(null);
        setInputText('');
        setMessages((prev) =>
          prev.map((m) => (m.id === targetId ? res.message : m))
        );
        void cacheMessages(conversationId, [res.message]);
      } catch (err) {
        Alert.alert('Edit failed', err instanceof Error ? err.message : 'Unable to edit');
      }
      return;
    }

    const currentReplyId = replyTo?.id ?? null;
    setInputText('');
    setReplyTo(null);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      socket?.emit('typing:stop', { conversationId });
    }

    await dispatchMessage({
      type: 'TEXT',
      body: trimmed,
      replyToId: currentReplyId,
    });
  };

  const handlePickImage = async (fromCamera: boolean) => {
    setAttachMenuOpen(false);
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission required', 'Camera permission is needed to take photos.');
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission required', 'Photo library permission is needed.');
          return;
        }
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.8,
          });

      if (result.canceled || !result.assets[0]) return;
      setUploading(true);

      const manipulated = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 1280 } }],
        { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG }
      );

      const uploaded = await api.uploadFile({
        uri: manipulated.uri,
        name: `photo_${Date.now()}.jpg`,
        type: 'image/jpeg',
      });

      await dispatchMessage({
        type: 'IMAGE',
        body: '',
        mediaUrl: uploaded.url,
        mediaMimeType: uploaded.mimeType,
      });
    } catch (err) {
      Alert.alert('Photo upload failed', err instanceof Error ? err.message : 'Try again');
    } finally {
      setUploading(false);
    }
  };

  const handleStartRecording = async () => {
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission required', 'Microphone access is needed for voice notes.');
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      Alert.alert(
        'Recording error',
        err instanceof Error ? err.message : 'Unable to start recording'
      );
    }
  };

  const handleStopAndSendRecording = async () => {
    try {
      const durationMs = recorderState.durationMillis || 1000;
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (!uri) return;

      setUploading(true);
      const uploaded = await api.uploadFile({
        uri,
        name: `voice_${Date.now()}.m4a`,
        type: 'audio/mp4',
      });

      await dispatchMessage({
        type: 'AUDIO',
        body: '',
        mediaUrl: uploaded.url,
        mediaMimeType: uploaded.mimeType,
        mediaDurationMs: Math.round(durationMs),
      });
    } catch (err) {
      Alert.alert('Voice upload failed', err instanceof Error ? err.message : 'Try again');
    } finally {
      setUploading(false);
    }
  };

  const handleCancelRecording = async () => {
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
    } catch {
      // Ignore
    }
  };

  const handleVotePoll = async (messageId: string, optionId: string) => {
    try {
      const res = await api.votePoll(conversationId, messageId, optionId);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, poll: res.poll } : m))
      );
    } catch (err) {
      Alert.alert('Vote failed', err instanceof Error ? err.message : 'Try again');
    }
  };

  const handleCycleTaskStatus = async (taskId: string, nextStatus: TaskStatus) => {
    try {
      const res = await api.updateTask(taskId, { status: nextStatus });
      setMessages((prev) =>
        prev.map((m) =>
          m.task?.id === taskId ? { ...m, task: res.task } : m
        )
      );
      setConversationTasks((prev) =>
        prev.map((t) => (t.id === taskId ? res.task : t))
      );
    } catch {
      // Ignore
    }
  };

  const handleToggleReaction = async (messageId: string, emoji: string) => {
    setSelectedMsg(null);
    try {
      const res = await api.toggleReaction(messageId, emoji);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, reactions: res.reactions } : m
        )
      );
    } catch {
      // Ignore
    }
  };

  const handleDeleteMessage = async (msg: MessageDTO) => {
    setSelectedMsg(null);
    try {
      const res = await api.deleteMessage(msg.id);
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? res.message : m)));
    } catch (err) {
      Alert.alert('Delete failed', err instanceof Error ? err.message : 'Try again');
    }
  };

  const openCatchUp = async () => {
    setCatchUpOpen(true);
    setCatchUpLoading(true);
    try {
      const res = await api.getCatchUp(conversationId);
      setCatchUpData(res.catchup);
    } catch {
      setCatchUpData(null);
    } finally {
      setCatchUpLoading(false);
    }
  };

  const openTasksDrawer = async () => {
    setTasksDrawerOpen(true);
    try {
      const res = await api.listConversationTasks(conversationId);
      setConversationTasks(res.tasks);
    } catch {
      // Ignore
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Top Navigation Bar */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={Colors.secondary} />
        </Pressable>

        <Avatar
          name={headerInfo.title}
          color={headerInfo.avatarColor}
          size={36}
          isOnline={headerInfo.isOnline}
        />

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {headerInfo.title}
          </Text>
          <Text
            style={[
              styles.headerSub,
              headerInfo.isTyping && { color: Colors.primary, fontWeight: '500' },
            ]}
            numberOfLines={1}
          >
            {headerInfo.subtitle}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              setSearchOpen((v) => !v);
              setSearchQuery('');
            }}
            hitSlop={8}
          >
            <Ionicons name="search-outline" size={21} color={Colors.text} />
          </Pressable>
          <Pressable onPress={openTasksDrawer} hitSlop={8}>
            <Ionicons name="checkbox-outline" size={21} color={Colors.text} />
          </Pressable>
          <Pressable onPress={openCatchUp} hitSlop={8} testID="catchup-btn">
            <Ionicons name="sparkles-outline" size={21} color={Colors.primary} />
          </Pressable>
        </View>
      </View>

      {searchOpen ? (
        <View style={styles.searchBar}>
          <AppleInput
            placeholder="Search messages in this chat..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          data={messages}
          inverted
          keyExtractor={(item) => item.id}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          contentContainerStyle={styles.listContent}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator color={Colors.primary} style={{ marginVertical: 12 }} />
            ) : undefined
          }
          renderItem={({ item }) => {
            if (!user) return null;
            const msgTime = new Date(item.createdAt).getTime();
            const isReadByOthers =
              item.senderId === user.id &&
              item.localStatus !== 'PENDING' &&
              otherMaxReadAt >= msgTime;

            return (
              <MessageBubble
                message={item}
                currentUserId={user.id}
                apiBaseUrl={apiBaseUrl}
                isGroup={conversation?.type === 'GROUP'}
                isReadByOthers={isReadByOthers}
                onLongPress={setSelectedMsg}
                onVotePoll={handleVotePoll}
                onCycleTaskStatus={handleCycleTaskStatus}
                onToggleReaction={handleToggleReaction}
                onOpenImage={setPreviewImageUrl}
              />
            );
          }}
        />

        {/* Reply / Edit Banner */}
        {(replyTo || editingMsg) && (
          <View style={styles.contextStrip}>
            <View style={{ flex: 1 }}>
              <Text style={styles.contextLabel}>
                {editingMsg
                  ? 'Editing message'
                  : `Replying to ${replyTo?.sender.name}`}
              </Text>
              <Text style={styles.contextBody} numberOfLines={1}>
                {editingMsg ? editingMsg.body : replyTo?.body || replyTo?.type}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setReplyTo(null);
                setEditingMsg(null);
                setInputText('');
              }}
            >
              <Ionicons name="close" size={20} color={Colors.muted} />
            </Pressable>
          </View>
        )}

        {/* Composer */}
        {recorderState.isRecording ? (
          <View style={styles.recordingBar}>
            <Pressable onPress={handleCancelRecording} hitSlop={10}>
              <Ionicons name="trash-outline" size={22} color={Colors.error} />
            </Pressable>
            <View style={styles.recordingStatus}>
              <View style={styles.recordDot} />
              <Text style={styles.recordingText}>
                Recording {Math.round((recorderState.durationMillis || 0) / 1000)}s
              </Text>
            </View>
            <Pressable
              onPress={handleStopAndSendRecording}
              style={styles.sendCircle}
            >
              <Ionicons name="arrow-up" size={20} color={Colors.neutral} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.composer}>
            <Pressable
              onPress={() => setAttachMenuOpen(true)}
              style={styles.iconBtn}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Ionicons name="add" size={24} color={Colors.primary} />
              )}
            </Pressable>

            <TextInput
              style={styles.composerInput}
              placeholder="Message"
              placeholderTextColor={Colors.muted}
              value={inputText}
              onChangeText={handleTextChange}
              multiline
              maxLength={4000}
            />

            {inputText.trim().length > 0 ? (
              <Pressable onPress={handleSendText} style={styles.sendCircle} testID="send-msg-btn">
                <Ionicons name="arrow-up" size={20} color={Colors.neutral} />
              </Pressable>
            ) : (
              <Pressable onPress={handleStartRecording} style={styles.iconBtn}>
                <Ionicons name="mic-outline" size={23} color={Colors.primary} />
              </Pressable>
            )}
          </View>
        )}
      </KeyboardAvoidingView>

      {/* "+" Action Sheet Modal */}
      <Modal
        visible={attachMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAttachMenuOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setAttachMenuOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Share or coordinate</Text>
            <Pressable style={styles.sheetRow} onPress={() => handlePickImage(false)}>
              <Ionicons name="image-outline" size={20} color={Colors.primary} />
              <Text style={styles.sheetText}>Photo from library</Text>
            </Pressable>
            <Pressable style={styles.sheetRow} onPress={() => handlePickImage(true)}>
              <Ionicons name="camera-outline" size={20} color={Colors.primary} />
              <Text style={styles.sheetText}>Take a photo</Text>
            </Pressable>
            <Pressable
              style={styles.sheetRow}
              onPress={() => {
                setAttachMenuOpen(false);
                setPollModalOpen(true);
              }}
            >
              <Ionicons name="bar-chart-outline" size={20} color={Colors.primary} />
              <Text style={styles.sheetText}>Create live poll</Text>
            </Pressable>
            <Pressable
              style={styles.sheetRow}
              onPress={() => {
                setAttachMenuOpen(false);
                setTaskInitialTitle(undefined);
                setTaskSourceMsgId(null);
                setTaskModalOpen(true);
              }}
            >
              <Ionicons name="checkbox-outline" size={20} color={Colors.primary} />
              <Text style={styles.sheetText}>Create task card</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Long-Press Message Action Sheet */}
      <Modal
        visible={Boolean(selectedMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMsg(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setSelectedMsg(null)}>
          {selectedMsg ? (
            <View style={styles.sheet}>
              {!selectedMsg.deletedAt ? (
                <View style={styles.emojiBar}>
                  {QUICK_REACTION_EMOJIS.map((emoji) => (
                    <Pressable
                      key={emoji}
                      onPress={() => handleToggleReaction(selectedMsg.id, emoji)}
                      style={styles.emojiBtn}
                    >
                      <Text style={{ fontSize: 22 }}>{emoji}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <Pressable
                style={styles.sheetRow}
                onPress={() => {
                  setReplyTo(selectedMsg);
                  setEditingMsg(null);
                  setSelectedMsg(null);
                }}
              >
                <Ionicons name="return-up-back-outline" size={20} color={Colors.text} />
                <Text style={styles.sheetText}>Reply</Text>
              </Pressable>

              {!selectedMsg.deletedAt && selectedMsg.type === 'TEXT' ? (
                <Pressable
                  style={styles.sheetRow}
                  onPress={() => {
                    setTaskInitialTitle(selectedMsg.body.slice(0, 120));
                    setTaskSourceMsgId(selectedMsg.id);
                    setSelectedMsg(null);
                    setTaskModalOpen(true);
                  }}
                >
                  <Ionicons name="checkbox-outline" size={20} color={Colors.primary} />
                  <Text style={styles.sheetText}>Turn into task</Text>
                </Pressable>
              ) : null}

              {selectedMsg.senderId === user?.id &&
              !selectedMsg.deletedAt &&
              selectedMsg.type === 'TEXT' ? (
                <Pressable
                  style={styles.sheetRow}
                  onPress={() => {
                    setEditingMsg(selectedMsg);
                    setReplyTo(null);
                    setInputText(selectedMsg.body);
                    setSelectedMsg(null);
                  }}
                >
                  <Ionicons name="pencil-outline" size={20} color={Colors.text} />
                  <Text style={styles.sheetText}>Edit message</Text>
                </Pressable>
              ) : null}

              {selectedMsg.senderId === user?.id && !selectedMsg.deletedAt ? (
                <Pressable
                  style={styles.sheetRow}
                  onPress={() => handleDeleteMessage(selectedMsg)}
                >
                  <Ionicons name="trash-outline" size={20} color={Colors.error} />
                  <Text style={[styles.sheetText, { color: Colors.error }]}>Delete</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </Pressable>
      </Modal>

      {/* Modals */}
      <CreatePollModal
        visible={pollModalOpen}
        onClose={() => setPollModalOpen(false)}
        onSubmit={async (poll) => {
          await dispatchMessage({
            type: 'POLL',
            body: poll.question,
            poll,
          });
        }}
      />

      <CreateTaskModal
        visible={taskModalOpen}
        initialTitle={taskInitialTitle}
        members={conversation?.members || []}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={async (payload) => {
          const res = await api.createTask(conversationId, {
            ...payload,
            sourceMessageId: taskSourceMsgId,
          });
          setMessages((prev) => [
            res.message,
            ...prev.filter((m) => m.id !== res.message.id),
          ]);
          setConversationTasks((prev) => [
            res.task,
            ...prev.filter((t) => t.id !== res.task.id),
          ]);
        }}
      />

      <ConversationTasksModal
        visible={tasksDrawerOpen}
        tasks={conversationTasks}
        onClose={() => setTasksDrawerOpen(false)}
        onCycleStatus={handleCycleTaskStatus}
        onNewTask={() => {
          setTasksDrawerOpen(false);
          setTaskInitialTitle(undefined);
          setTaskSourceMsgId(null);
          setTaskModalOpen(true);
        }}
      />

      <CatchUpModal
        visible={catchUpOpen}
        loading={catchUpLoading}
        summary={catchUpData}
        onClose={() => setCatchUpOpen(false)}
      />

      <ImagePreviewModal
        uri={previewImageUrl}
        onClose={() => setPreviewImageUrl(null)}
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 10,
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  headerSub: {
    fontSize: 12,
    color: Colors.muted,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  searchBar: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  listContent: {
    paddingVertical: 10,
  },
  contextStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.surfaceSubtle,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 10,
  },
  contextLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  contextBody: {
    fontSize: 13,
    color: Colors.muted,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 8,
    backgroundColor: Colors.surface,
  },
  composerInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 110,
    backgroundColor: Colors.surfaceSubtle,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radii.xl,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 16,
    color: Colors.text,
  },
  iconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendCircle: {
    width: 38,
    height: 38,
    borderRadius: Radii.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  recordingStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordDot: {
    width: 10,
    height: 10,
    borderRadius: Radii.full,
    backgroundColor: Colors.error,
  },
  recordingText: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.text,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(29,29,31,0.32)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    paddingHorizontal: Spacing.gutter,
    paddingTop: 18,
    paddingBottom: 32,
    gap: 6,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.muted,
    marginBottom: 6,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  sheetText: {
    fontSize: 16,
    color: Colors.text,
  },
  emojiBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: 4,
  },
  emojiBtn: {
    padding: 6,
  },
});
