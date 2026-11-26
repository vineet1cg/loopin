import { Ionicons } from '@expo/vector-icons';
import type { MessageDTO, TaskStatus } from '@loopin/shared';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { resolveMediaUrl } from '../../lib/config';
import { Colors, Radii } from '../../theme/tokens';
import { PollCard } from './PollCard';
import { TaskCard } from './TaskCard';
import { VoiceMessagePlayer } from './VoiceMessagePlayer';

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MessageBubble({
  message,
  currentUserId,
  apiBaseUrl,
  isGroup,
  isReadByOthers,
  onLongPress,
  onVotePoll,
  onCycleTaskStatus,
  onToggleReaction,
  onOpenImage,
}: {
  message: MessageDTO;
  currentUserId: string;
  apiBaseUrl: string;
  isGroup: boolean;
  isReadByOthers: boolean;
  onLongPress: (msg: MessageDTO) => void;
  onVotePoll: (messageId: string, optionId: string) => void;
  onCycleTaskStatus: (taskId: string, nextStatus: TaskStatus) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onOpenImage: (url: string) => void;
}) {
  const isMine = message.senderId === currentUserId;
  const isDeleted = Boolean(message.deletedAt);
  const fullMediaUrl = resolveMediaUrl(apiBaseUrl, message.mediaUrl);

  const renderStatusIcon = () => {
    if (!isMine || isDeleted) return null;
    if (message.localStatus === 'PENDING') {
      return <Ionicons name="time-outline" size={12} color="rgba(255,255,255,0.8)" />;
    }
    if (message.localStatus === 'FAILED') {
      return <Ionicons name="alert-circle" size={12} color={Colors.error} />;
    }
    if (isReadByOthers) {
      return <Ionicons name="checkmark-done" size={13} color="#FFFFFF" />;
    }
    return <Ionicons name="checkmark" size={13} color="rgba(255,255,255,0.8)" />;
  };

  if (!isDeleted && message.type === 'POLL' && message.poll) {
    return (
      <View style={[styles.row, isMine ? styles.rowMine : styles.rowTheirs]}>
        {isGroup && !isMine ? (
          <Text style={styles.senderName}>{message.sender.name}</Text>
        ) : null}
        <Pressable onLongPress={() => onLongPress(message)}>
          <PollCard
            poll={message.poll}
            currentUserId={currentUserId}
            onVote={(optionId) => onVotePoll(message.id, optionId)}
          />
        </Pressable>
        <Text style={styles.cardTimestamp}>{formatTime(message.createdAt)}</Text>
      </View>
    );
  }

  if (!isDeleted && message.type === 'TASK' && message.task) {
    return (
      <View style={[styles.row, isMine ? styles.rowMine : styles.rowTheirs]}>
        {isGroup && !isMine ? (
          <Text style={styles.senderName}>{message.sender.name}</Text>
        ) : null}
        <Pressable onLongPress={() => onLongPress(message)}>
          <TaskCard task={message.task} onCycleStatus={onCycleTaskStatus} />
        </Pressable>
        <Text style={styles.cardTimestamp}>{formatTime(message.createdAt)}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.row, isMine ? styles.rowMine : styles.rowTheirs]}>
      {isGroup && !isMine ? (
        <Text style={styles.senderName}>{message.sender.name}</Text>
      ) : null}

      <Pressable
        onLongPress={() => onLongPress(message)}
        style={({ pressed }) => [
          styles.bubble,
          isMine ? styles.bubbleMine : styles.bubbleTheirs,
          isDeleted && styles.bubbleDeleted,
          pressed && { opacity: 0.9 },
        ]}
      >
        {message.replyTo && !isDeleted ? (
          <View
            style={[
              styles.replyBox,
              {
                borderLeftColor: isMine ? '#FFFFFF' : Colors.primary,
                backgroundColor: isMine
                  ? 'rgba(255,255,255,0.16)'
                  : Colors.surface,
              },
            ]}
          >
            <Text
              style={[
                styles.replyAuthor,
                { color: isMine ? '#FFFFFF' : Colors.primary },
              ]}
              numberOfLines={1}
            >
              {message.replyTo.senderName}
            </Text>
            <Text
              style={[
                styles.replyText,
                { color: isMine ? 'rgba(255,255,255,0.88)' : Colors.muted },
              ]}
              numberOfLines={1}
            >
              {message.replyTo.body || message.replyTo.type}
            </Text>
          </View>
        ) : null}

        {!isDeleted && message.type === 'IMAGE' && fullMediaUrl ? (
          <Pressable onPress={() => onOpenImage(fullMediaUrl)}>
            <Image
              source={{ uri: fullMediaUrl }}
              style={styles.imageAttachment}
              resizeMode="cover"
            />
          </Pressable>
        ) : null}

        {!isDeleted && message.type === 'AUDIO' && fullMediaUrl ? (
          <VoiceMessagePlayer
            uri={fullMediaUrl}
            durationMs={message.mediaDurationMs}
            isMine={isMine}
          />
        ) : null}

        {isDeleted || (message.body && message.body.trim().length > 0) ? (
          <Text
            style={[
              styles.bodyText,
              isMine ? styles.bodyTextMine : styles.bodyTextTheirs,
              isDeleted && styles.deletedText,
            ]}
          >
            {message.body}
          </Text>
        ) : null}

        <View style={styles.metaFooter}>
          {message.editedAt && !isDeleted ? (
            <Text
              style={[
                styles.metaLabel,
                { color: isMine ? 'rgba(255,255,255,0.75)' : Colors.muted },
              ]}
            >
              Edited
            </Text>
          ) : null}
          <Text
            style={[
              styles.metaLabel,
              {
                color:
                  isMine && !isDeleted
                    ? 'rgba(255,255,255,0.82)'
                    : Colors.muted,
              },
            ]}
          >
            {message.localStatus === 'PENDING'
              ? 'Pending'
              : formatTime(message.createdAt)}
          </Text>
          {renderStatusIcon()}
        </View>
      </Pressable>

      {!isDeleted && message.reactions.length > 0 ? (
        <View
          style={[
            styles.reactionsRow,
            isMine ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' },
          ]}
        >
          {message.reactions.map((r) => {
            const reactedByMe = r.userIds
              ? r.userIds.includes(currentUserId)
              : r.reactedByMe;
            return (
              <Pressable
                key={r.emoji}
                onPress={() => onToggleReaction(message.id, r.emoji)}
                style={[
                  styles.reactionPill,
                  reactedByMe && styles.reactionPillMine,
                ]}
              >
                <Text style={styles.reactionText}>
                  {r.emoji} {r.count}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginVertical: 4,
    paddingHorizontal: 14,
  },
  rowMine: {
    alignItems: 'flex-end',
  },
  rowTheirs: {
    alignItems: 'flex-start',
  },
  senderName: {
    color: Colors.muted,
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 3,
    marginLeft: 4,
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: Radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleMine: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    backgroundColor: Colors.surfaceSubtle,
    borderColor: Colors.border,
    borderWidth: 1,
    borderBottomLeftRadius: 4,
  },
  bubbleDeleted: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
  },
  replyBox: {
    borderLeftWidth: 3,
    borderRadius: Radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 6,
  },
  replyAuthor: {
    fontSize: 12,
    fontWeight: '600',
  },
  replyText: {
    fontSize: 12,
  },
  imageAttachment: {
    width: 220,
    height: 170,
    borderRadius: Radii.md,
    marginBottom: 6,
  },
  bodyText: {
    fontSize: 16,
    lineHeight: 22,
  },
  bodyTextMine: {
    color: Colors.neutral,
  },
  bodyTextTheirs: {
    color: Colors.text,
  },
  deletedText: {
    color: Colors.muted,
    fontStyle: 'italic',
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    marginTop: 4,
  },
  metaLabel: {
    fontSize: 11,
  },
  cardTimestamp: {
    color: Colors.muted,
    fontSize: 11,
    marginTop: 4,
    marginHorizontal: 4,
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 4,
  },
  reactionPill: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reactionPillMine: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  reactionText: {
    fontSize: 12,
    color: Colors.text,
  },
});
