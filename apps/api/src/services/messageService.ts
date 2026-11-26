import type { MessageDTO, SendMessageInput } from '@loopin/shared';
import { prisma } from '../lib/prisma';
import { messageInclude, serializeMessage } from '../lib/serializers';
import { requireConversationMember } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { conversationRoom, getSocketServer, userRoom } from '../socket/hub';

export async function sendConversationMessage(params: {
  conversationId: string;
  senderId: string;
  input: SendMessageInput;
}): Promise<{ message: MessageDTO; created: boolean }> {
  const { conversationId, senderId, input } = params;

  await requireConversationMember(conversationId, senderId);

  // Idempotency check on clientTempId
  if (input.clientTempId) {
    const existing = await prisma.message.findUnique({
      where: {
        conversationId_senderId_clientTempId: {
          conversationId,
          senderId,
          clientTempId: input.clientTempId,
        },
      },
      include: messageInclude,
    });
    if (existing) {
      return {
        message: serializeMessage(existing, senderId),
        created: false,
      };
    }
  }

  if (input.replyToId) {
    const replyTarget = await prisma.message.findFirst({
      where: { id: input.replyToId, conversationId },
      select: { id: true },
    });
    if (!replyTarget) {
      throw new AppError(400, 'Replied message not found in this conversation');
    }
  }

  const createdMessage = await prisma.$transaction(async (tx) => {
    const bodyText =
      input.type === 'POLL' && input.poll
        ? input.poll.question
        : input.body?.trim() || '';

    const msg = await tx.message.create({
      data: {
        conversationId,
        senderId,
        clientTempId: input.clientTempId ?? null,
        type: input.type,
        body: bodyText,
        mediaUrl: input.mediaUrl ?? null,
        mediaMimeType: input.mediaMimeType ?? null,
        mediaDurationMs: input.mediaDurationMs ?? null,
        replyToId: input.replyToId ?? null,
      },
    });

    if (input.type === 'POLL' && input.poll) {
      await tx.poll.create({
        data: {
          conversationId,
          messageId: msg.id,
          question: input.poll.question,
          allowsMultiple: Boolean(input.poll.allowsMultiple),
          createdById: senderId,
          options: {
            create: input.poll.options.map((label, idx) => ({
              label,
              position: idx,
            })),
          },
        },
      });
    }

    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    await tx.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId: senderId } },
      data: { lastReadAt: new Date() },
    });

    return tx.message.findUniqueOrThrow({
      where: { id: msg.id },
      include: messageInclude,
    });
  });

  const dto = serializeMessage(createdMessage, senderId);
  await emitMessageToConversation(conversationId, dto);

  return { message: dto, created: true };
}

export async function emitMessageToConversation(
  conversationId: string,
  dto: MessageDTO
): Promise<void> {
  const io = getSocketServer();
  if (!io) return;

  // Broadcast once across both conversation room and member user rooms (Socket.IO deduplicates rooms in a single emit)
  const members = await prisma.conversationMember.findMany({
    where: { conversationId },
    select: { userId: true },
  });
  const rooms = [
    conversationRoom(conversationId),
    ...members.map((m) => userRoom(m.userId)),
  ];
  io.to(rooms).emit('message:new', dto);
}

export async function markConversationRead(params: {
  conversationId: string;
  userId: string;
}): Promise<string> {
  await requireConversationMember(params.conversationId, params.userId);
  const now = new Date();

  await prisma.conversationMember.update({
    where: {
      conversationId_userId: {
        conversationId: params.conversationId,
        userId: params.userId,
      },
    },
    data: { lastReadAt: now },
  });

  const lastReadAt = now.toISOString();
  const io = getSocketServer();
  if (io) {
    io.to(conversationRoom(params.conversationId)).emit('message:read', {
      conversationId: params.conversationId,
      userId: params.userId,
      lastReadAt,
    });
  }

  return lastReadAt;
}
