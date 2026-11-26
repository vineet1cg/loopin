import { UpdateTaskSchema } from '@loopin/shared';
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { serializeTask } from '../lib/serializers';
import {
  AuthenticatedRequest,
  requireAuth,
  requireConversationMember,
} from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { conversationRoom, getSocketServer } from '../socket/hub';

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

// List all tasks across conversations the current user belongs to
tasksRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const statusParam = typeof req.query.status === 'string' ? req.query.status : undefined;
    const tasks = await prisma.taskItem.findMany({
      where: {
        conversation: {
          members: {
            some: { userId: req.userId! },
          },
        },
        ...(statusParam && ['OPEN', 'IN_PROGRESS', 'DONE'].includes(statusParam)
          ? { status: statusParam as 'OPEN' | 'IN_PROGRESS' | 'DONE' }
          : {}),
      },
      include: {
        assignee: true,
      },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      take: 100,
    });

    res.json({ tasks: tasks.map(serializeTask) });
  } catch (err) {
    next(err);
  }
});

tasksRouter.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const taskId = String(req.params.id);
    const data = UpdateTaskSchema.parse(req.body);
    const existing = await prisma.taskItem.findUnique({
      where: { id: taskId },
    });
    if (!existing) {
      throw new AppError(404, 'Task not found');
    }

    await requireConversationMember(existing.conversationId, req.userId!);

    if (data.assigneeId) {
      await requireConversationMember(existing.conversationId, data.assigneeId).catch(() => {
        throw new AppError(400, 'Assignee must be a member of this conversation');
      });
    }

    const updated = await prisma.taskItem.update({
      where: { id: existing.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.assigneeId !== undefined ? { assigneeId: data.assigneeId } : {}),
        ...(data.dueAt !== undefined
          ? { dueAt: data.dueAt ? new Date(data.dueAt) : null }
          : {}),
      },
      include: { assignee: true },
    });

    const dto = serializeTask(updated);

    getSocketServer()?.to(conversationRoom(existing.conversationId)).emit('card:updated', {
      conversationId: existing.conversationId,
      type: 'TASK',
      messageId: updated.messageId,
      task: dto,
    });

    res.json({ task: dto });
  } catch (err) {
    next(err);
  }
});
