import type {
  ConversationMemberDTO,
  MessageDTO,
  TaskDTO,
  UserDTO,
} from '@loopin/shared';
import { computePollDTO, groupReactions } from '@loopin/shared';
import type { Prisma } from '@prisma/client';
import { isUserOnline } from './presence';

export function serializeUser(user: {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  avatarUrl: string | null;
  bio: string | null;
  lastSeenAt: Date;
}): UserDTO {
  const online = isUserOnline(user.id);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarColor: user.avatarColor,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    lastSeenAt: user.lastSeenAt.toISOString(),
    isOnline: online,
  };
}

export const messageInclude = {
  sender: true,
  replyTo: {
    include: {
      sender: true,
    },
  },
  reactions: true,
  poll: {
    include: {
      options: {
        orderBy: { position: 'asc' as const },
      },
      votes: {
        include: {
          user: { select: { id: true, name: true } },
        },
      },
    },
  },
  taskCard: {
    include: {
      assignee: true,
    },
  },
} satisfies Prisma.MessageInclude;

export type MessageWithRelations = Prisma.MessageGetPayload<{
  include: typeof messageInclude;
}>;

export function serializeTask(task: {
  id: string;
  conversationId: string;
  sourceMessageId: string | null;
  messageId: string | null;
  title: string;
  description: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'DONE';
  createdById: string;
  assigneeId: string | null;
  assignee: {
    id: string;
    name: string;
    email: string;
    avatarColor: string;
    avatarUrl: string | null;
    bio: string | null;
    lastSeenAt: Date;
  } | null;
  dueAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): TaskDTO {
  return {
    id: task.id,
    conversationId: task.conversationId,
    sourceMessageId: task.sourceMessageId,
    messageId: task.messageId,
    title: task.title,
    description: task.description,
    status: task.status,
    createdById: task.createdById,
    assigneeId: task.assigneeId,
    assignee: task.assignee ? serializeUser(task.assignee) : null,
    dueAt: task.dueAt ? task.dueAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export function serializeMessage(
  msg: MessageWithRelations,
  currentUserId: string
): MessageDTO {
  const isDeleted = Boolean(msg.deletedAt);
  return {
    id: msg.id,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    sender: serializeUser(msg.sender),
    clientTempId: msg.clientTempId,
    type: msg.type,
    body: isDeleted ? 'This message was deleted' : msg.body,
    mediaUrl: isDeleted ? null : msg.mediaUrl,
    mediaMimeType: isDeleted ? null : msg.mediaMimeType,
    mediaDurationMs: isDeleted ? null : msg.mediaDurationMs,
    replyToId: msg.replyToId,
    replyTo: msg.replyTo
      ? {
          id: msg.replyTo.id,
          senderId: msg.replyTo.senderId,
          senderName: msg.replyTo.sender.name,
          type: msg.replyTo.type,
          body: msg.replyTo.deletedAt ? 'This message was deleted' : msg.replyTo.body,
          deletedAt: msg.replyTo.deletedAt ? msg.replyTo.deletedAt.toISOString() : null,
        }
      : null,
    reactions: isDeleted ? [] : groupReactions(msg.reactions, currentUserId),
    poll:
      !isDeleted && msg.poll
        ? computePollDTO(
            {
              id: msg.poll.id,
              question: msg.poll.question,
              allowsMultiple: msg.poll.allowsMultiple,
              closedAt: msg.poll.closedAt,
              options: msg.poll.options,
              votes: msg.poll.votes.map((v) => ({
                optionId: v.optionId,
                userId: v.userId,
                userName: v.user.name,
              })),
            },
            currentUserId
          )
        : null,
    task: !isDeleted && msg.taskCard ? serializeTask(msg.taskCard) : null,
    editedAt: msg.editedAt ? msg.editedAt.toISOString() : null,
    deletedAt: msg.deletedAt ? msg.deletedAt.toISOString() : null,
    createdAt: msg.createdAt.toISOString(),
    localStatus: 'SENT',
  };
}

export function serializeMember(m: {
  userId: string;
  role: 'ADMIN' | 'MEMBER';
  lastReadAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
    avatarColor: string;
    avatarUrl: string | null;
    bio: string | null;
    lastSeenAt: Date;
  };
}): ConversationMemberDTO {
  return {
    userId: m.userId,
    role: m.role,
    lastReadAt: m.lastReadAt.toISOString(),
    user: serializeUser(m.user),
  };
}
