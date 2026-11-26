import { EditMessageSchema, ReactionSchema } from '@loopin/shared';
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { messageInclude, serializeMessage } from '../lib/serializers';
import {
  AuthenticatedRequest,
  requireAuth,
  requireConversationMember,
} from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { conversationRoom, getSocketServer } from '../socket/hub';

export const messagesRouter = Router();

messagesRouter.use(requireAuth);

messagesRouter.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const messageId = String(req.params.id);
    const data = EditMessageSchema.parse(req.body);
    const existing = await prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!existing) {
      throw new AppError(404, 'Message not found');
    }
    if (existing.senderId !== req.userId!) {
      throw new AppError(403, 'You can only edit your own messages');
    }
    if (existing.deletedAt) {
      throw new AppError(400, 'Cannot edit a deleted message');
    }
    if (existing.type !== 'TEXT') {
      throw new AppError(400, 'Only text messages can be edited');
    }

    const updated = await prisma.message.update({
      where: { id: existing.id },
      data: {
        body: data.body,
        editedAt: new Date(),
      },
      include: messageInclude,
    });

    const dto = serializeMessage(updated, req.userId!);
    getSocketServer()?.to(conversationRoom(existing.conversationId)).emit('message:updated', dto);

    res.json({ message: dto });
  } catch (err) {
    next(err);
  }
});

messagesRouter.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const messageId = String(req.params.id);
    const existing = await prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!existing) {
      throw new AppError(404, 'Message not found');
    }
    if (existing.senderId !== req.userId!) {
      throw new AppError(403, 'You can only delete your own messages');
    }

    const deletedAt = existing.deletedAt ?? new Date();
    const updated = await prisma.message.update({
      where: { id: existing.id },
      data: { deletedAt },
      include: messageInclude,
    });

    getSocketServer()
      ?.to(conversationRoom(existing.conversationId))
      .emit('message:deleted', {
        id: existing.id,
        conversationId: existing.conversationId,
        deletedAt: deletedAt.toISOString(),
      });

    res.json({ message: serializeMessage(updated, req.userId!) });
  } catch (err) {
    next(err);
  }
});

messagesRouter.post('/:id/reactions', async (req: AuthenticatedRequest, res, next) => {
  try {
    const messageId = String(req.params.id);
    const { emoji } = ReactionSchema.parse(req.body);
    const msg = await prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!msg) {
      throw new AppError(404, 'Message not found');
    }
    if (msg.deletedAt) {
      throw new AppError(400, 'Cannot react to a deleted message');
    }

    await requireConversationMember(msg.conversationId, req.userId!);

    const existingReaction = await prisma.messageReaction.findUnique({
      where: {
        messageId_userId_emoji: {
          messageId: msg.id,
          userId: req.userId!,
          emoji,
        },
      },
    });

    if (existingReaction) {
      await prisma.messageReaction.delete({ where: { id: existingReaction.id } });
    } else {
      await prisma.messageReaction.create({
        data: {
          messageId: msg.id,
          userId: req.userId!,
          emoji,
        },
      });
    }

    const reloaded = await prisma.message.findUniqueOrThrow({
      where: { id: msg.id },
      include: messageInclude,
    });

    const dto = serializeMessage(reloaded, req.userId!);

    getSocketServer()
      ?.to(conversationRoom(msg.conversationId))
      .emit('message:reaction', {
        messageId: msg.id,
        conversationId: msg.conversationId,
        reactions: dto.reactions,
      });

    res.json({ reactions: dto.reactions, message: dto });
  } catch (err) {
    next(err);
  }
});
